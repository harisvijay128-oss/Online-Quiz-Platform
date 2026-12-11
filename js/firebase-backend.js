// Firebase (Auth + Firestore) adapter exposing a Supabase-compatible client API.
// Avoids composite index errors by performing multi-filter / order / join operations safely.

(function(global) {
    function parseSelectJoins(selectStr) {
        if (!selectStr || selectStr.trim() === '*') return [];
        const joins = [];
        const regex = /(\w+)\s*\(([^)]+)\)/g;
        let match;
        while ((match = regex.exec(selectStr)) !== null) {
            joins.push({
                table: match[1],
                fields: match[2].split(',').map(f => f.trim())
            });
        }
        return joins;
    }

    function matchesOrExpr(row, expr) {
        const clauses = expr.split(',').map(s => s.trim());
        return clauses.some(clause => {
            const parts = clause.split('.');
            if (parts.length >= 3 && parts[1] === 'eq') {
                const col = parts[0];
                const val = parts.slice(2).join('.');
                return String(row[col]) === String(val);
            }
            return false;
        });
    }

    function mapAuthError(err) {
        const code = err?.code || '';
        if (code === 'auth/email-already-in-use') return 'User already registered with this email.';
        if (code === 'auth/invalid-credential' || code === 'auth/wrong-password' || code === 'auth/user-not-found') {
            return 'Invalid email or password.';
        }
        if (code === 'auth/weak-password') return 'Password should be at least 6 characters.';
        if (code === 'auth/invalid-email') return 'Please enter a valid email address.';
        return err?.message || 'Authentication error.';
    }

    class FirebaseQueryBuilder {
        constructor(db, table) {
            this.db = db;
            this.table = table;
            this.op = 'select';
            this.selectStr = '*';
            this.selectOpts = {};
            this.payload = null;
            this.eqFilters = [];
            this.orFilters = [];
            this.orderSpec = null;
            this.limitCount = null;
            this.isSingle = false;
        }

        select(columns = '*', opts = {}) {
            if (this.op === 'select') {
                this.selectStr = columns;
                this.selectOpts = opts || {};
            } else {
                this.selectStr = columns;
            }
            return this;
        }

        insert(rows) {
            this.op = 'insert';
            this.payload = Array.isArray(rows) ? rows : [rows];
            return this;
        }

        update(values) {
            this.op = 'update';
            this.payload = values;
            return this;
        }

        delete() {
            this.op = 'delete';
            return this;
        }

        eq(col, val) {
            this.eqFilters.push({ col, val });
            return this;
        }

        or(expr) {
            this.orFilters.push(expr);
            return this;
        }

        order(col, opts = {}) {
            this.orderSpec = {
                col,
                ascending: opts.ascending !== false,
                nullsFirst: opts.nullsFirst !== false
            };
            return this;
        }

        limit(n) {
            this.limitCount = n;
            return this;
        }

        single() {
            this.isSingle = true;
            return this;
        }

        _matches(row) {
            for (const f of this.eqFilters) {
                if (row[f.col] !== f.val) return false;
            }
            for (const expr of this.orFilters) {
                if (!matchesOrExpr(row, expr)) return false;
            }
            return true;
        }

        async _fetchRows() {
            const colRef = this.db.collection(this.table);
            // If filtering by primary doc id directly
            const idFilter = this.eqFilters.find(f => f.col === 'id');
            if (idFilter && this.eqFilters.length === 1 && this.orFilters.length === 0) {
                const docSnap = await colRef.doc(String(idFilter.val)).get();
                if (!docSnap.exists) return [];
                return [{ id: docSnap.id, ...docSnap.data() }];
            }

            // Use a single Firestore `where` when available to reduce reads, then filter rest in JS
            let query = colRef;
            if (this.eqFilters.length > 0) {
                const first = this.eqFilters[0];
                if (first.col !== 'id') {
                    query = query.where(first.col, '==', first.val);
                }
            }
            const snap = await query.get();
            const rows = [];
            snap.forEach(doc => {
                rows.push({ id: doc.id, ...doc.data() });
            });
            return rows.filter(r => this._matches(r));
        }

        async _applyJoins(rows) {
            const joins = parseSelectJoins(this.selectStr);
            if (!joins.length || !rows.length) return rows;

            // Collect unique foreign keys per joined table to batch-fetch
            const fkMap = {
                quiz_attempts: { profiles: 'student_id', quizzes: 'quiz_id' },
                attempt_answers: { questions: 'question_id' },
                questions: { quizzes: 'quiz_id' }
            };

            const tableLookups = {};
            for (const join of joins) {
                const fkCol = fkMap[this.table]?.[join.table];
                if (!fkCol) continue;
                const ids = [...new Set(rows.map(r => r[fkCol]).filter(Boolean))];
                const map = {};
                await Promise.all(ids.map(async id => {
                    const snap = await this.db.collection(join.table).doc(String(id)).get();
                    if (snap.exists) {
                        map[id] = { id: snap.id, ...snap.data() };
                    }
                }));
                tableLookups[join.table] = { fkCol, map, fields: join.fields };
            }

            return rows.map(row => {
                const copy = { ...row };
                for (const join of joins) {
                    const lookup = tableLookups[join.table];
                    if (!lookup) {
                        copy[join.table] = null;
                        continue;
                    }
                    const target = lookup.map[row[lookup.fkCol]];
                    if (!target) {
                        copy[join.table] = null;
                        continue;
                    }
                    if (lookup.fields.includes('*')) {
                        copy[join.table] = { ...target };
                    } else {
                        const projected = {};
                        lookup.fields.forEach(f => { projected[f] = target[f]; });
                        copy[join.table] = projected;
                    }
                }
                return copy;
            });
        }

        async _execute() {
            const now = new Date().toISOString();
            const colRef = this.db.collection(this.table);

            if (this.op === 'insert') {
                const inserted = [];
                for (const item of this.payload) {
                    const docRef = item.id ? colRef.doc(String(item.id)) : colRef.doc();
                    const record = {
                        created_at: item.created_at || now,
                        updated_at: item.updated_at || now,
                        ...item,
                        id: docRef.id
                    };
                    await docRef.set(record);
                    inserted.push(record);
                }
                if (this.isSingle) {
                    return { data: inserted[0] || null, error: null };
                }
                return { data: inserted, error: null };
            }

            if (this.op === 'update') {
                const targets = await this._fetchRows();
                const updated = [];
                for (const row of targets) {
                    const next = { ...row, ...this.payload, updated_at: now };
                    await colRef.doc(String(row.id)).update({ ...this.payload, updated_at: now });
                    updated.push(next);
                }
                if (this.isSingle) {
                    return { data: updated[0] || null, error: null };
                }
                return { data: updated, error: null };
            }

            if (this.op === 'delete') {
                const targets = await this._fetchRows();
                const deletedIds = [];
                for (const row of targets) {
                    await colRef.doc(String(row.id)).delete();
                    deletedIds.push(row.id);
                }

                // Cascade deletes matching schema.sql
                if (this.table === 'quizzes' && deletedIds.length > 0) {
                    for (const qId of deletedIds) {
                        const qsSnap = await this.db.collection('questions').where('quiz_id', '==', qId).get();
                        for (const d of qsSnap.docs) await d.ref.delete();

                        const attSnap = await this.db.collection('quiz_attempts').where('quiz_id', '==', qId).get();
                        for (const attDoc of attSnap.docs) {
                            const ansSnap = await this.db.collection('attempt_answers').where('attempt_id', '==', attDoc.id).get();
                            for (const ansDoc of ansSnap.docs) await ansDoc.ref.delete();
                            await attDoc.ref.delete();
                        }
                    }
                } else if (this.table === 'questions' && deletedIds.length > 0) {
                    for (const questionId of deletedIds) {
                        const ansSnap = await this.db.collection('attempt_answers').where('question_id', '==', questionId).get();
                        for (const ansDoc of ansSnap.docs) await ansDoc.ref.delete();
                    }
                }

                return { data: null, error: null };
            }

            // SELECT
            let rows = await this._fetchRows();

            if (this.orderSpec) {
                const { col, ascending, nullsFirst } = this.orderSpec;
                rows.sort((a, b) => {
                    const va = a[col];
                    const vb = b[col];
                    if (va == null && vb == null) return 0;
                    if (va == null) return nullsFirst ? -1 : 1;
                    if (vb == null) return nullsFirst ? 1 : -1;
                    if (va < vb) return ascending ? -1 : 1;
                    if (va > vb) return ascending ? 1 : -1;
                    return 0;
                });
            }

            if (typeof this.limitCount === 'number') {
                rows = rows.slice(0, this.limitCount);
            }

            if (this.selectOpts.head && this.selectOpts.count === 'exact') {
                return { data: null, count: rows.length, error: null };
            }

            const resultRows = await this._applyJoins(rows);

            if (this.isSingle) {
                if (resultRows.length === 0) {
                    return { data: null, error: { message: 'Row not found' } };
                }
                return { data: resultRows[0], error: null };
            }

            return {
                data: resultRows,
                count: this.selectOpts.count === 'exact' ? resultRows.length : undefined,
                error: null
            };
        }

        then(resolve, reject) {
            const timeoutMs = 12000;
            const timeoutPromise = new Promise((_, rej) => {
                setTimeout(() => rej(new Error('Database request timed out. Make sure Firestore Database is created in Firebase Console.')), timeoutMs);
            });
            return Promise.race([this._execute(), timeoutPromise]).then(resolve, reject);
        }
    }

    function createFirebaseSupabaseClient(config) {
        if (!global.firebase) {
            throw new Error('Firebase SDK is not loaded.');
        }
        const app = global.firebase.apps && global.firebase.apps.length
            ? global.firebase.app()
            : global.firebase.initializeApp(config);
        const auth = app.auth();
        const db = app.firestore();
        try {
            // Auto-logout when the browser tab/window is closed
            auth.setPersistence(global.firebase.auth.Auth.Persistence.SESSION).catch(() => {});
        } catch (e) {}
        try {
            db.settings({ experimentalAutoDetectLongPolling: true });
        } catch (e) {
            // Ignore if settings were already applied
        }

        let authReadyPromise = null;
        function waitForAuthReady() {
            if (auth.currentUser !== undefined && authReadyPromise) {
                return authReadyPromise;
            }
            if (!authReadyPromise) {
                authReadyPromise = new Promise(resolve => {
                    const unsub = auth.onAuthStateChanged(() => {
                        unsub();
                        resolve(auth.currentUser);
                    });
                });
            }
            return authReadyPromise;
        }

        return {
            __isFirebaseBackend: true,
            __isLocalFallback: false,
            auth: {
                async getUser() {
                    try {
                        await waitForAuthReady();
                        const u = auth.currentUser;
                        if (!u) return { data: { user: null }, error: null };
                        return {
                            data: {
                                user: {
                                    id: u.uid,
                                    email: u.email,
                                    user_metadata: { name: u.displayName || '' }
                                }
                            },
                            error: null
                        };
                    } catch (err) {
                        return { data: { user: null }, error: { message: mapAuthError(err) } };
                    }
                },
                async signUp({ email, password, options }) {
                    try {
                        const cred = await auth.createUserWithEmailAndPassword(email, password);
                        if (options?.data?.name && cred.user) {
                            await cred.user.updateProfile({ displayName: options.data.name });
                        }
                        return {
                            data: {
                                user: {
                                    id: cred.user.uid,
                                    email: cred.user.email,
                                    user_metadata: options?.data || {}
                                },
                                session: cred.user ? { user: { id: cred.user.uid } } : null
                            },
                            error: null
                        };
                    } catch (err) {
                        return { data: { user: null }, error: { message: mapAuthError(err) } };
                    }
                },
                async signInWithPassword({ email, password }) {
                    try {
                        const cred = await auth.signInWithEmailAndPassword(email, password);
                        return {
                            data: {
                                user: {
                                    id: cred.user.uid,
                                    email: cred.user.email
                                }
                            },
                            error: null
                        };
                    } catch (err) {
                        return { data: { user: null }, error: { message: mapAuthError(err) } };
                    }
                },
                async signOut() {
                    try {
                        await auth.signOut();
                        return { error: null };
                    } catch (err) {
                        return { error: { message: mapAuthError(err) } };
                    }
                },
                async resetPasswordForEmail(email) {
                    try {
                        await auth.sendPasswordResetEmail(email);
                        return { data: {}, error: null };
                    } catch (err) {
                        return { data: null, error: { message: mapAuthError(err) } };
                    }
                }
            },
            from(table) {
                return new FirebaseQueryBuilder(db, table);
            }
        };
    }

    global.createFirebaseSupabaseClient = createFirebaseSupabaseClient;
})(window);
