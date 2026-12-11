let currentQuizId = null;
let questionsList = [];

document.addEventListener('DOMContentLoaded', async function() {
    const session = await requireAdmin();
    if (!session) return;

    const urlParams = new URLSearchParams(window.location.search);
    let quizId = urlParams.get('quizId');

    const { data: quizzes, error: quizzesErr } = await dbClient
        .from('quizzes')
        .select('id, title')
        .order('created_at', { ascending: false });

    const selector = document.getElementById('quizSelector');
    if (quizzesErr || !quizzes || quizzes.length === 0) {
        document.getElementById('quizNameDisplay').textContent = '(No Quizzes)';
        document.getElementById('addQuestionBtn').style.display = 'none';
        if (selector) selector.style.display = 'none';
        document.getElementById('questionListContainer').innerHTML =
            '<p>No quizzes found. <a href="create-quiz.html">Create a quiz first</a>.</p>';
        return;
    }

    if (!quizId || !quizzes.some(q => q.id === quizId)) {
        quizId = quizzes[0].id;
    }
    currentQuizId = quizId;

    if (selector) {
        selector.innerHTML = '';
        quizzes.forEach(q => {
            const opt = document.createElement('option');
            opt.value = q.id;
            opt.textContent = q.title;
            if (q.id === quizId) opt.selected = true;
            selector.appendChild(opt);
        });
        selector.addEventListener('change', function() {
            currentQuizId = this.value;
            const selectedQuiz = quizzes.find(q => q.id === currentQuizId);
            if (selectedQuiz) {
                document.getElementById('quizNameDisplay').textContent = selectedQuiz.title;
            }
            const nextUrl = new URL(window.location.href);
            nextUrl.searchParams.set('quizId', currentQuizId);
            window.history.replaceState({}, '', nextUrl);
            loadQuestions(currentQuizId);
        });
    }

    const activeQuiz = quizzes.find(q => q.id === quizId);
    if (activeQuiz) {
        document.getElementById('quizNameDisplay').textContent = activeQuiz.title;
    }

    // Load questions
    loadQuestions(quizId);

    // Modal handlers
    const modal = document.getElementById('questionModal');
    document.getElementById('addQuestionBtn').addEventListener('click', function() {
        document.getElementById('modalTitle').textContent = 'Add Question';
        document.getElementById('questionForm').reset();
        document.getElementById('questionId').value = '';
        applyQuestionTypeUI();
        modal.style.display = 'flex';
    });
    document.querySelectorAll('.close-modal').forEach(el => {
        el.addEventListener('click', function() {
            modal.style.display = 'none';
        });
    });
    window.addEventListener('click', function(e) {
        if (e.target === modal) modal.style.display = 'none';
    });

    document.getElementById('questionForm').addEventListener('submit', saveQuestion);

    // Dynamic form fields per question type
    const typeSelect = document.getElementById('questionType');
    if (typeSelect) {
        typeSelect.addEventListener('change', applyQuestionTypeUI);
        applyQuestionTypeUI();
    }

    // Bulk import (CSV / JSON)
    const importBtn = document.getElementById('importQuestionsBtn');
    const importInput = document.getElementById('importQuestionsInput');
    if (importBtn && importInput) {
        importBtn.addEventListener('click', () => importInput.click());
        importInput.addEventListener('change', handleBulkImport);
    }
});

function parseCsvLine(line) {
    const result = [];
    let current = '';
    let inQuotes = false;
    for (let i = 0; i < line.length; i++) {
        const ch = line[i];
        if (inQuotes) {
            if (ch === '"' && line[i + 1] === '"') {
                current += '"';
                i++;
            } else if (ch === '"') {
                inQuotes = false;
            } else {
                current += ch;
            }
        } else {
            if (ch === '"') inQuotes = true;
            else if (ch === ',') {
                result.push(current.trim());
                current = '';
            } else {
                current += ch;
            }
        }
    }
    result.push(current.trim());
    return result;
}

async function handleBulkImport(e) {
    const file = e.target.files?.[0];
    if (!file || !currentQuizId) return;
    e.target.value = '';

    try {
        const text = await file.text();
        let rawItems = [];

        if (file.name.toLowerCase().endsWith('.json')) {
            const parsed = JSON.parse(text);
            if (!Array.isArray(parsed)) throw new Error('JSON file must be an array of question objects.');
            rawItems = parsed;
        } else {
            const lines = text.split(/\r?\n/).filter(l => l.trim());
            if (lines.length < 2) throw new Error('CSV must have a header row and at least one question row.');
            const headers = parseCsvLine(lines[0]).map(h => h.toLowerCase().trim());
            for (let i = 1; i < lines.length; i++) {
                const cols = parseCsvLine(lines[i]);
                const obj = {};
                headers.forEach((h, idx) => { obj[h] = cols[idx] ?? ''; });
                rawItems.push(obj);
            }
        }

        const toInsert = [];
        for (const item of rawItems) {
            const question_type = String(item.question_type || 'mcq').trim().toLowerCase();
            const difficulty = String(item.difficulty || 'Medium').trim();
            const question_text = String(item.question_text || item.question || '').trim();
            const option_a = question_type === 'true_false' ? 'True' : String(item.option_a || item.a || '').trim();
            const option_b = question_type === 'true_false' ? 'False' : String(item.option_b || item.b || '').trim();
            const option_c = question_type === 'true_false' ? '' : String(item.option_c || item.c || '').trim();
            const option_d = question_type === 'true_false' ? '' : String(item.option_d || item.d || '').trim();
            const correct_answer = question_type === 'short_answer'
                ? String(item.correct_answer || item.correct || '').trim()
                : String(item.correct_answer || item.correct || 'A').trim().toUpperCase();
            const code_snippet = String(item.code_snippet || '').trim();
            const image_url = String(item.image_url || '').trim();
            const explanation = String(item.explanation || '').trim();
            const marks = Math.max(1, parseInt(item.marks) || 1);
            const question_order = item.question_order !== '' && item.question_order != null ? parseInt(item.question_order) || null : null;

            if (!question_text || !correct_answer) continue;

            toInsert.push({
                quiz_id: currentQuizId,
                question_type,
                difficulty,
                question_text,
                option_a,
                option_b,
                option_c,
                option_d,
                correct_answer,
                code_snippet,
                image_url,
                explanation,
                marks,
                question_order
            });
        }

        if (toInsert.length === 0) {
            throw new Error('No valid questions found. Expected columns: question_text, option_a, option_b, option_c, option_d, correct_answer, marks');
        }

        const { error } = await dbClient.from('questions').insert(toInsert);
        if (error) throw error;

        alert(`Successfully imported ${toInsert.length} questions!`);
        loadQuestions(currentQuizId);
    } catch (err) {
        alert('Import failed: ' + err.message);
    }
}

async function loadQuestions(quizId) {
    const container = document.getElementById('questionListContainer');
    container.innerHTML = '<p>Loading questions...</p>';

    const { data, error } = await dbClient
        .from('questions')
        .select('*')
        .eq('quiz_id', quizId)
        .order('question_order', { ascending: true, nullsFirst: false });

    if (error) {
        container.innerHTML = '<p>Error loading questions.</p>';
        return;
    }

    questionsList = data || [];
    if (questionsList.length === 0) {
        container.innerHTML = '<p>No questions yet. Click "Add Question" to start.</p>';
        return;
    }

    let html = '<div class="table-responsive"><table><thead><tr><th>Order</th><th>Type</th><th>Difficulty</th><th>Question</th><th>Options</th><th>Correct</th><th>Marks</th><th>Actions</th></tr></thead><tbody>';
    questionsList.forEach((q, idx) => {
        const qType = q.question_type || 'mcq';
        const options = qType === 'short_answer'
            ? '<em>Text input</em>'
            : qType === 'true_false'
                ? 'A: True, B: False'
                : `A: ${escapeHtml(q.option_a)}, B: ${escapeHtml(q.option_b)}, C: ${escapeHtml(q.option_c)}, D: ${escapeHtml(q.option_d)}`;
        html += `<tr>
            <td>${q.question_order ?? idx+1}</td>
            <td>${escapeHtml(qType)}</td>
            <td>${escapeHtml(q.difficulty || 'Medium')}</td>
            <td>${escapeHtml(q.question_text)}</td>
            <td>${options}</td>
            <td>${escapeHtml(q.correct_answer)}</td>
            <td>${q.marks}</td>
            <td>
                <button class="btn btn-sm btn-secondary edit-question" data-id="${escapeHtml(q.id)}">Edit</button>
                <button class="btn btn-sm btn-danger delete-question" data-id="${escapeHtml(q.id)}">Delete</button>
            </td>
        </tr>`;
    });
    html += '</tbody></table></div>';
    container.innerHTML = html;

    // Attach edit/delete
    container.querySelectorAll('.edit-question').forEach(btn => {
        btn.addEventListener('click', function() {
            const qId = this.dataset.id;
            const q = questionsList.find(q => q.id === qId);
            if (q) openEditModal(q);
        });
    });
    container.querySelectorAll('.delete-question').forEach(btn => {
        btn.addEventListener('click', async function() {
            const qId = this.dataset.id;
            if (!confirm('Delete this question?')) return;
            const { error } = await dbClient
                .from('questions')
                .delete()
                .eq('id', qId);
            if (error) {
                alert('Delete failed: ' + error.message);
            } else {
                loadQuestions(currentQuizId);
            }
        });
    });
}

function openEditModal(question) {
    document.getElementById('modalTitle').textContent = 'Edit Question';
    document.getElementById('questionId').value = question.id;
    if (document.getElementById('questionType')) document.getElementById('questionType').value = question.question_type || 'mcq';
    if (document.getElementById('questionDifficulty')) document.getElementById('questionDifficulty').value = question.difficulty || 'Medium';
    document.getElementById('questionText').value = question.question_text;
    document.getElementById('optionA').value = question.option_a || '';
    document.getElementById('optionB').value = question.option_b || '';
    document.getElementById('optionC').value = question.option_c || '';
    document.getElementById('optionD').value = question.option_d || '';
    const qType = question.question_type || 'mcq';
    if (qType === 'multi_select' || qType === 'short_answer') {
        if (document.getElementById('correctAnswerText')) document.getElementById('correctAnswerText').value = question.correct_answer || '';
    } else {
        document.getElementById('correctAnswer').value = question.correct_answer || 'A';
        if (document.getElementById('correctAnswerText')) document.getElementById('correctAnswerText').value = '';
    }
    if (document.getElementById('codeSnippet')) document.getElementById('codeSnippet').value = question.code_snippet || '';
    if (document.getElementById('codeLanguage')) document.getElementById('codeLanguage').value = question.code_language || 'JavaScript';
    if (document.getElementById('imageUrl')) document.getElementById('imageUrl').value = question.image_url || '';
    if (document.getElementById('explanation')) document.getElementById('explanation').value = question.explanation || '';
    document.getElementById('marks').value = question.marks;
    document.getElementById('questionOrder').value = question.question_order || '';
    applyQuestionTypeUI();
    document.getElementById('questionModal').style.display = 'flex';
}

function applyQuestionTypeUI() {
    const qType = document.getElementById('questionType')?.value || 'mcq';
    const optionsBlock = document.getElementById('optionsBlock');
    const singleBlock = document.getElementById('singleAnswerBlock');
    const textBlock = document.getElementById('textAnswerBlock');
    const textLabel = document.getElementById('textAnswerLabel');
    const textInput = document.getElementById('correctAnswerText');
    const qTextLabel = document.getElementById('questionTextLabel');
    const qTextInput = document.getElementById('questionText');
    const correctSel = document.getElementById('correctAnswer');

    if (!optionsBlock || !singleBlock || !textBlock) return;

    const showOptions = qType === 'mcq' || qType === 'multi_select';
    optionsBlock.classList.toggle('hidden', !showOptions);
    singleBlock.classList.toggle('hidden', !(qType === 'mcq' || qType === 'true_false'));
    textBlock.classList.toggle('hidden', qType === 'mcq' || qType === 'true_false');

    if (correctSel) {
        if (qType === 'true_false') {
            correctSel.innerHTML = '<option value="A">True</option><option value="B">False</option>';
        } else {
            correctSel.innerHTML = '<option value="A">A</option><option value="B">B</option><option value="C">C</option><option value="D">D</option>';
        }
    }

    if (qType === 'fill_blank') {
        qTextLabel.textContent = 'Question Text (use ___ for the blank) *';
        qTextInput.placeholder = 'e.g. The capital of India is ___.';
        textLabel.textContent = 'Correct Word / Phrase for the Blank *';
        textInput.placeholder = 'e.g. New Delhi';
    } else if (qType === 'short_answer') {
        qTextLabel.textContent = 'Question Text *';
        qTextInput.placeholder = 'e.g. Explain what HTML is used for in one sentence.';
        textLabel.textContent = 'Expected Key Answer / Keyword *';
        textInput.placeholder = 'e.g. markup language';
    } else if (qType === 'math') {
        qTextLabel.textContent = 'Math Problem *';
        qTextInput.placeholder = 'e.g. Solve: 12 × 8 + 4 = ?';
        textLabel.textContent = 'Exact Numeric Answer *';
        textInput.placeholder = 'e.g. 100';
    } else if (qType === 'coding') {
        qTextLabel.textContent = 'Coding Problem Prompt *';
        qTextInput.placeholder = 'e.g. Write a line that prints Hello World.';
        textLabel.textContent = 'Expected Output or Required Code Snippet *';
        textInput.placeholder = 'e.g. console.log("Hello World")';
    } else if (qType === 'multi_select') {
        qTextLabel.textContent = 'Question Text *';
        qTextInput.placeholder = 'e.g. Select ALL valid loop keywords.';
        textLabel.textContent = 'Correct Option Letters (comma-separated, e.g. A,C,D) *';
        textInput.placeholder = 'e.g. A,C,D';
    } else {
        qTextLabel.textContent = 'Question Text *';
        qTextInput.placeholder = 'Enter your question...';
    }
}

async function saveQuestion(e) {
    e.preventDefault();
    const id = document.getElementById('questionId').value;
    const question_type = document.getElementById('questionType')?.value || 'mcq';
    const difficulty = document.getElementById('questionDifficulty')?.value || 'Medium';
    const question_text = document.getElementById('questionText').value.trim();
    let option_a = document.getElementById('optionA').value.trim();
    let option_b = document.getElementById('optionB').value.trim();
    let option_c = document.getElementById('optionC').value.trim();
    let option_d = document.getElementById('optionD').value.trim();
    const customCorrect = (document.getElementById('correctAnswerText')?.value || '').trim();
    const needsTextAnswer = ['multi_select', 'fill_blank', 'short_answer', 'math', 'coding'].includes(question_type);
    const correct_answer = needsTextAnswer ? customCorrect : document.getElementById('correctAnswer').value;
    const code_snippet = (document.getElementById('codeSnippet')?.value || '').trim();
    const code_language = (document.getElementById('codeLanguage')?.value || 'JavaScript').trim();
    const image_url = (document.getElementById('imageUrl')?.value || '').trim();
    const explanation = (document.getElementById('explanation')?.value || '').trim();
    const marks = parseInt(document.getElementById('marks').value);
    const question_order = parseInt(document.getElementById('questionOrder').value) || null;

    if (question_type === 'true_false') {
        option_a = 'True';
        option_b = 'False';
        option_c = '';
        option_d = '';
    }

    if (!question_text || !correct_answer || isNaN(marks) || marks < 1) {
        if (typeof showToast === 'function') showToast('Question text, answer, and valid marks are required.', 'error');
        return;
    }

    const data = {
        quiz_id: currentQuizId,
        question_type,
        difficulty,
        question_text,
        option_a,
        option_b,
        option_c,
        option_d,
        correct_answer,
        code_snippet,
        code_language,
        image_url,
        explanation,
        marks,
        question_order
    };

    let result;
    if (id) {
        // Update
        result = await dbClient
            .from('questions')
            .update(data)
            .eq('id', id);
    } else {
        // Insert
        result = await dbClient
            .from('questions')
            .insert([data]);
    }

    if (result.error) {
        alert('Error saving question: ' + result.error.message);
    } else {
        document.getElementById('questionModal').style.display = 'none';
        loadQuestions(currentQuizId);
    }
}