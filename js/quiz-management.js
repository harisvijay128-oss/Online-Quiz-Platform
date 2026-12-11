// Admin quiz management
let adminQuizzesCache = [];

function generateQuizCode() {
    const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
    let code = '';
    for (let i = 0; i < 6; i++) {
        code += chars[Math.floor(Math.random() * chars.length)];
    }
    return code;
}

async function loadQuizzesForAdmin() {
    const container = document.getElementById('quizListContainer');
    if (!container) return;
    container.innerHTML = '<p>Loading quizzes...</p>';

    const { data, error } = await dbClient
        .from('quizzes')
        .select('*')
        .order('created_at', { ascending: false });

    if (error) {
        container.innerHTML = '<p>Error loading quizzes.</p>';
        return;
    }

    if (!data || data.length === 0) {
        container.innerHTML = '<p>No quizzes created yet. <a href="create-quiz.html">Create one</a>.</p>';
        return;
    }

    adminQuizzesCache = data;

    const counts = await Promise.all(data.map(async (quiz) => {
        const { count, error: countErr } = await dbClient
            .from('questions')
            .select('*', { count: 'exact', head: true })
            .eq('quiz_id', quiz.id);
        return countErr ? 0 : count;
    }));

    let html = '<div class="table-responsive"><table><thead><tr><th>Title</th><th>Code</th><th>Topic</th><th>Qualification</th><th>Questions</th><th>Duration</th><th>Status</th><th>Created</th><th>Actions</th></tr></thead><tbody>';
    data.forEach((quiz, index) => {
        const qCount = counts[index];
        const link = new URL(`../student/quiz.html?id=${encodeURIComponent(quiz.id)}`, window.location.href).href;
        html += `<tr>
            <td>${escapeHtml(quiz.title)}</td>
            <td><code>${escapeHtml(quiz.quiz_code || '-')}</code></td>
            <td>${escapeHtml(quiz.category || 'General')}</td>
            <td>${escapeHtml(quiz.qualification)}</td>
            <td>${qCount}</td>
            <td>${quiz.duration_minutes} min</td>
            <td>${quiz.is_published ? '✅ Published' : '📝 Draft'}</td>
            <td>${new Date(quiz.created_at).toLocaleDateString()}</td>
            <td>
                <a href="questions.html?quizId=${encodeURIComponent(quiz.id)}" class="btn btn-sm btn-secondary">Questions</a>
                <button class="btn btn-sm btn-primary edit-quiz" data-id="${escapeHtml(quiz.id)}">Edit</button>
                <button class="btn btn-sm btn-outline duplicate-quiz" data-id="${escapeHtml(quiz.id)}">Duplicate</button>
                <button class="btn btn-sm ${quiz.is_published ? 'btn-warning' : 'btn-success'} toggle-publish" data-id="${escapeHtml(quiz.id)}" data-pub="${quiz.is_published}">${quiz.is_published ? 'Unpublish' : 'Publish'}</button>
                <button class="btn btn-sm btn-secondary toggle-retake" data-id="${escapeHtml(quiz.id)}" data-retake="${Boolean(quiz.allow_retake)}">${quiz.allow_retake ? 'Retake: ON' : 'Retake: OFF'}</button>
                <button class="btn btn-sm btn-outline copy-link" data-link="${escapeHtml(link)}">Copy Link</button>
                <button class="btn btn-sm btn-danger delete-quiz" data-id="${escapeHtml(quiz.id)}">Delete</button>
            </td>
        </tr>`;
    });
    html += '</tbody></table></div>';
    container.innerHTML = html;

    // Attach event listeners
    container.querySelectorAll('.toggle-publish').forEach(btn => {
        btn.addEventListener('click', async function() {
            const quizId = this.dataset.id;
            const current = this.dataset.pub === 'true';
            const newVal = !current;
            if (!confirm(`Are you sure you want to ${newVal ? 'publish' : 'unpublish'} this quiz?`)) return;
            const { error } = await dbClient
                .from('quizzes')
                .update({ is_published: newVal })
                .eq('id', quizId);
            if (error) {
                alert('Update failed: ' + error.message);
            } else {
                loadQuizzesForAdmin(); // refresh
            }
        });
    });

    container.querySelectorAll('.edit-quiz').forEach(btn => {
        btn.addEventListener('click', () => openEditQuizModal(btn.dataset.id));
    });

    container.querySelectorAll('.duplicate-quiz').forEach(btn => {
        btn.addEventListener('click', () => duplicateQuiz(btn.dataset.id));
    });

    container.querySelectorAll('.toggle-retake').forEach(btn => {
        btn.addEventListener('click', async function() {
            const quizId = this.dataset.id;
            const current = this.dataset.retake === 'true';
            const { error } = await dbClient
                .from('quizzes')
                .update({ allow_retake: !current })
                .eq('id', quizId);
            if (error) {
                alert('Update failed: ' + error.message);
            } else {
                loadQuizzesForAdmin();
            }
        });
    });

    container.querySelectorAll('.copy-link').forEach(btn => {
        btn.addEventListener('click', function() {
            const link = this.dataset.link;
            navigator.clipboard.writeText(link).then(() => {
                alert('Quiz link copied to clipboard!');
            }).catch(() => {
                // fallback
                prompt('Copy this link:', link);
            });
        });
    });

    container.querySelectorAll('.delete-quiz').forEach(btn => {
        btn.addEventListener('click', async function() {
            const quizId = this.dataset.id;
            if (!confirm('Are you sure you want to delete this quiz and all its questions? This cannot be undone.')) return;
            const { error } = await dbClient
                .from('quizzes')
                .delete()
                .eq('id', quizId);
            if (error) {
                alert('Delete failed: ' + error.message);
            } else {
                loadQuizzesForAdmin();
            }
        });
    });
}

// Create quiz handler
async function createQuizHandler(e) {
    e.preventDefault();
    const title = document.getElementById('quizTitle').value.trim();
    const description = document.getElementById('quizDescription').value.trim();
    const qualification = document.getElementById('quizQualification').value;
    const duration = parseInt(document.getElementById('quizDuration').value);
    const category = (document.getElementById('quizCategory')?.value || '').trim() || 'General';
    const quiz_mode = document.getElementById('quizMode')?.value || 'test';
    const negative_marks = Math.max(0, parseFloat(document.getElementById('quizNegativeMarks')?.value) || 0);
    const start_time = document.getElementById('quizStartTime')?.value || null;
    const end_time = document.getElementById('quizEndTime')?.value || null;
    const allowRetakeEl = document.getElementById('quizAllowRetake');
    const allow_retake = allowRetakeEl ? allowRetakeEl.checked : false;
    const quiz_code = generateQuizCode();

    if (!title) {
        alert('Title is required.');
        return;
    }
    if (isNaN(duration) || duration < 1) {
        alert('Duration must be at least 1 minute.');
        return;
    }

    const { data: { user } } = await dbClient.auth.getUser();
    if (!user) {
        alert('Session expired. Please log in again.');
        window.location.href = '../login.html';
        return;
    }
    const { data, error } = await dbClient
        .from('quizzes')
        .insert([{
            title,
            description,
            qualification,
            duration_minutes: duration,
            category,
            quiz_mode,
            negative_marks,
            start_time,
            end_time,
            quiz_code,
            allow_retake: allow_retake,
            created_by: user.id,
            is_published: false
        }])
        .select()
        .single();

    if (error) {
        document.getElementById('createQuizMessage').innerHTML = `<span style="color:red;">Error: ${escapeHtml(error.message)}</span>`;
    } else {
        document.getElementById('createQuizMessage').innerHTML = `<span style="color:green;">Quiz created! <a href="questions.html?quizId=${encodeURIComponent(data.id)}">Add questions</a></span>`;
        // Optionally redirect
        setTimeout(() => {
            window.location.href = `questions.html?quizId=${data.id}`;
        }, 1500);
    }
}

function openEditQuizModal(quizId) {
    const quiz = adminQuizzesCache.find(q => q.id === quizId);
    const modal = document.getElementById('editQuizModal');
    if (!quiz || !modal) return;

    document.getElementById('editQuizId').value = quiz.id;
    document.getElementById('editQuizTitle').value = quiz.title || '';
    document.getElementById('editQuizDescription').value = quiz.description || '';
    document.getElementById('editQuizQualification').value = quiz.qualification || 'Both';
    document.getElementById('editQuizDuration').value = quiz.duration_minutes || 10;
    if (document.getElementById('editQuizCategory')) document.getElementById('editQuizCategory').value = quiz.category || '';
    if (document.getElementById('editQuizNegativeMarks')) document.getElementById('editQuizNegativeMarks').value = quiz.negative_marks || 0;
    if (document.getElementById('editQuizStartTime')) document.getElementById('editQuizStartTime').value = quiz.start_time || '';
    if (document.getElementById('editQuizEndTime')) document.getElementById('editQuizEndTime').value = quiz.end_time || '';
    document.getElementById('editQuizAllowRetake').checked = Boolean(quiz.allow_retake);

    modal.style.display = 'flex';
    modal.querySelectorAll('.close-modal').forEach(el => {
        el.onclick = () => { modal.style.display = 'none'; };
    });
    modal.onclick = e => { if (e.target === modal) modal.style.display = 'none'; };

    const form = document.getElementById('editQuizForm');
    form.onsubmit = async function(e) {
        e.preventDefault();
        const title = document.getElementById('editQuizTitle').value.trim();
        const description = document.getElementById('editQuizDescription').value.trim();
        const qualification = document.getElementById('editQuizQualification').value;
        const duration_minutes = parseInt(document.getElementById('editQuizDuration').value);
        const category = (document.getElementById('editQuizCategory')?.value || '').trim() || 'General';
        const negative_marks = Math.max(0, parseFloat(document.getElementById('editQuizNegativeMarks')?.value) || 0);
        const start_time = document.getElementById('editQuizStartTime')?.value || null;
        const end_time = document.getElementById('editQuizEndTime')?.value || null;
        const allow_retake = document.getElementById('editQuizAllowRetake').checked;
        if (!title || isNaN(duration_minutes) || duration_minutes < 1) {
            showToast('Valid title and duration are required.', 'error');
            return;
        }
        const updatePayload = { title, description, qualification, duration_minutes, category, negative_marks, start_time, end_time, allow_retake };
        if (!quiz.quiz_code) updatePayload.quiz_code = generateQuizCode();
        const { error } = await dbClient
            .from('quizzes')
            .update(updatePayload)
            .eq('id', quiz.id);
        if (error) {
            alert('Update failed: ' + error.message);
        } else {
            modal.style.display = 'none';
            loadQuizzesForAdmin();
        }
    };
}

async function duplicateQuiz(quizId) {
    const source = adminQuizzesCache.find(q => q.id === quizId);
    if (!source) return;
    if (!confirm(`Duplicate "${source.title}" and all its questions?`)) return;

    const { data: { user } } = await dbClient.auth.getUser();
    const { data: newQuiz, error } = await dbClient
        .from('quizzes')
        .insert([{
            title: `${source.title} (Copy)`,
            description: source.description || '',
            qualification: source.qualification,
            duration_minutes: source.duration_minutes,
            allow_retake: Boolean(source.allow_retake),
            created_by: user ? user.id : null,
            is_published: false
        }])
        .select()
        .single();

    if (error || !newQuiz) {
        alert('Duplicate failed: ' + (error?.message || 'Unknown error'));
        return;
    }

    const { data: qs } = await dbClient
        .from('questions')
        .select('*')
        .eq('quiz_id', quizId);

    if (qs && qs.length > 0) {
        const copies = qs.map(q => ({
            quiz_id: newQuiz.id,
            question_text: q.question_text,
            option_a: q.option_a,
            option_b: q.option_b,
            option_c: q.option_c,
            option_d: q.option_d,
            correct_answer: q.correct_answer,
            marks: q.marks,
            question_order: q.question_order ?? null
        }));
        await dbClient.from('questions').insert(copies);
    }

    alert('Quiz duplicated successfully as Draft!');
    loadQuizzesForAdmin();
}

// Quick-start Quiz Templates (1-click creation on admin/create-quiz.html)
const QUIZ_TEMPLATES = {
    web: {
        title: 'Web Dev Basics Template',
        description: 'Core HTML & CSS fundamentals with instant feedback.',
        category: 'HTML & CSS',
        qualification: 'Both',
        duration_minutes: 8,
        quiz_mode: 'practice',
        questions: [
            { question_type: 'mcq', difficulty: 'Easy', question_text: 'Which tag creates a hyperlink in HTML?', option_a: '<a>', option_b: '<link>', option_c: '<href>', option_d: '<url>', correct_answer: 'A', explanation: 'The <a> anchor tag defines a hyperlink.', marks: 1, question_order: 1 },
            { question_type: 'true_false', difficulty: 'Easy', question_text: 'CSS Grid supports 2-dimensional layouts.', option_a: 'True', option_b: 'False', option_c: '', option_d: '', correct_answer: 'A', explanation: 'CSS Grid handles both rows and columns.', marks: 1, question_order: 2 },
            { question_type: 'mcq', difficulty: 'Medium', question_text: 'Which property changes text color in CSS?', option_a: 'font-color', option_b: 'text-color', option_c: 'color', option_d: 'fg', correct_answer: 'C', explanation: 'The color property sets foreground text color.', marks: 2, question_order: 3 }
        ]
    },
    js: {
        title: 'JavaScript Mixed Format Template',
        description: 'MCQ, True/False, Multi-Select, and Short Answer.',
        category: 'JavaScript',
        qualification: 'College',
        duration_minutes: 10,
        quiz_mode: 'practice',
        questions: [
            { question_type: 'mcq', difficulty: 'Medium', question_text: 'Which method adds an item to the end of an array?', option_a: 'push()', option_b: 'pop()', option_c: 'shift()', option_d: 'slice()', correct_answer: 'A', explanation: 'Array.push() appends one or more elements.', marks: 2, question_order: 1 },
            { question_type: 'true_false', difficulty: 'Easy', question_text: 'typeof null returns "object" in JavaScript.', option_a: 'True', option_b: 'False', option_c: '', option_d: '', correct_answer: 'A', explanation: 'It is a well-known legacy behavior of JavaScript.', marks: 1, question_order: 2 },
            { question_type: 'multi_select', difficulty: 'Hard', question_text: 'Select ALL valid loop keywords in JavaScript.', option_a: 'for', option_b: 'while', option_c: 'loop', option_d: 'do', correct_answer: 'A,B,D', explanation: 'for, while, and do...while are valid JS loops.', marks: 3, question_order: 3 },
            { question_type: 'short_answer', difficulty: 'Medium', question_text: 'Keyword used to declare a constant in ES6?', option_a: '', option_b: '', option_c: '', option_d: '', correct_answer: 'const', explanation: 'const creates a read-only block-scoped binding.', marks: 2, question_order: 4 }
        ]
    },
    science: {
        title: 'General Science Starter Quiz',
        description: 'Quick science check for school students.',
        category: 'Science',
        qualification: 'School',
        duration_minutes: 6,
        quiz_mode: 'test',
        questions: [
            { question_type: 'mcq', difficulty: 'Easy', question_text: 'Which planet is closest to the Sun?', option_a: 'Venus', option_b: 'Mercury', option_c: 'Mars', option_d: 'Earth', correct_answer: 'B', explanation: 'Mercury is the innermost planet.', marks: 1, question_order: 1 },
            { question_type: 'true_false', difficulty: 'Easy', question_text: 'Sound can travel through a vacuum.', option_a: 'True', option_b: 'False', option_c: '', option_d: '', correct_answer: 'B', explanation: 'Sound requires a medium like air, water, or solid.', marks: 1, question_order: 2 },
            { question_type: 'mcq', difficulty: 'Medium', question_text: 'What gas do plants absorb during photosynthesis?', option_a: 'Oxygen', option_b: 'Nitrogen', option_c: 'Carbon Dioxide', option_d: 'Hydrogen', correct_answer: 'C', explanation: 'Plants take in CO2 and release O2.', marks: 2, question_order: 3 }
        ]
    }
};

document.addEventListener('DOMContentLoaded', () => {
    document.querySelectorAll('.template-btn').forEach(btn => {
        btn.addEventListener('click', async () => {
            const tpl = QUIZ_TEMPLATES[btn.dataset.template];
            if (!tpl) return;
            const { data: { user } } = await dbClient.auth.getUser();
            if (!user) return;
            btn.disabled = true;
            const { data: quiz, error } = await dbClient
                .from('quizzes')
                .insert([{
                    title: tpl.title,
                    description: tpl.description,
                    category: tpl.category,
                    qualification: tpl.qualification,
                    duration_minutes: tpl.duration_minutes,
                    quiz_mode: tpl.quiz_mode,
                    negative_marks: 0,
                    quiz_code: generateQuizCode(),
                    allow_retake: true,
                    created_by: user.id,
                    is_published: false
                }])
                .select()
                .single();
            if (error || !quiz) {
                if (typeof showToast === 'function') showToast('Template failed: ' + (error?.message || 'Error'), 'error');
                btn.disabled = false;
                return;
            }
            const qs = tpl.questions.map(q => ({ ...q, quiz_id: quiz.id }));
            await dbClient.from('questions').insert(qs);
            if (typeof showToast === 'function') showToast(`Created "${tpl.title}" with ${qs.length} questions!`, 'success');
            setTimeout(() => { window.location.href = `questions.html?quizId=${encodeURIComponent(quiz.id)}`; }, 900);
        });
    });

    const genBtn = document.getElementById('generateFromTextBtn');
    if (genBtn) genBtn.addEventListener('click', generateQuizFromText);

    const seedBtn = document.getElementById('seedDemoBtn');
    if (seedBtn) seedBtn.addEventListener('click', seedDemoQuizzesToDb);
});

async function seedDemoQuizzesToDb() {
    const seedBtn = document.getElementById('seedDemoBtn');
    const { data: { user } } = await dbClient.auth.getUser();
    if (!user) return;
    if (seedBtn) { seedBtn.disabled = true; seedBtn.textContent = 'Seeding...'; }

    const demoData = [
        {
            quiz_code: 'WEB101',
            title: 'Web Development Fundamentals',
            description: 'HTML, CSS, and JSON basics with negative marking.',
            category: 'HTML & CSS',
            qualification: 'Both',
            duration_minutes: 10,
            quiz_mode: 'test',
            negative_marks: 0.25,
            allow_retake: false,
            is_published: true,
            questions: [
                { question_type: 'mcq', difficulty: 'Easy', question_text: 'What does HTML stand for?', option_a: 'Hyper Text Markup Language', option_b: 'High Tech Modern Language', option_c: 'Hyperlink Text Management Language', option_d: 'Home Tool Markup Language', correct_answer: 'A', explanation: 'HTML is the standard markup language for web pages.', marks: 2, question_order: 1 },
                { question_type: 'mcq', difficulty: 'Easy', question_text: 'Which CSS property controls text size?', option_a: 'text-style', option_b: 'font-size', option_c: 'text-size', option_d: 'font-weight', correct_answer: 'B', explanation: 'font-size sets the size of text.', marks: 2, question_order: 2 },
                { question_type: 'mcq', difficulty: 'Medium', question_text: 'Which method converts a JSON string into a JS object?', option_a: 'JSON.stringify()', option_b: 'JSON.object()', option_c: 'JSON.parse()', option_d: 'JSON.convert()', correct_answer: 'C', code_snippet: 'const obj = ____(\'{"score": 95}\');', explanation: 'JSON.parse() parses a JSON string into an object.', marks: 2, question_order: 3 }
            ]
        },
        {
            quiz_code: 'SCI202',
            title: 'General Science & Logic',
            description: 'Core science MCQ and True/False practice quiz.',
            category: 'Science',
            qualification: 'Both',
            duration_minutes: 6,
            quiz_mode: 'practice',
            negative_marks: 0,
            allow_retake: true,
            is_published: true,
            questions: [
                { question_type: 'mcq', difficulty: 'Easy', question_text: 'What is the chemical symbol for Water?', option_a: 'O2', option_b: 'CO2', option_c: 'H2O', option_d: 'NaCl', correct_answer: 'C', explanation: 'Water is made of 2 Hydrogen atoms and 1 Oxygen atom.', marks: 1, question_order: 1 },
                { question_type: 'true_false', difficulty: 'Easy', question_text: 'Light travels faster than sound.', option_a: 'True', option_b: 'False', option_c: '', option_d: '', correct_answer: 'A', explanation: 'Light travels at ~300,000 km/s in vacuum.', marks: 1, question_order: 2 },
                { question_type: 'mcq', difficulty: 'Medium', question_text: 'Which planet is known as the Red Planet?', option_a: 'Venus', option_b: 'Mars', option_c: 'Jupiter', option_d: 'Saturn', correct_answer: 'B', explanation: 'Iron oxide dust gives Mars its reddish color.', marks: 1, question_order: 3 }
            ]
        },
        {
            quiz_code: 'JS303',
            title: 'JavaScript Mixed-Format Challenge',
            description: 'MCQ, True/False, Multi-Select, Short Answer & Code Snippets.',
            category: 'JavaScript',
            qualification: 'Both',
            duration_minutes: 12,
            quiz_mode: 'practice',
            negative_marks: 0.5,
            allow_retake: true,
            is_published: true,
            questions: [
                { question_type: 'mcq', difficulty: 'Medium', question_text: 'What is the output of this code?', option_a: 'number', option_b: 'string', option_c: 'object', option_d: 'undefined', correct_answer: 'B', code_snippet: 'console.log(typeof ("5" + 3));', explanation: '"5" + 3 concatenates to string "53".', marks: 2, question_order: 1 },
                { question_type: 'true_false', difficulty: 'Easy', question_text: 'Variables declared with const cannot be reassigned.', option_a: 'True', option_b: 'False', option_c: '', option_d: '', correct_answer: 'A', explanation: 'const creates a read-only binding.', marks: 1, question_order: 2 },
                { question_type: 'multi_select', difficulty: 'Hard', question_text: 'Select ALL valid JavaScript primitive types.', option_a: 'String', option_b: 'Array', option_c: 'Boolean', option_d: 'Number', correct_answer: 'A,C,D', explanation: 'Array is an Object, not a primitive.', marks: 3, question_order: 3 },
                { question_type: 'short_answer', difficulty: 'Medium', question_text: 'Keyword for a block-scoped mutable variable in JS?', option_a: '', option_b: '', option_c: '', option_d: '', correct_answer: 'let', explanation: 'let declares a block-scoped mutable variable.', marks: 2, question_order: 4 }
            ]
        },
        {
            quiz_code: 'ALL707',
            title: 'All-7-Formats Showcase Quiz',
            description: 'Demo quiz featuring Choose It, True/False, Multi-Select, Fill Ups, Sentence Answer, Math Sum & Coding.',
            category: 'Mixed Formats',
            qualification: 'Both',
            duration_minutes: 15,
            quiz_mode: 'practice',
            negative_marks: 0,
            allow_retake: true,
            is_published: true,
            questions: [
                { question_type: 'mcq', difficulty: 'Easy', question_text: 'Choose the correct HTTP status code for Not Found.', option_a: '200', option_b: '301', option_c: '404', option_d: '500', correct_answer: 'C', explanation: '404 means the requested resource was not found.', marks: 1, question_order: 1 },
                { question_type: 'true_false', difficulty: 'Easy', question_text: 'HTML is a programming language.', option_a: 'True', option_b: 'False', option_c: '', option_d: '', correct_answer: 'B', explanation: 'HTML is a markup language, not a programming language.', marks: 1, question_order: 2 },
                { question_type: 'multi_select', difficulty: 'Medium', question_text: 'Select ALL primary colors of light (RGB).', option_a: 'Red', option_b: 'Green', option_c: 'Yellow', option_d: 'Blue', correct_answer: 'A,B,D', explanation: 'Additive primary colors of light are Red, Green, and Blue.', marks: 2, question_order: 3 },
                { question_type: 'fill_blank', difficulty: 'Easy', question_text: 'The capital city of India is ___.', option_a: '', option_b: '', option_c: '', option_d: '', correct_answer: 'New Delhi', explanation: 'New Delhi is the capital of India.', marks: 1, question_order: 4 },
                { question_type: 'short_answer', difficulty: 'Medium', question_text: 'Answer in one sentence: What is CSS used for?', option_a: '', option_b: '', option_c: '', option_d: '', correct_answer: 'style', explanation: 'CSS is used to style and layout web pages.', marks: 2, question_order: 5 },
                { question_type: 'math', difficulty: 'Easy', question_text: 'Math Sum: Solve 15 × 4 + 10 = ?', option_a: '', option_b: '', option_c: '', option_d: '', correct_answer: '70', explanation: '15 × 4 = 60, and 60 + 10 = 70.', marks: 2, question_order: 6 },
                { question_type: 'coding', difficulty: 'Medium', code_language: 'JavaScript', code_snippet: '// Print "Hello World" to the browser console', question_text: 'Write a JavaScript statement that prints Hello World to the console.', option_a: '', option_b: '', option_c: '', option_d: '', correct_answer: 'console.log', explanation: 'console.log("Hello World"); prints output to the console.', marks: 3, question_order: 7 }
            ]
        }
    ];

    try {
        const { data: existing } = await dbClient.from('quizzes').select('quiz_code');
        const existingCodes = new Set((existing || []).map(q => q.quiz_code));
        let addedCount = 0;

        for (const item of demoData) {
            if (existingCodes.has(item.quiz_code)) continue;
            const { questions, ...quizPayload } = item;
            const { data: created, error } = await dbClient
                .from('quizzes')
                .insert([{ ...quizPayload, created_by: user.id }])
                .select()
                .single();
            if (error || !created) throw error || new Error('Failed to create demo quiz');
            await dbClient.from('questions').insert(questions.map(q => ({ ...q, quiz_id: created.id })));
            addedCount++;
        }

        if (typeof showToast === 'function') {
            showToast(addedCount > 0 ? `Added ${addedCount} demo quizzes to database!` : 'All demo quizzes already exist.', addedCount > 0 ? 'success' : 'info');
        }
        loadQuizzesForAdmin();
    } catch (err) {
        if (typeof showToast === 'function') showToast('Seeding failed: ' + err.message, 'error');
    } finally {
        if (seedBtn) { seedBtn.disabled = false; seedBtn.textContent = 'Seed Demo Quizzes'; }
    }
}

function parseTextQuestions(rawText) {
    const blocks = rawText.split(/\n\s*\n/).map(b => b.trim()).filter(Boolean);
    const parsed = [];
    blocks.forEach((block, idx) => {
        const lines = block.split(/\r?\n/).map(l => l.trim()).filter(Boolean);
        let qText = '', a = '', b = '', c = '', d = '', ans = 'A', exp = '';
        for (const line of lines) {
            if (/^Q\d*[:.]/i.test(line)) qText = line.replace(/^Q\d*[:.]\s*/i, '');
            else if (/^A[\).:]/i.test(line)) a = line.replace(/^A[\).:]\s*/i, '');
            else if (/^B[\).:]/i.test(line)) b = line.replace(/^B[\).:]\s*/i, '');
            else if (/^C[\).:]/i.test(line)) c = line.replace(/^C[\).:]\s*/i, '');
            else if (/^D[\).:]/i.test(line)) d = line.replace(/^D[\).:]\s*/i, '');
            else if (/^Answer[:.]/i.test(line)) ans = line.replace(/^Answer[:.]\s*/i, '').trim().toUpperCase().slice(0, 1);
            else if (/^Explanation[:.]/i.test(line)) exp = line.replace(/^Explanation[:.]\s*/i, '').trim();
        }
        if (qText && a && b) {
            parsed.push({
                question_type: (!c && !d) ? 'true_false' : 'mcq',
                difficulty: 'Medium',
                question_text: qText,
                option_a: a,
                option_b: b,
                option_c: c,
                option_d: d,
                correct_answer: ['A', 'B', 'C', 'D'].includes(ans) ? ans : 'A',
                explanation: exp,
                marks: 1,
                question_order: idx + 1
            });
        }
    });
    return parsed;
}

async function generateQuizFromText() {
    const rawText = (document.getElementById('aiNotesInput')?.value || '').trim();
    const title = (document.getElementById('aiQuizTitle')?.value || '').trim() || 'Generated Quiz';
    if (!rawText) {
        if (typeof showToast === 'function') showToast('Please paste formatted questions first.', 'warning');
        return;
    }
    const questions = parseTextQuestions(rawText);
    if (questions.length === 0) {
        if (typeof showToast === 'function') showToast('Could not parse questions. Use Q: / A) / B) / C) / D) / Answer: format.', 'error');
        return;
    }
    const { data: { user } } = await dbClient.auth.getUser();
    if (!user) return;
    const { data: quiz, error } = await dbClient
        .from('quizzes')
        .insert([{
            title,
            description: 'Created with Smart Text-to-Quiz Generator',
            category: 'General',
            qualification: 'Both',
            duration_minutes: Math.max(5, questions.length * 2),
            quiz_mode: 'test',
            negative_marks: 0,
            quiz_code: generateQuizCode(),
            allow_retake: false,
            created_by: user.id,
            is_published: false
        }])
        .select()
        .single();
    if (error || !quiz) {
        if (typeof showToast === 'function') showToast('Failed to create quiz: ' + (error?.message || 'Error'), 'error');
        return;
    }
    await dbClient.from('questions').insert(questions.map(q => ({ ...q, quiz_id: quiz.id })));
    if (typeof showToast === 'function') showToast(`Generated "${title}" with ${questions.length} questions!`, 'success');
    setTimeout(() => { window.location.href = `questions.html?quizId=${encodeURIComponent(quiz.id)}`; }, 900);
}