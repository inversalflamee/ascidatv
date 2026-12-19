import express from "express";
import cors from "cors";
import dotenv from "dotenv";
import fs from "fs";
import zlib from "zlib";
import path from "path";
import { fileURLToPath } from "url";

dotenv.config();

const __dirname = path.dirname(fileURLToPath(import.meta.url));

const app = express();
app.disable("x-powered-by");
const port = 4892;

const defaultAllowedOrigins = [
    "https://vyla.cc",
    "https://www.vyla.cc",
    "https://vyla.qzz.io",
    "http://localhost:3000",
    "http://127.0.0.1:3000",
    "http://localhost:4892",
    "http://127.0.0.1:4892"
];

const allowedOrigins = new Set([
    ...defaultAllowedOrigins,
    ...(process.env.ALLOWED_ORIGINS ? process.env.ALLOWED_ORIGINS.split(",").map(o => o.trim()).filter(Boolean) : [])
]);

const allowedHosts = new Set(
    Array.from(allowedOrigins).map(o => {
        try {
            return new URL(o).host;
        } catch {
            return "";
        }
    }).filter(Boolean)
);

const apiCache = new Map();
const inflightRequests = new Map();
const MAX_API_CACHE = 800;

const rateLimitStore = new Map();
const MAX_RATE_LIMIT_ENTRIES = 5000;
const RATE_LIMIT_WINDOW_MS = 60000;
const RATE_LIMIT_MAX = 120;

setInterval(() => {
    const now = Date.now();
    for (const [ip, entry] of rateLimitStore.entries()) {
        if (now > entry.resetAt) rateLimitStore.delete(ip);
    }
    for (const [key, entry] of apiCache.entries()) {
        if (now > entry.expiresAt) apiCache.delete(key);
    }
}, 60000).unref();

function getClientIp(req) {
    const cfIp = req.headers["cf-connecting-ip"];
    if (typeof cfIp === "string" && cfIp.trim()) return cfIp.trim();
    const xff = req.headers["x-forwarded-for"];
    if (typeof xff === "string" && xff.trim()) return xff.split(",")[0].trim();
    return req.socket?.remoteAddress || "unknown";
}

function checkRateLimit(req, res) {
    const ip = getClientIp(req);
    const now = Date.now();
    let entry = rateLimitStore.get(ip);
    if (!entry || now > entry.resetAt) {
        if (rateLimitStore.size >= MAX_RATE_LIMIT_ENTRIES) {
            rateLimitStore.delete(rateLimitStore.keys().next().value);
        }
        entry = { count: 1, resetAt: now + RATE_LIMIT_WINDOW_MS };
        rateLimitStore.set(ip, entry);
        return true;
    }
    entry.count += 1;
    if (entry.count > RATE_LIMIT_MAX) {
        res.setHeader("Retry-After", String(Math.ceil((entry.resetAt - now) / 1000)));
        res.status(429).json({ error: "Too many requests" });
        return false;
    }
    return true;
}

function getCachedApiResponse(key) {
    const entry = apiCache.get(key);
    if (!entry) return null;
    if (Date.now() > entry.expiresAt) {
        apiCache.delete(key);
        return null;
    }
    apiCache.delete(key);
    apiCache.set(key, entry);
    return entry.data;
}

function setCachedApiResponse(key, data, ttlMs) {
    if (apiCache.size >= MAX_API_CACHE) {
        apiCache.delete(apiCache.keys().next().value);
    }
    apiCache.set(key, { data, expiresAt: Date.now() + ttlMs });
}

function isCompressibleType(contentType) {
    if (!contentType) return false;
    return /^(text\/|application\/(javascript|json|manifest\+json|xml)|image\/svg\+xml)/i.test(String(contentType));
}

app.use((req, res, next) => {
    if (req.method === "HEAD" || req.headers.range) return next();
    const acceptEncoding = String(req.headers["accept-encoding"] || "");
    const encoding = acceptEncoding.includes("br") ? "br" : (acceptEncoding.includes("gzip") ? "gzip" : null);
    if (!encoding) return next();

    const origWrite = res.write.bind(res);
    const origEnd = res.end.bind(res);
    const origWriteHead = res.writeHead.bind(res);
    let compressor = null;
    let decided = false;

    const decide = () => {
        if (decided) return;
        decided = true;
        if (res.headersSent) return;
        if (res.statusCode < 200 || res.statusCode === 204 || res.statusCode === 304) return;
        if (res.getHeader("content-encoding")) return;
        const ct = res.getHeader("content-type");
        if (!isCompressibleType(ct)) return;
        const cl = Number(res.getHeader("content-length"));
        if (Number.isFinite(cl) && cl > 0 && cl < 1024) return;

        res.removeHeader("content-length");
        res.setHeader("Content-Encoding", encoding);
        res.vary("Accept-Encoding");
        const etag = res.getHeader("etag");
        if (typeof etag === "string" && !etag.startsWith("W/")) {
            res.setHeader("ETag", `W/${etag}`);
        }

        compressor = encoding === "br"
            ? zlib.createBrotliCompress({ params: { [zlib.constants.BROTLI_PARAM_QUALITY]: 4 } })
            : zlib.createGzip({ level: 6 });

        compressor.on("data", chunk => origWrite(chunk));
        compressor.on("drain", () => res.emit("drain"));
        compressor.on("end", () => origEnd());
        compressor.on("error", () => {
            if (!res.writableEnded) origEnd();
        });
        res.on("close", () => {
            if (compressor && !compressor.destroyed) compressor.destroy();
        });
    };

    res.writeHead = function (statusCode, reason, headers) {
        let hdrs = headers;
        if (typeof reason === "object" && reason !== null) {
            hdrs = reason;
            reason = undefined;
        }
        if (hdrs) {
            for (const [k, v] of Object.entries(hdrs)) {
                res.setHeader(k, v);
            }
        }
        res.statusCode = statusCode;
        decide();
        return reason ? origWriteHead(statusCode, reason) : origWriteHead(statusCode);
    };

    res.write = function (chunk, enc, cb) {
        decide();
        if (compressor) return compressor.write(chunk, enc, cb);
        return origWrite(chunk, enc, cb);
    };

    res.end = function (chunk, enc, cb) {
        if (typeof chunk === "function") {
            cb = chunk;
            chunk = undefined;
            enc = undefined;
        } else if (typeof enc === "function") {
            cb = enc;
            enc = undefined;
        }
        decide();
        if (compressor) {
            if (cb) compressor.once("end", cb);
            if (chunk !== undefined) compressor.end(chunk, enc);
            else compressor.end();
            return res;
        }
        return origEnd(chunk, enc, cb);
    };

    next();
});

app.use(cors({
    origin: (origin, callback) => {
        if (!origin || allowedOrigins.has(origin)) {
            return callback(null, true);
        }
        return callback(null, false);
    },
    methods: ["GET", "HEAD", "OPTIONS"],
    optionsSuccessStatus: 204
}));

app.use((req, res, next) => {
    res.setHeader("X-Content-Type-Options", "nosniff");
    res.setHeader("X-Frame-Options", "SAMEORIGIN");
    res.setHeader("Referrer-Policy", "strict-origin-when-cross-origin");
    res.setHeader("Permissions-Policy", "camera=(), microphone=(), geolocation=()");
    let decodedPath;
    try {
        decodedPath = decodeURIComponent(req.path || "");
    } catch (e) {
        return res.status(400).end();
    }
    if (
        /(^|\/)\./.test(decodedPath) ||
        /^\/(server\.js|package(-lock)?\.json|node_modules(\/|$)|dockerfile|docker-compose)/i.test(decodedPath) ||
        /\.(env|sql|bak|log|sh|ps1|map|yml|yaml|toml|md)$/i.test(decodedPath)
    ) {
        return res.status(403).end();
    }
    next();
});

app.get("/database/blocked.json", async (req, res) => {
    const cacheKey = "blocked.json";
    const ttlMs = 3600000;
    const maxAgeSec = Math.floor(ttlMs / 1000);

    const cached = getCachedApiResponse(cacheKey);
    if (cached) {
        res.setHeader("Cache-Control", `public, max-age=${maxAgeSec}, stale-while-revalidate=${maxAgeSec * 2}`);
        return res.json(cached);
    }

    try {
        const filePath = path.join(__dirname, "database", "blocked.json");
        const data = await fs.promises.readFile(filePath, "utf-8");
        const jsonData = JSON.parse(data);
        setCachedApiResponse(cacheKey, jsonData, ttlMs);
        res.setHeader("Cache-Control", `public, max-age=${maxAgeSec}, stale-while-revalidate=${maxAgeSec * 2}`);
        return res.json(jsonData);
    } catch (error) {
        return res.status(500).json({ error: "Failed to load blocked.json" });
    }
});

app.use(express.static(__dirname, {
    etag: true,
    lastModified: true,
    dotfiles: "deny",
    setHeaders: (res, filePath) => {
        const normalized = filePath.replace(/\\/g, "/");
        if (normalized.endsWith(".html")) {
            res.setHeader("Cache-Control", "no-cache");
        } else if (normalized.includes("/assets/")) {
            res.setHeader("Cache-Control", "public, max-age=604800, stale-while-revalidate=86400");
        } else if (normalized.includes("/src/")) {
            res.setHeader("Cache-Control", "no-cache, no-store, must-revalidate");
        } else if (normalized.includes("/database/")) {
            res.setHeader("Cache-Control", "public, max-age=1800, stale-while-revalidate=3600");
        }
    }
}));

const TMDB_ALLOWED_PATH_RE = /^(movie|tv|discover|trending|search|person|genre|collection|configuration)(\/[a-zA-Z0-9_-]+)*$/;
const TMDB_ALLOWED_PARAMS = new Set([
    "language", "page", "region", "query", "include_adult", "sort_by",
    "with_genres", "with_watch_providers", "watch_region", "with_networks",
    "with_original_language", "vote_count.gte", "vote_average.gte",
    "primary_release_date.lte", "primary_release_date.gte",
    "append_to_response", "include_image_language", "year", "first_air_date_year"
]);

function isAllowedApiCaller(req) {
    const origin = req.headers.origin;
    const referer = req.headers.referer;
    const reqHost = req.headers.host;
    if (origin) {
        if (allowedOrigins.has(origin)) return true;
        try {
            return new URL(origin).host === reqHost;
        } catch {
            return false;
        }
    }
    if (referer) {
        try {
            const refHost = new URL(referer).host;
            return refHost === reqHost || allowedHosts.has(refHost);
        } catch {
            return false;
        }
    }
    return true;
}

function getTmdbCacheTtl(tmdbPath) {
    if (tmdbPath.startsWith("search/")) return 300000;
    if (tmdbPath.startsWith("trending/") || tmdbPath.includes("now_playing") || tmdbPath.includes("on_the_air")) return 600000;
    return 1800000;
}

app.get("/api/tmdb/*", async (req, res) => {
    if (!isAllowedApiCaller(req)) {
        return res.status(403).json({ error: "Forbidden origin" });
    }
    if (!checkRateLimit(req, res)) return;

    const tmdbPath = (req.params[0] || "").replace(/^\/+|\/+$/g, "");
    if (!tmdbPath || tmdbPath.includes("..") || !TMDB_ALLOWED_PATH_RE.test(tmdbPath)) {
        return res.status(400).json({ error: "Invalid TMDB path" });
    }
    const apiKey = process.env.TMDB_API_KEY;
    if (!apiKey) {
        return res.status(500).json({ error: "TMDB API key not configured" });
    }

    const sortedEntries = Object.entries(req.query)
        .filter(([k, v]) => TMDB_ALLOWED_PARAMS.has(k) && typeof v === "string" && v.length <= 120)
        .sort(([a], [b]) => a.localeCompare(b));

    const safeParams = new URLSearchParams();
    for (const [k, v] of sortedEntries) {
        safeParams.append(k, v);
    }
    const queryString = safeParams.toString();
    const cacheKey = `tmdb:${tmdbPath}?${queryString}`;
    const ttlMs = getTmdbCacheTtl(tmdbPath);
    const maxAgeSec = Math.floor(ttlMs / 1000);

    const cached = getCachedApiResponse(cacheKey);
    if (cached) {
        res.setHeader("Cache-Control", `public, max-age=${maxAgeSec}, stale-while-revalidate=${maxAgeSec * 2}`);
        return res.json(cached);
    }

    const targetUrl = `https://api.themoviedb.org/3/${tmdbPath}?api_key=${encodeURIComponent(apiKey)}${queryString ? "&" + queryString : ""}`;

    try {
        let pending = inflightRequests.get(cacheKey);
        if (!pending) {
            pending = fetch(targetUrl, { signal: AbortSignal.timeout(10000) })
                .then(async response => {
                    let data;
                    try {
                        data = await response.json();
                    } catch {
                        data = { error: "Invalid upstream response" };
                    }
                    if (response.ok) {
                        setCachedApiResponse(cacheKey, data, ttlMs);
                    }
                    return { status: response.status, ok: response.ok, data };
                })
                .finally(() => {
                    inflightRequests.delete(cacheKey);
                });
            inflightRequests.set(cacheKey, pending);
        }

        const result = await pending;
        if (result.ok) {
            res.setHeader("Cache-Control", `public, max-age=${maxAgeSec}, stale-while-revalidate=${maxAgeSec * 2}`);
        }
        return res.status(result.status).json(result.data);
    } catch (error) {
        return res.status(502).json({ error: "TMDB proxy error" });
    }
});

app.get("*", (req, res) => {
    res.setHeader("Cache-Control", "no-cache");
    res.sendFile(path.join(__dirname, "index.html"));
});

const isDirectRun = process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (isDirectRun) {
    app.listen(port, '127.0.0.1', () => {
        console.log(`Ascida frontend running locally at http://localhost:${port}`);
    });
}

export default app;