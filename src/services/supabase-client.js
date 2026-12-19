(function () {
    const _cfg = {
        url: "https://ldvrktgafuiltqaqjatk.supabase.co",
        publishableKey: "sb_publishable_m-Tc4BGcQ03Tnqq6yjMItQ_0AIBq0-y"
    };
    let _client = null;
    window.getSupabaseClient = function () {
        if (_client) return _client;
        try {
            if (typeof supabase === 'undefined') throw new Error('Supabase SDK not loaded.');
            _client = supabase.createClient(_cfg.url, _cfg.publishableKey, {
                auth: {
                    persistSession: true,
                    autoRefreshToken: true,
                    detectSessionInUrl: false
                }
            });
            window.supabaseConnectionError = false;
        } catch (e) {
            window.supabaseConnectionError = true;
            _client = null;
        }
        return _client;
    };
})();