// LocalStorage-backed Supabase-compatible fallback client.
// Automatically used when the configured Supabase project is unreachable or unconfigured.

(function(global) {
    const DB_KEY = 'quiz_app_local_db_v1';
    const SESSION_KEY = 'quiz_app_local_session_v1';

    function generateUUID() {
        if (typeof crypto !== 'undefined' && crypto.randomUUID) {
            return crypto.randomUUID();
        }
        return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, function(c) {
            const r = Math.random() * 16 | 0;
            const v = c === 'x' ? r : (r & 0x3 | 0x8);
            return v.toString(16);
        });
    }

    function seedDatabase() {
        const adminId = '00000000-0000-4000-8000-000000000001';
        const studentId = '00000000-0000-4000-8000-000000000002';
        const quiz1Id = '10000000-0000-4000-8000-000000000001';
        const quiz2Id = '10000000-0000-4000-8000-000000000002';
        const now = new Date().toISOString();

        return {
            users: [
                { id: adminId, email: 'admin@quiz.com', password: 'admin123' },
                { id: studentId, email: 'student@quiz.com', password: 'student123' }
            ],
            profiles: [
                {
                    id: adminId,
                    name: 'Admin User',
                    age: 30,
                    qualification: 'College',
                    email: 'admin@quiz.com',
                    role: 'admin',
                    created_at: now,
                    updated_at: now
                },
                {
                    id: studentId,
                    name: 'Demo Student',
                    age: 19,
                    qualification: 'College',
                    email: 'student@quiz.com',
                    role: 'student',
                    created_at: now,
                    updated_at: now
                }
            ],
            quizzes: [
                {
                    id: quiz1Id,
                    title: 'Web Development Fundamentals',
                    description: 'Test your knowledge of HTML, CSS, and JavaScript basics.',
                    qualification: 'Both',
                    duration_minutes: 10,
                    is_published: true,
                    created_by: adminId,
                    created_at: now,
                    updated_at: now
                },
                {
                    id: quiz2Id,
                    title: 'General Science & Logic',
                    description: 'Core science and analytical reasoning questions.',
                    qualification: 'School',
                    duration_minutes: 5,
                    is_published: true,
                    created_by: adminId,
                    created_at: now,
                    updated_at: now
                }
            ],
            questions: [
                {
                    id: generateUUID(),
                    quiz_id: quiz1Id,
                    question_text: 'What does HTML stand for?',
                    option_a: 'Hyper Text Markup Language',
                    option_b: 'High Tech Modern Language',
                    option_c: 'Hyperlink Text Management Language',
                    option_d: 'Home Tool Markup Language',
                    correct_answer: 'A',
                    marks: 2,
                    question_order: 1,
                    created_at: now,
                    updated_at: now
                },
                {
                    id: generateUUID(),
                    quiz_id: quiz1Id,
                    question_text: 'Which CSS property controls the text size?',
                    option_a: 'text-style',
                    option_b: 'font-size',
                    option_c: 'text-size',
                    option_d: 'font-weight',
                    correct_answer: 'B',
                    marks: 2,
                    question_order: 2,
                    created_at: now,
                    updated_at: now
                },
                {
                    id: generateUUID(),
                    quiz_id: quiz1Id,
                    question_text: 'Which method converts a JSON string into a JavaScript object?',
                    option_a: 'JSON.stringify()',
                    option_b: 'JSON.object()',
                    option_c: 'JSON.parse()',
                    option_d: 'JSON.convert()',
                    correct_answer: 'C',
                    marks: 2,
                    question_order: 3,
                    created_at: now,
                    updated_at: now
                },
                {
                    id: generateUUID(),
                    quiz_id: quiz2Id,
                    question_text: 'What is the chemical symbol for Water?',
                    option_a: 'O2',
                    option_b: 'CO2',
                    option_c: 'H2O',
                    option_d: 'NaCl',
                    correct_answer: 'C',
                    marks: 1,
                    question_order: 1,
                    created_at: now,
                    updated_at: now
                },
                {
                    id: generateUUID(),
                    quiz_id: quiz2Id,
                    question_text: 'Which planet is known as the Red Planet?',
                    option_a: 'Venus',
                    option_b: 'Mars',
                    option_c: 'Jupiter',
                    option_d: 'Saturn',
                    correct_answer: 'B',
                    marks: 1,
                    question_order: 2,
                    created_at: now,
                    updated_at: now
                }
            ],
            quiz_attempts: [],
            attempt_answers: []
        };
    }

    function loadDB() {
        try {
            const raw = localStorage.getItem(DB_KEY);
            if (raw) return JSON.parse(raw);
        } catch (e) {
            console.warn('Failed to parse local DB, re-seeding.', e);
        }
        const seeded = seedDatabase();
        saveDB(seeded);
        return seeded;
    }

    function saveDB(db) {
        localStorage.setItem(DB_KEY, JSON.stringify(db));
    }

    function getSessionUser() {
        try {
            const raw = localStorage.getItem(SESSION_KEY);
            return raw ? JSON.parse(raw) : null;
        } catch (e) {
            return null;
        }
    }

    function setSessionUser(user) {
        if (user) {
            localStorage.setItem(SESSION_KEY, JSON.stringify(user));
        } else {
            localStorage.removeItem(SESSION_KEY);
        }
    }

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

    function applyJoin(row, sourceTable, joins, db) {
        if (!joins.length) return row;
        const copy = { ...row };
        joins.forEach(join => {
            let fkCol = null;
            if (sourceTable === 'quiz_attempts' && join.table === 'profiles') fkCol = 'student_id';
            else if (sourceTable === 'quiz_attempts' && join.table === 'quizzes') fkCol = 'quiz_id';
            else if (sourceTable === 'attempt_answers' && join.table === 'questions') fkCol = 'question_id';
            else if (sourceTable === 'questions' && join.table === 'quizzes') fkCol = 'quiz_id';

            if (!fkCol || !db[join.table]) {
                copy[join.table] = null;
                return;
            }
            const target = db[join.table].find(r => r.id === row[fkCol]);
            if (!target) {
                copy[join.table] = null;
                return;
            }
            if (join.fields.includes('*')) {
                copy[join.table] = { ...target };
            } else {
                const projected = {};
                join.fields.forEach(f => { projected[f] = target[f]; });
                copy[join.table] = projected;
            }
        });
        return copy;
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

    class LocalQueryBuilder {
        constructor(table) {
            this.table = table;
            this.op = 'select';
            this.selectStr = '*';
            this.selectOpts = {};
            this.payload = null;
            this.filters = [];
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
                // Chained after insert/update (e.g. .insert([...]).select().single())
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
            this.filters.push(row => row[col] === val);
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
            for (const fn of this.filters) {
                if (!fn(row)) return false;
            }
            for (const expr of this.orFilters) {
                if (!matchesOrExpr(row, expr)) return false;
            }
            return true;
        }

        _execute() {
            const db = loadDB();
            if (!db[this.table]) {
                return { data: null, error: { message: `Table ${this.table} does not exist` } };
            }

            const now = new Date().toISOString();

            if (this.op === 'insert') {
                const inserted = this.payload.map(item => ({
                    id: item.id || generateUUID(),
                    created_at: item.created_at || now,
                    updated_at: item.updated_at || now,
                    ...item
                }));
                db[this.table].push(...inserted);
                saveDB(db);
                if (this.isSingle) {
                    return { data: inserted[0] || null, error: null };
                }
                return { data: inserted, error: null };
            }

            if (this.op === 'update') {
                const updated = [];
                db[this.table] = db[this.table].map(row => {
                    if (this._matches(row)) {
                        const next = { ...row, ...this.payload, updated_at: now };
                        updated.push(next);
                        return next;
                    }
                    return row;
                });
                saveDB(db);
                if (this.isSingle) {
                    return { data: updated[0] || null, error: null };
                }
                return { data: updated, error: null };
            }

            if (this.op === 'delete') {
                const deletedIds = [];
                db[this.table] = db[this.table].filter(row => {
                    if (this._matches(row)) {
                        deletedIds.push(row.id);
                        return false;
                    }
                    return true;
                });

                // Cascade deletes matching schema.sql
                if (this.table === 'quizzes' && deletedIds.length > 0) {
                    db.questions = db.questions.filter(q => !deletedIds.includes(q.quiz_id));
                    const attemptIds = db.quiz_attempts
                        .filter(a => deletedIds.includes(a.quiz_id))
                        .map(a => a.id);
                    db.quiz_attempts = db.quiz_attempts.filter(a => !deletedIds.includes(a.quiz_id));
                    db.attempt_answers = db.attempt_answers.filter(ans => !attemptIds.includes(ans.attempt_id));
                }

                saveDB(db);
                return { data: null, error: null };
            }

            // SELECT
            let rows = db[this.table].filter(row => this._matches(row));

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

            const joins = parseSelectJoins(this.selectStr);
            const resultRows = rows.map(r => applyJoin(r, this.table, joins, db));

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
            try {
                const res = this._execute();
                return Promise.resolve(res).then(resolve, reject);
            } catch (err) {
                return Promise.reject(err).then(resolve, reject);
            }
        }
    }

    function createLocalSupabaseClient() {
        return {
            __isLocalFallback: true,
            auth: {
                async getUser() {
                    const user = getSessionUser();
                    return { data: { user }, error: null };
                },
                async signUp({ email, password, options }) {
                    const db = loadDB();
                    const existing = db.users.find(u => u.email.toLowerCase() === email.toLowerCase());
                    if (existing) {
                        return { data: { user: null }, error: { message: 'User already registered with this email.' } };
                    }
                    const newUser = {
                        id: generateUUID(),
                        email,
                        password,
                        user_metadata: options?.data || {}
                    };
                    db.users.push(newUser);
                    saveDB(db);
                    const publicUser = { id: newUser.id, email: newUser.email, user_metadata: newUser.user_metadata };
                    return { data: { user: publicUser }, error: null };
                },
                async signInWithPassword({ email, password }) {
                    const db = loadDB();
                    const found = db.users.find(
                        u => u.email.toLowerCase() === email.toLowerCase() && u.password === password
                    );
                    if (!found) {
                        return { data: { user: null }, error: { message: 'Invalid email or password.' } };
                    }
                    const publicUser = { id: found.id, email: found.email };
                    setSessionUser(publicUser);
                    return { data: { user: publicUser }, error: null };
                },
                async signOut() {
                    setSessionUser(null);
                    return { error: null };
                },
                async resetPasswordForEmail(email) {
                    const db = loadDB();
                    const found = db.users.find(u => u.email.toLowerCase() === email.toLowerCase());
                    if (!found) {
                        return { data: null, error: { message: 'No user found with this email.' } };
                    }
                    return { data: {}, error: null };
                }
            },
            from(table) {
                return new LocalQueryBuilder(table);
            }
        };
    }

    global.createLocalSupabaseClient = createLocalSupabaseClient;
})(window);
