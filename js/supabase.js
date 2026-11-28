// Initialize Supabase client with automatic local-storage fallback
// when the configured Supabase project is unreachable or unconfigured.

const _supabaseSDK = window.supabase;
const MODE_CACHE_KEY = 'quiz_app_backend_mode'; // 'remote' | 'local'
let _resolvedClient = null;
let _resolvePromise = null;

async function getSupabaseClient() {
    if (_resolvedClient) return _resolvedClient;
    if (_resolvePromise) return _resolvePromise;

    _resolvePromise = (async () => {
        const isPlaceholder =
            typeof SUPABASE_URL === 'undefined' ||
            typeof SUPABASE_ANON_KEY === 'undefined' ||
            !SUPABASE_URL ||
            SUPABASE_URL.includes('YOUR_PROJECT_URL') ||
            !_supabaseSDK ||
            typeof _supabaseSDK.createClient !== 'function';

        if (isPlaceholder) {
            sessionStorage.setItem(MODE_CACHE_KEY, 'local');
            _resolvedClient = window.createLocalSupabaseClient();
            return _resolvedClient;
        }

        const cachedMode = sessionStorage.getItem(MODE_CACHE_KEY);
        if (cachedMode === 'local') {
            _resolvedClient = window.createLocalSupabaseClient();
            return _resolvedClient;
        }

        if (cachedMode === 'remote') {
            _resolvedClient = _supabaseSDK.createClient(SUPABASE_URL, SUPABASE_ANON_KEY);
            return _resolvedClient;
        }

        // First-time reachability check with short timeout
        try {
            const controller = new AbortController();
            const timer = setTimeout(() => controller.abort(), 2500);
            const res = await fetch(`${SUPABASE_URL}/rest/v1/`, {
                method: 'HEAD',
                headers: { apikey: SUPABASE_ANON_KEY },
                signal: controller.signal
            });
            clearTimeout(timer);
            if (res.ok || res.status === 401 || res.status === 404) {
                sessionStorage.setItem(MODE_CACHE_KEY, 'remote');
                _resolvedClient = _supabaseSDK.createClient(SUPABASE_URL, SUPABASE_ANON_KEY);
                return _resolvedClient;
            }
        } catch (err) {
            console.warn('Supabase endpoint unreachable, using local storage fallback:', err.message);
        }

        sessionStorage.setItem(MODE_CACHE_KEY, 'local');
        _resolvedClient = window.createLocalSupabaseClient();
        return _resolvedClient;
    })();

    return _resolvePromise;
}

// Deferred query builder that waits for getSupabaseClient() before executing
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
        const client = await getSupabaseClient();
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

var supabase = {
    auth: {
        async getUser() {
            const client = await getSupabaseClient();
            return client.auth.getUser();
        },
        async signUp(params) {
            const client = await getSupabaseClient();
            return client.auth.signUp(params);
        },
        async signInWithPassword(params) {
            const client = await getSupabaseClient();
            return client.auth.signInWithPassword(params);
        },
        async signOut() {
            const client = await getSupabaseClient();
            return client.auth.signOut();
        },
        async resetPasswordForEmail(email) {
            const client = await getSupabaseClient();
            return client.auth.resetPasswordForEmail(email);
        }
    },
    from(table) {
        return new DeferredQueryBuilder(table);
    }
};

async function isLocalFallbackMode() {
    const client = await getSupabaseClient();
    return Boolean(client.__isLocalFallback);
}

// Helper to get current session and profile
async function getCurrentUser() {
    const { data: { user }, error } = await supabase.auth.getUser();
    if (error || !user) return { user: null, profile: null };
    const { data: profile, error: profileError } = await supabase
        .from('profiles')
        .select('*')
        .eq('id', user.id)
        .single();
    if (profileError) return { user, profile: null };
    return { user, profile };
}
