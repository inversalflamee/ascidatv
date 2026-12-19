import express from 'express';
import path from 'path';
import { fileURLToPath } from 'url';
import playerApp from './player/server.js';

const app = express();
app.disable('x-powered-by');

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PORT = 4892;
const staticDir = path.join(__dirname, 'static');

app.use((req, res, next) => {
  if (/\.(html|js|webmanifest)$/i.test(req.path) || req.path === '/') {
    res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, proxy-revalidate');
    res.setHeader('Pragma', 'no-cache');
    res.setHeader('Expires', '0');
  }
  next();
});

const playerDir = path.join(__dirname, 'player');

app.use((req, res, next) => {
  let decodedPath;
  try {
    decodedPath = decodeURIComponent(req.path || '');
  } catch {
    return res.status(400).end();
  }
  if (
    /(^|\/)\./.test(decodedPath) ||
    /(^|\/)(server\.js|unified-server\.js|package(-lock)?\.json|dockerfile|docker-compose[^/]*|node_modules)(\/|$)/i.test(decodedPath) ||
    /\.(env|sql|bak|log|sh|ps1|map|yml|yaml|toml|md)$/i.test(decodedPath)
  ) {
    return res.status(403).end();
  }
  next();
});

app.get('/', (req, res, next) => {
  if (req.query.id) {
    res.setHeader('Cache-Control', 'no-cache');
    return res.sendFile(path.join(playerDir, 'index.html'));
  }
  res.setHeader('Cache-Control', 'no-cache');
  res.sendFile(path.join(staticDir, 'index.html'));
});

app.use('/css', express.static(path.join(playerDir, 'css'), { index: false, dotfiles: 'deny' }));
app.use('/src', express.static(path.join(playerDir, 'src'), { index: false, dotfiles: 'deny' }));
app.get('/favicon.ico', (req, res, next) => {
  res.sendFile(path.join(playerDir, 'favicon.ico'), (err) => {
    if (err) next(err);
  });
});
app.use(express.static(staticDir, {
  dotfiles: 'deny',
  setHeaders: (res, filePath) => {
    if (/\.(html|js|webmanifest)$/i.test(filePath)) {
      res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, proxy-revalidate');
      res.setHeader('Pragma', 'no-cache');
      res.setHeader('Expires', '0');
    }
  }
}));
app.use(playerApp);
app.get('*', (req, res, next) => {
  if (req.path.startsWith('/api/')) return next();
  res.setHeader('Cache-Control', 'no-cache');
  res.sendFile(path.join(staticDir, 'index.html'));
});

app.listen(PORT, '127.0.0.1', () => {
  console.log(`Ascida is running locally at http://localhost:${PORT}`);
});
