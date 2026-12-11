// LocalStorage-backed Supabase-compatible fallback client.
// Automatically used when the configured Supabase project is unreachable or unconfigured.

(function(global) {
    const DB_KEY = 'quiz_app_local_db_v3';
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
        const quiz3Id = '10000000-0000-4000-8000-000000000003';
        const quiz4Id = '10000000-0000-4000-8000-000000000004';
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
                    description: 'Test your knowledge of HTML, CSS, and JavaScript basics with negative marking.',
                    category: 'HTML & CSS',
                    qualification: 'Both',
                    duration_minutes: 10,
                    negative_marks: 0.25,
                    quiz_code: 'WEB101',
                    allow_retake: false,
                    is_published: true,
                    created_by: adminId,
                    created_at: now,
                    updated_at: now
                },
                {
                    id: quiz2Id,
                    title: 'General Science & Logic',
                    description: 'Core science MCQ and True/False reasoning questions.',
                    category: 'Science',
                    qualification: 'School',
                    duration_minutes: 5,
                    negative_marks: 0,
                    quiz_code: 'SCI202',
                    allow_retake: true,
                    is_published: true,
                    created_by: adminId,
                    created_at: now,
                    updated_at: now
                },
                {
                    id: quiz3Id,
                    title: 'JavaScript Mixed-Format Challenge',
                    description: 'Includes MCQ, True/False, Multiple Select, Short Answer, and Code Snippets.',
                    category: 'JavaScript',
                    qualification: 'Both',
                    duration_minutes: 12,
                    negative_marks: 0.5,
                    quiz_code: 'JS303',
                    allow_retake: true,
                    is_published: true,
                    created_by: adminId,
                    created_at: now,
                    updated_at: now
                },
                {
                    id: quiz4Id,
                    title: 'All-7-Formats Showcase Quiz',
                    description: 'Demo quiz featuring Choose It, True/False, Multi-Select, Fill Ups, Sentence Answer, Math Sum & Coding.',
                    category: 'Mixed Formats',
                    qualification: 'Both',
                    duration_minutes: 15,
                    quiz_mode: 'practice',
                    negative_marks: 0,
                    quiz_code: 'ALL707',
                    allow_retake: true,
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
                    question_type: 'mcq',
                    difficulty: 'Easy',
                    question_text: 'What does HTML stand for?',
                    option_a: 'Hyper Text Markup Language',
                    option_b: 'High Tech Modern Language',
                    option_c: 'Hyperlink Text Management Language',
                    option_d: 'Home Tool Markup Language',
                    correct_answer: 'A',
                    explanation: 'HTML stands for Hyper Text Markup Language, the standard markup for web pages.',
                    marks: 2,
                    question_order: 1,
                    created_at: now,
                    updated_at: now
                },
                {
                    id: generateUUID(),
                    quiz_id: quiz1Id,
                    question_type: 'mcq',
                    difficulty: 'Easy',
                    question_text: 'Which CSS property controls the text size?',
                    option_a: 'text-style',
                    option_b: 'font-size',
                    option_c: 'text-size',
                    option_d: 'font-weight',
                    correct_answer: 'B',
                    explanation: 'The CSS font-size property sets the size of the font.',
                    marks: 2,
                    question_order: 2,
                    created_at: now,
                    updated_at: now
                },
                {
                    id: generateUUID(),
                    quiz_id: quiz1Id,
                    question_type: 'mcq',
                    difficulty: 'Medium',
                    question_text: 'Which method converts a JSON string into a JavaScript object?',
                    option_a: 'JSON.stringify()',
                    option_b: 'JSON.object()',
                    option_c: 'JSON.parse()',
                    option_d: 'JSON.convert()',
                    correct_answer: 'C',
                    code_snippet: 'const obj = ____(\'{"score": 95}\');',
                    explanation: 'JSON.parse() parses a JSON string and constructs the JS value or object.',
                    marks: 2,
                    question_order: 3,
                    created_at: now,
                    updated_at: now
                },
                {
                    id: generateUUID(),
                    quiz_id: quiz2Id,
                    question_type: 'mcq',
                    difficulty: 'Easy',
                    question_text: 'What is the chemical symbol for Water?',
                    option_a: 'O2',
                    option_b: 'CO2',
                    option_c: 'H2O',
                    option_d: 'NaCl',
                    correct_answer: 'C',
                    explanation: 'A water molecule consists of two hydrogen atoms and one oxygen atom (H2O).',
                    marks: 1,
                    question_order: 1,
                    created_at: now,
                    updated_at: now
                },
                {
                    id: generateUUID(),
                    quiz_id: quiz2Id,
                    question_type: 'true_false',
                    difficulty: 'Easy',
                    question_text: 'Light travels faster than sound.',
                    option_a: 'True',
                    option_b: 'False',
                    option_c: '',
                    option_d: '',
                    correct_answer: 'A',
                    explanation: 'Light travels at ~300,000 km/s in vacuum, far faster than sound (~343 m/s in air).',
                    marks: 1,
                    question_order: 2,
                    created_at: now,
                    updated_at: now
                },
                {
                    id: generateUUID(),
                    quiz_id: quiz3Id,
                    question_type: 'mcq',
                    difficulty: 'Medium',
                    question_text: 'What is the output of this JavaScript snippet?',
                    option_a: 'number',
                    option_b: 'string',
                    option_c: 'object',
                    option_d: 'undefined',
                    correct_answer: 'B',
                    code_snippet: 'console.log(typeof ("5" + 3));',
                    explanation: 'The + operator concatenates a string and a number into the string "53".',
                    marks: 2,
                    question_order: 1,
                    created_at: now,
                    updated_at: now
                },
                {
                    id: generateUUID(),
                    quiz_id: quiz3Id,
                    question_type: 'true_false',
                    difficulty: 'Easy',
                    question_text: 'Variables declared with const cannot be reassigned.',
                    option_a: 'True',
                    option_b: 'False',
                    option_c: '',
                    option_d: '',
                    correct_answer: 'A',
                    explanation: 'const creates a read-only binding that cannot be reassigned after initialization.',
                    marks: 1,
                    question_order: 2,
                    created_at: now,
                    updated_at: now
                },
                {
                    id: generateUUID(),
                    quiz_id: quiz3Id,
                    question_type: 'multi_select',
                    difficulty: 'Hard',
                    question_text: 'Select ALL valid JavaScript primitive types.',
                    option_a: 'String',
                    option_b: 'Array',
                    option_c: 'Boolean',
                    option_d: 'Number',
                    correct_answer: 'A,C,D',
                    explanation: 'String, Boolean, and Number are primitives; Array is a type of Object.',
                    marks: 3,
                    question_order: 3,
                    created_at: now,
                    updated_at: now
                },
                {
                    id: generateUUID(),
                    quiz_id: quiz3Id,
                    question_type: 'short_answer',
                    difficulty: 'Medium',
                    question_text: 'Which keyword declares a block-scoped mutable variable in JavaScript?',
                    option_a: '',
                    option_b: '',
                    option_c: '',
                    option_d: '',
                    correct_answer: 'let',
                    explanation: 'let declares a block-scoped variable whose value can be reassigned.',
                    marks: 2,
                    question_order: 4,
                    created_at: now,
                    updated_at: now
                },
                {
                    id: generateUUID(),
                    quiz_id: quiz4Id,
                    question_type: 'mcq',
                    difficulty: 'Easy',
                    question_text: 'Choose the correct HTTP status code for Not Found.',
                    option_a: '200', option_b: '301', option_c: '404', option_d: '500',
                    correct_answer: 'C',
                    explanation: '404 means the requested resource was not found.',
                    marks: 1, question_order: 1, created_at: now, updated_at: now
                },
                {
                    id: generateUUID(),
                    quiz_id: quiz4Id,
                    question_type: 'true_false',
                    difficulty: 'Easy',
                    question_text: 'HTML is a programming language.',
                    option_a: 'True', option_b: 'False', option_c: '', option_d: '',
                    correct_answer: 'B',
                    explanation: 'HTML is a markup language, not a programming language.',
                    marks: 1, question_order: 2, created_at: now, updated_at: now
                },
                {
                    id: generateUUID(),
                    quiz_id: quiz4Id,
                    question_type: 'multi_select',
                    difficulty: 'Medium',
                    question_text: 'Select ALL primary colors of light (RGB).',
                    option_a: 'Red', option_b: 'Green', option_c: 'Yellow', option_d: 'Blue',
                    correct_answer: 'A,B,D',
                    explanation: 'Additive primary colors of light are Red, Green, and Blue.',
                    marks: 2, question_order: 3, created_at: now, updated_at: now
                },
                {
                    id: generateUUID(),
                    quiz_id: quiz4Id,
                    question_type: 'fill_blank',
                    difficulty: 'Easy',
                    question_text: 'The capital city of India is ___.',
                    option_a: '', option_b: '', option_c: '', option_d: '',
                    correct_answer: 'New Delhi',
                    explanation: 'New Delhi is the capital of India.',
                    marks: 1, question_order: 4, created_at: now, updated_at: now
                },
                {
                    id: generateUUID(),
                    quiz_id: quiz4Id,
                    question_type: 'short_answer',
                    difficulty: 'Medium',
                    question_text: 'Answer in one sentence: What is CSS used for?',
                    option_a: '', option_b: '', option_c: '', option_d: '',
                    correct_answer: 'style',
                    explanation: 'CSS is used to style and layout web pages.',
                    marks: 2, question_order: 5, created_at: now, updated_at: now
                },
                {
                    id: generateUUID(),
                    quiz_id: quiz4Id,
                    question_type: 'math',
                    difficulty: 'Easy',
                    question_text: 'Math Sum: Solve 15 × 4 + 10 = ?',
                    option_a: '', option_b: '', option_c: '', option_d: '',
                    correct_answer: '70',
                    explanation: '15 × 4 = 60, and 60 + 10 = 70.',
                    marks: 2, question_order: 6, created_at: now, updated_at: now
                },
                {
                    id: generateUUID(),
                    quiz_id: quiz4Id,
                    question_type: 'coding',
                    difficulty: 'Medium',
                    code_language: 'JavaScript',
                    code_snippet: '// Print "Hello World" to the browser console',
                    question_text: 'Write a JavaScript statement that prints Hello World to the console.',
                    option_a: '', option_b: '', option_c: '', option_d: '',
                    correct_answer: 'console.log',
                    explanation: 'console.log("Hello World"); prints output to the console.',
                    marks: 3, question_order: 7, created_at: now, updated_at: now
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
                if (this.table === 'profiles') {
                    inserted.forEach(row => {
                        const existingIdx = db.profiles.findIndex(p => p.id === row.id);
                        if (existingIdx >= 0) {
                            db.profiles[existingIdx] = { ...db.profiles[existingIdx], ...row, updated_at: now };
                        } else {
                            db.profiles.push(row);
                        }
                    });
                } else {
                    db[this.table].push(...inserted);
                }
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
                } else if (this.table === 'questions' && deletedIds.length > 0) {
                    db.attempt_answers = db.attempt_answers.filter(ans => !deletedIds.includes(ans.question_id));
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
