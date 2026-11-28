let currentQuizId = null;
let questionsList = [];

document.addEventListener('DOMContentLoaded', async function() {
    const session = await requireAdmin();
    if (!session) return;

    const urlParams = new URLSearchParams(window.location.search);
    let quizId = urlParams.get('quizId');
    if (!quizId) {
        // Let admin pick a quiz instead of failing with an alert
        const { data: quizzes } = await supabase
            .from('quizzes')
            .select('id, title')
            .order('created_at', { ascending: false });
        if (!quizzes || quizzes.length === 0) {
            document.getElementById('quizNameDisplay').textContent = '(No Quizzes)';
            document.getElementById('addQuestionBtn').style.display = 'none';
            document.getElementById('questionListContainer').innerHTML =
                '<p>No quizzes found. <a href="create-quiz.html">Create a quiz first</a>.</p>';
            return;
        }
        quizId = quizzes[0].id;
    }
    currentQuizId = quizId;

    // Load quiz name
    const { data: quiz, error: qErr } = await supabase
        .from('quizzes')
        .select('title')
        .eq('id', quizId)
        .single();
    if (!qErr && quiz) {
        document.getElementById('quizNameDisplay').textContent = quiz.title;
    }

    // Load questions
    loadQuestions(quizId);

    // Modal handlers
    const modal = document.getElementById('questionModal');
    document.getElementById('addQuestionBtn').addEventListener('click', function() {
        document.getElementById('modalTitle').textContent = 'Add Question';
        document.getElementById('questionForm').reset();
        document.getElementById('questionId').value = '';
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
});

async function loadQuestions(quizId) {
    const container = document.getElementById('questionListContainer');
    container.innerHTML = '<p>Loading questions...</p>';

    const { data, error } = await supabase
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

    let html = '<div class="table-responsive"><table><thead><tr><th>Order</th><th>Question</th><th>Options</th><th>Correct</th><th>Marks</th><th>Actions</th></tr></thead><tbody>';
    questionsList.forEach((q, idx) => {
        const options = `A: ${q.option_a}, B: ${q.option_b}, C: ${q.option_c}, D: ${q.option_d}`;
        html += `<tr>
            <td>${q.question_order ?? idx+1}</td>
            <td>${q.question_text}</td>
            <td>${options}</td>
            <td>${q.correct_answer}</td>
            <td>${q.marks}</td>
            <td>
                <button class="btn btn-sm btn-secondary edit-question" data-id="${q.id}">Edit</button>
                <button class="btn btn-sm btn-danger delete-question" data-id="${q.id}">Delete</button>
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
            const { error } = await supabase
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
    document.getElementById('questionText').value = question.question_text;
    document.getElementById('optionA').value = question.option_a;
    document.getElementById('optionB').value = question.option_b;
    document.getElementById('optionC').value = question.option_c;
    document.getElementById('optionD').value = question.option_d;
    document.getElementById('correctAnswer').value = question.correct_answer;
    document.getElementById('marks').value = question.marks;
    document.getElementById('questionOrder').value = question.question_order || '';
    document.getElementById('questionModal').style.display = 'flex';
}

async function saveQuestion(e) {
    e.preventDefault();
    const id = document.getElementById('questionId').value;
    const question_text = document.getElementById('questionText').value.trim();
    const option_a = document.getElementById('optionA').value.trim();
    const option_b = document.getElementById('optionB').value.trim();
    const option_c = document.getElementById('optionC').value.trim();
    const option_d = document.getElementById('optionD').value.trim();
    const correct_answer = document.getElementById('correctAnswer').value;
    const marks = parseInt(document.getElementById('marks').value);
    const question_order = parseInt(document.getElementById('questionOrder').value) || null;

    if (!question_text || !option_a || !option_b || !option_c || !option_d || !marks) {
        alert('All fields except order are required.');
        return;
    }

    const data = {
        quiz_id: currentQuizId,
        question_text,
        option_a,
        option_b,
        option_c,
        option_d,
        correct_answer,
        marks,
        question_order
    };

    let result;
    if (id) {
        // Update
        result = await supabase
            .from('questions')
            .update(data)
            .eq('id', id);
    } else {
        // Insert
        result = await supabase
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