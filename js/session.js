// Session, Cookie & TTL Cache Manager for Online Quiz Platform
// Note: Stores only non-sensitive metadata client-side (never passwords or secret keys).

(function(global) {
    const SESSION_META_KEY = 'quiz_session_meta';
    const SESSION_COOKIE_NAME = 'quiz_user_session';
    const CACHE_PREFIX = 'quiz_cache_';
    const DEFAULT_IDLE_MINUTES = 30;

    // 1. Cookie utilities (SameSite=Lax, auto Secure on HTTPS)
    const cookieUtil = {
        set(name, value, days = 0) {
            const expires = days > 0
                ? `; expires=${new Date(Date.now() + days * 864e5).toUTCString()}`
                : ''; // Session cookie: automatically cleared when browser closes
            const secureFlag = window.location.protocol === 'https:' ? '; Secure' : '';
            document.cookie = `${encodeURIComponent(name)}=${encodeURIComponent(value)}${expires}; path=/; SameSite=Lax${secureFlag}`;
        },
        get(name) {
            const target = encodeURIComponent(name) + '=';
            const parts = document.cookie.split(';');
            for (const raw of parts) {
                const c = raw.trim();
                if (c.startsWith(target)) {
                    return decodeURIComponent(c.slice(target.length));
                }
            }
            return null;
        },
        remove(name) {
            const secureFlag = window.location.protocol === 'https:' ? '; Secure' : '';
            document.cookie = `${encodeURIComponent(name)}=; expires=Thu, 01 Jan 1970 00:00:00 GMT; path=/; SameSite=Lax${secureFlag}`;
        }
    };

    // 2. TTL Cache backed by sessionStorage
    const cacheManager = {
        set(key, data, ttlSeconds = 300) {
            try {
                const payload = { data, exp: Date.now() + ttlSeconds * 1000 };
                sessionStorage.setItem(CACHE_PREFIX + key, JSON.stringify(payload));
            } catch (e) {}
        },
        get(key) {
            try {
                const raw = sessionStorage.getItem(CACHE_PREFIX + key);
                if (!raw) return null;
                const payload = JSON.parse(raw);
                if (Date.now() > payload.exp) {
                    sessionStorage.removeItem(CACHE_PREFIX + key);
                    return null;
                }
                return payload.data;
            } catch (e) {
                return null;
            }
        },
        remove(key) {
            sessionStorage.removeItem(CACHE_PREFIX + key);
        },
        clear() {
            const keys = [];
            for (let i = 0; i < sessionStorage.length; i++) {
                const k = sessionStorage.key(i);
                if (k && k.startsWith(CACHE_PREFIX)) keys.push(k);
            }
            keys.forEach(k => sessionStorage.removeItem(k));
        }
    };

    // 3. Session state + idle timeout manager
    const sessionManager = {
        setSession({ id, email, role, name = '', sessionId = '' }) {
            const meta = {
                id,
                email,
                role,
                name,
                sessionId,
                loginAt: new Date().toISOString(),
                lastActivity: Date.now()
            };
            try {
                sessionStorage.setItem(SESSION_META_KEY, JSON.stringify(meta));
            } catch (e) {}
            cookieUtil.set(SESSION_COOKIE_NAME, JSON.stringify({ id, role }), 0);
            return meta;
        },
        getSession() {
            try {
                const raw = sessionStorage.getItem(SESSION_META_KEY);
                if (!raw) return null;
                const meta = JSON.parse(raw);
                const idleMs = DEFAULT_IDLE_MINUTES * 60 * 1000;
                if (Date.now() - (meta.lastActivity || 0) > idleMs) {
                    this.clearSession();
                    return null;
                }
                return meta;
            } catch (e) {
                return null;
            }
        },
        touch() {
            try {
                const raw = sessionStorage.getItem(SESSION_META_KEY);
                if (!raw) return;
                const meta = JSON.parse(raw);
                meta.lastActivity = Date.now();
                sessionStorage.setItem(SESSION_META_KEY, JSON.stringify(meta));
            } catch (e) {}
        },
        clearSession() {
            sessionStorage.removeItem(SESSION_META_KEY);
            cookieUtil.remove(SESSION_COOKIE_NAME);
            cacheManager.clear();
        },
        getCookieMeta() {
            const raw = cookieUtil.get(SESSION_COOKIE_NAME);
            if (!raw) return null;
            try { return JSON.parse(raw); } catch (e) { return null; }
        }
    };

    // Keep lastActivity updated on user interaction
    ['click', 'keydown'].forEach(evt => {
        document.addEventListener(evt, () => sessionManager.touch(), { passive: true });
    });

    // Periodic idle auto-logout check (every 60s)
    setInterval(() => {
        const raw = sessionStorage.getItem(SESSION_META_KEY);
        if (!raw) return;
        const active = sessionManager.getSession();
        if (!active) {
            const inSubdir = window.location.pathname.includes('/admin/') || window.location.pathname.includes('/student/');
            if (typeof dbClient !== 'undefined' && dbClient.auth) {
                dbClient.auth.signOut().finally(() => {
                    window.location.href = inSubdir ? '../login.html' : 'login.html';
                });
            } else {
                window.location.href = inSubdir ? '../login.html' : 'login.html';
            }
        }
    }, 60000);

    global.cookieUtil = cookieUtil;
    global.cacheManager = cacheManager;
    global.sessionManager = sessionManager;
})(window);
