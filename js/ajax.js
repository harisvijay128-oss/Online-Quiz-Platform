// Client-Server AJAX JSON helper (supports both XMLHttpRequest and Fetch API)
// Standard response envelope: { ok: boolean, status: number, data: any, error: string|null }

(function(global) {
    /**
     * Send an AJAX request using XMLHttpRequest with JSON request & response.
     * @param {Object} options
     * @param {string} options.url - Endpoint URL
     * @param {string} [options.method='GET'] - HTTP method (GET, POST, PUT, PATCH, DELETE)
     * @param {Object|null} [options.data=null] - JSON payload for POST/PUT/PATCH
     * @param {Object} [options.headers={}] - Additional HTTP headers
     * @param {number} [options.timeout=10000] - Timeout in milliseconds
     * @returns {Promise<{ ok: boolean, status: number, data: any, error: string|null }>}
     */
    function ajaxRequest({ url, method = 'GET', data = null, headers = {}, timeout = 10000 }) {
        return new Promise((resolve) => {
            const xhr = new XMLHttpRequest();
            xhr.open(method.toUpperCase(), url, true);
            xhr.timeout = timeout;
            xhr.setRequestHeader('Accept', 'application/json');

            if (data !== null && method.toUpperCase() !== 'GET') {
                xhr.setRequestHeader('Content-Type', 'application/json');
            }
            Object.keys(headers).forEach((key) => {
                xhr.setRequestHeader(key, headers[key]);
            });

            xhr.onreadystatechange = function() {
                if (xhr.readyState !== 4) return;

                let parsed = null;
                if (xhr.responseText) {
                    try {
                        parsed = JSON.parse(xhr.responseText);
                    } catch (e) {
                        parsed = xhr.responseText;
                    }
                }

                if (xhr.status >= 200 && xhr.status < 300) {
                    resolve({ ok: true, status: xhr.status, data: parsed, error: null });
                } else {
                    const errMsg = (parsed && parsed.error && (parsed.error.message || parsed.error))
                        || `Request failed with status ${xhr.status}`;
                    resolve({ ok: false, status: xhr.status, data: parsed, error: String(errMsg) });
                }
            };

            xhr.onerror = function() {
                resolve({ ok: false, status: 0, data: null, error: 'Network error during AJAX request.' });
            };

            xhr.ontimeout = function() {
                resolve({ ok: false, status: 408, data: null, error: 'AJAX request timed out.' });
            };

            const body = (data !== null && method.toUpperCase() !== 'GET')
                ? JSON.stringify(data)
                : null;
            xhr.send(body);
        });
    }

    /**
     * Convenience wrappers for common HTTP verbs using JSON.
     */
    const ajax = {
        request: ajaxRequest,
        get(url, headers = {}) {
            return ajaxRequest({ url, method: 'GET', headers });
        },
        post(url, data, headers = {}) {
            return ajaxRequest({ url, method: 'POST', data, headers });
        },
        put(url, data, headers = {}) {
            return ajaxRequest({ url, method: 'PUT', data, headers });
        },
        patch(url, data, headers = {}) {
            return ajaxRequest({ url, method: 'PATCH', data, headers });
        },
        delete(url, headers = {}) {
            return ajaxRequest({ url, method: 'DELETE', headers });
        }
    };

    /**
     * Fetch API JSON helper returning the same response envelope.
     */
    async function fetchJSON(url, { method = 'GET', data = null, headers = {} } = {}) {
        try {
            const opts = {
                method: method.toUpperCase(),
                headers: {
                    Accept: 'application/json',
                    ...(data !== null && method.toUpperCase() !== 'GET' ? { 'Content-Type': 'application/json' } : {}),
                    ...headers
                }
            };
            if (data !== null && opts.method !== 'GET') {
                opts.body = JSON.stringify(data);
            }
            const res = await fetch(url, opts);
            const text = await res.text();
            let parsed = null;
            if (text) {
                try { parsed = JSON.parse(text); } catch (e) { parsed = text; }
            }
            if (!res.ok) {
                const errMsg = (parsed && parsed.error && (parsed.error.message || parsed.error))
                    || `Request failed with status ${res.status}`;
                return { ok: false, status: res.status, data: parsed, error: String(errMsg) };
            }
            return { ok: true, status: res.status, data: parsed, error: null };
        } catch (err) {
            return { ok: false, status: 0, data: null, error: err.message || 'Network error.' };
        }
    }

    global.ajax = ajax;
    global.fetchJSON = fetchJSON;
})(window);
