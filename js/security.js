// Client-side Application Firewall & Security Hardening Helper
// Pairs with server/edge headers in vercel.json and rules in firestore.rules.

(function(global) {
    // 1. Anti-Clickjacking frame buster
    if (window.top !== window.self) {
        try {
            window.top.location = window.self.location;
        } catch (e) {
            document.documentElement.innerHTML = '';
        }
    }

    // 2. Client-side Rate Limiter (brute-force protection for auth / quiz code forms)
    const RATE_KEY = 'quiz_sec_rate_';
    const rateLimiter = {
        allow(action, maxAttempts = 5, windowMs = 60000) {
            const key = RATE_KEY + action;
            const now = Date.now();
            let list = [];
            try {
                list = JSON.parse(sessionStorage.getItem(key) || '[]');
            } catch (e) {}
            list = list.filter(ts => now - ts < windowMs);
            if (list.length >= maxAttempts) {
                return false;
            }
            list.push(now);
            try {
                sessionStorage.setItem(key, JSON.stringify(list));
            } catch (e) {}
            return true;
        },
        reset(action) {
            sessionStorage.removeItem(RATE_KEY + action);
        }
    };

    // 3. Input sanitizer (strips <script>, javascript:, and inline event handlers)
    function sanitizeInput(value) {
        if (typeof value !== 'string') return value;
        return value
            .replace(/<script[\s\S]*?>[\s\S]*?<\/script>/gi, '')
            .replace(/javascript:/gi, '')
            .replace(/on\w+\s*=\s*(['"]).*?\1/gi, '')
            .trim();
    }

    // 4. Protect login & register forms with rate limiting
    document.addEventListener('DOMContentLoaded', () => {
        const loginForm = document.getElementById('loginForm');
        if (loginForm) {
            loginForm.addEventListener('submit', (e) => {
                if (!rateLimiter.allow('login', 5, 60000)) {
                    e.preventDefault();
                    e.stopImmediatePropagation();
                    const errEl = document.getElementById('loginError');
                    if (errEl) {
                        errEl.textContent = 'Too many login attempts. Please wait 1 minute and try again.';
                        errEl.classList.remove('hidden');
                    }
                }
            }, true);
        }
        const registerForm = document.getElementById('registerForm');
        if (registerForm) {
            registerForm.addEventListener('submit', (e) => {
                if (!rateLimiter.allow('register', 4, 60000)) {
                    e.preventDefault();
                    e.stopImmediatePropagation();
                    const errEl = document.getElementById('registerError');
                    if (errEl) {
                        errEl.textContent = 'Too many registration attempts. Please wait 1 minute and try again.';
                        errEl.classList.remove('hidden');
                    }
                }
            }, true);
        }
    });

    global.rateLimiter = rateLimiter;
    global.sanitizeInput = sanitizeInput;
})(window);
