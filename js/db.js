// Initialize backend client: uses Firebase (Auth + Firestore) when FIREBASE_CONFIG
// is configured, with automatic local-storage fallback otherwise.

const MODE_CACHE_KEY = 'quiz_app_backend_mode'; // 'firebase' | 'local'
let _resolvedClient = null;
let _resolvePromise = null;

function isFirebaseConfigured() {
    if (typeof FIREBASE_CONFIG === 'undefined' || !FIREBASE_CONFIG) return false;
    const { apiKey, projectId } = FIREBASE_CONFIG;
    if (!apiKey || !projectId) return false;
    if (apiKey.includes('YOUR_FIREBASE_API_KEY') || projectId.includes('YOUR_PROJECT_ID')) {
        return false;
    }
    return typeof window.firebase !== 'undefined' && typeof window.createFirebaseSupabaseClient === 'function';
}

async function getDbClient() {
    if (_resolvedClient) return _resolvedClient;
    if (_resolvePromise) return _resolvePromise;

    _resolvePromise = (async () => {
        if (isFirebaseConfigured()) {
            try {
                sessionStorage.setItem(MODE_CACHE_KEY, 'firebase');
                _resolvedClient = window.createFirebaseSupabaseClient(FIREBASE_CONFIG);
                return _resolvedClient;
            } catch (err) {
                console.warn('Firebase initialization failed, using local storage fallback:', err.message);
            }
        }

        sessionStorage.setItem(MODE_CACHE_KEY, 'local');
        _resolvedClient = window.createLocalSupabaseClient();
        return _resolvedClient;
    })();

    return _resolvePromise;
}

class DeferredQueryBuilder {
    constructor(table) {
        this.table = table;
        this.calls = [];
    }

    _chain(method, args) {
        this.calls.push({ method, args });
        return this;
    }

    select(...args) { return this._chain('select', args); }
    insert(...args) { return this._chain('insert', args); }
    update(...args) { return this._chain('update', args); }
    delete(...args) { return this._chain('delete', args); }
    eq(...args) { return this._chain('eq', args); }
    or(...args) { return this._chain('or', args); }
    order(...args) { return this._chain('order', args); }
    limit(...args) { return this._chain('limit', args); }
    single(...args) { return this._chain('single', args); }

    async _execute() {
        const client = await getDbClient();
        let builder = client.from(this.table);
        for (const call of this.calls) {
            builder = builder[call.method](...call.args);
        }
        return builder;
    }

    then(resolve, reject) {
        return this._execute().then(resolve, reject);
    }
}

const dbClient = {
    auth: {
        async getUser() {
            const client = await getDbClient();
            return client.auth.getUser();
        },
        async signUp(params) {
            const client = await getDbClient();
            return client.auth.signUp(params);
        },
        async signInWithPassword(params) {
            const client = await getDbClient();
            return client.auth.signInWithPassword(params);
        },
        async signOut() {
            const client = await getDbClient();
            return client.auth.signOut();
        },
        async resetPasswordForEmail(email) {
            const client = await getDbClient();
            return client.auth.resetPasswordForEmail(email);
        }
    },
    from(table) {
        return new DeferredQueryBuilder(table);
    }
};

async function isLocalFallbackMode() {
    const client = await getDbClient();
    return Boolean(client.__isLocalFallback);
}

// Shared HTML escaping helper to prevent XSS when rendering dynamic text
function escapeHtml(value) {
    if (value === null || value === undefined) return '';
    return String(value)
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#39;');
}

// Helper to get current session and profile
async function getCurrentUser() {
    const { data: { user }, error } = await dbClient.auth.getUser();
    if (error || !user) return { user: null, profile: null };
    const { data: profile, error: profileError } = await dbClient
        .from('profiles')
        .select('*')
        .eq('id', user.id)
        .single();
    if (profileError) return { user, profile: null };
    return { user, profile };
}

// Persistent Dark Mode toggle injected cleanly on every page
(function initThemeToggle() {
    const THEME_KEY = 'quiz_app_theme';
    function applyTheme(theme) {
        document.documentElement.dataset.theme = theme;
        const btn = document.getElementById('themeToggleBtn');
        if (btn) btn.textContent = theme === 'dark' ? '☀️ Light' : '🌙 Dark';
    }
    const saved = localStorage.getItem(THEME_KEY) || 'light';
    applyTheme(saved);

    document.addEventListener('DOMContentLoaded', () => {
        if (document.getElementById('themeToggleBtn')) return;
        const btn = document.createElement('button');
        btn.id = 'themeToggleBtn';
        btn.type = 'button';
        btn.className = 'theme-toggle-btn';
        btn.setAttribute('aria-label', 'Toggle dark mode');
        btn.textContent = (localStorage.getItem(THEME_KEY) || 'light') === 'dark' ? '☀️ Light' : '🌙 Dark';
        btn.addEventListener('click', () => {
            const next = document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark';
            localStorage.setItem(THEME_KEY, next);
            applyTheme(next);
        });
        document.body.appendChild(btn);
    });
})();

// Modern Toast Notification helper
function showToast(message, type = 'info', duration = 3500) {
    let container = document.getElementById('toastContainer');
    if (!container) {
        container = document.createElement('div');
        container.id = 'toastContainer';
        container.className = 'toast-container';
        document.body.appendChild(container);
    }
    const toast = document.createElement('div');
    toast.className = `toast ${type}`;
    toast.textContent = message;
    container.appendChild(toast);
    setTimeout(() => {
        toast.classList.add('hide');
        setTimeout(() => toast.remove(), 250);
    }, duration);
}

// Auto-attach Show/Hide Password toggle (eye button) to password inputs
document.addEventListener('DOMContentLoaded', () => {
    document.querySelectorAll('input[type="password"]').forEach(input => {
        if (input.parentElement?.classList.contains('password-wrapper')) return;
        const wrapper = document.createElement('div');
        wrapper.className = 'password-wrapper';
        input.parentNode.insertBefore(wrapper, input);
        wrapper.appendChild(input);

        const toggle = document.createElement('button');
        toggle.type = 'button';
        toggle.className = 'password-toggle-btn';
        toggle.setAttribute('aria-label', 'Toggle password visibility');
        toggle.textContent = '👁';
        toggle.addEventListener('click', () => {
            const isHidden = input.type === 'password';
            input.type = isHidden ? 'text' : 'password';
            toggle.textContent = isHidden ? '🙈' : '👁';
        });
        wrapper.appendChild(toggle);
    });

    // Add a clean Back button on all pages except the landing home page
    const path = window.location.pathname.toLowerCase();
    const isHome = path === '/' || path.endsWith('/index.html') || path.endsWith('/');
    if (!isHome && !document.getElementById('globalBackBtn')) {
        const backBtn = document.createElement('button');
        backBtn.id = 'globalBackBtn';
        backBtn.type = 'button';
        backBtn.className = 'global-back-btn no-print';
        backBtn.setAttribute('aria-label', 'Go back');
        backBtn.textContent = '← Back';
        backBtn.addEventListener('click', () => {
            if (window.history.length > 1) {
                window.history.back();
            } else if (path.includes('/admin/') || path.includes('/student/')) {
                window.location.href = 'dashboard.html';
            } else {
                window.location.href = 'index.html';
            }
        });
        document.body.appendChild(backBtn);
    }
});
