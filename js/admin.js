// Admin common: load stats, recent data, etc.

document.addEventListener('DOMContentLoaded', async function() {
    // Require admin
    const session = await requireAdmin();
    if (!session) return;

    const { user } = session;
    const adminEmailEl = document.getElementById('adminUserEmail');
    if (adminEmailEl) {
        adminEmailEl.textContent = user.email;
    }

    // If on dashboard, load stats and recent
    if (window.location.pathname.includes('dashboard.html')) {
        loadDashboardStats();
        loadRecentQuizzes();
        loadRecentAttempts();
    }

    // If on students page
    if (window.location.pathname.includes('students.html')) {
        loadAllStudents();
    }

    // If on results page
    if (window.location.pathname.includes('results.html')) {
        loadAllAttempts();
        populateQuizFilter();
        document.getElementById('applyFiltersBtn').addEventListener('click', applyFilters);
    }

    // If on quizzes page, load quizzes
    if (window.location.pathname.includes('quizzes.html')) {
        loadQuizzesForAdmin();
    }

    // If on create-quiz page
    if (window.location.pathname.includes('create-quiz.html')) {
        document.getElementById('createQuizForm').addEventListener('submit', createQuizHandler);
    }

    // If on questions page, we load via question-management.js
});

async function loadDashboardStats() {
    // Students count
    const { count: students, error: sErr } = await supabase
        .from('profiles')
        .select('*', { count: 'exact', head: true })
        .eq('role', 'student');
    if (!sErr) document.getElementById('statStudents').textContent = students;

    // Quizzes count
    const { count: quizzes, error: qErr } = await supabase
        .from('quizzes')
        .select('*', { count: 'exact', head: true });
    if (!qErr) document.getElementById('statQuizzes').textContent = quizzes;

    // Published count
    const { count: published, error: pErr } = await supabase
        .from('quizzes')
        .select('*', { count: 'exact', head: true })
        .eq('is_published', true);
    if (!pErr) document.getElementById('statPublished').textContent = published;

    // Questions count
    const { count: questions, error: qsErr } = await supabase
        .from('questions')
        .select('*', { count: 'exact', head: true });
    if (!qsErr) document.getElementById('statQuestions').textContent = questions;

    // Attempts count
    const { count: attempts, error: aErr } = await supabase
        .from('quiz_attempts')
        .select('*', { count: 'exact', head: true });
    if (!aErr) document.getElementById('statAttempts').textContent = attempts;

    // Average score
    const { data: avgData, error: avgErr } = await supabase
        .from('quiz_attempts')
        .select('percentage')
        .eq('status', 'completed');
    if (!avgErr && avgData && avgData.length > 0) {
        const sum = avgData.reduce((acc, cur) => acc + cur.percentage, 0);
        const avg = (sum / avgData.length).toFixed(1);
        document.getElementById('statAvgScore').textContent = avg + '%';
    } else {
        document.getElementById('statAvgScore').textContent = '-';
    }
}

async function loadRecentQuizzes() {
    const container = document.getElementById('recentQuizzes');
    if (!container) return;
    const { data, error } = await supabase
        .from('quizzes')
        .select('*')
        .order('created_at', { ascending: false })
        .limit(5);
    if (error) {
        container.innerHTML = '<p>Error loading recent quizzes.</p>';
        return;
    }
    if (!data || data.length === 0) {
        container.innerHTML = '<p>No quizzes created yet.</p>';
        return;
    }
    let html = '<table><thead><tr><th>Title</th><th>Status</th><th>Created</th></tr></thead><tbody>';
    data.forEach(q => {
        html += `<tr><td>${q.title}</td><td>${q.is_published ? 'Published' : 'Draft'}</td><td>${new Date(q.created_at).toLocaleDateString()}</td></tr>`;
    });
    html += '</tbody></table>';
    container.innerHTML = html;
}

async function loadRecentAttempts() {
    const container = document.getElementById('recentAttempts');
    if (!container) return;
    const { data, error } = await supabase
        .from('quiz_attempts')
        .select(`
            *,
            profiles (name),
            quizzes (title)
        `)
        .eq('status', 'completed')
        .order('submitted_at', { ascending: false })
        .limit(5);
    if (error) {
        container.innerHTML = '<p>Error loading recent attempts.</p>';
        return;
    }
    if (!data || data.length === 0) {
        container.innerHTML = '<p>No attempts yet.</p>';
        return;
    }
    let html = '<table><thead><tr><th>Student</th><th>Quiz</th><th>Score</th><th>%</th></tr></thead><tbody>';
    data.forEach(a => {
        html += `<tr><td>${a.profiles?.name || 'Unknown'}</td><td>${a.quizzes?.title || 'Quiz'}</td><td>${a.score}/${a.total_marks}</td><td>${a.percentage}%</td></tr>`;
    });
    html += '</tbody></table>';
    container.innerHTML = html;
}

async function loadAllStudents() {
    const container = document.getElementById('studentListContainer');
    if (!container) return;
    container.innerHTML = '<p>Loading students...</p>';
    const { data, error } = await supabase
        .from('profiles')
        .select('*')
        .eq('role', 'student')
        .order('created_at', { ascending: false });
    if (error) {
        container.innerHTML = '<p>Error loading students.</p>';
        return;
    }
    if (!data || data.length === 0) {
        container.innerHTML = '<p>No students registered.</p>';
        return;
    }
    let html = '<div class="table-responsive"><table><thead><tr><th>Name</th><th>Email</th><th>Qualification</th><th>Age</th><th>Registered</th></tr></thead><tbody>';
    data.forEach(s => {
        html += `<tr><td>${s.name}</td><td>${s.email}</td><td>${s.qualification}</td><td>${s.age}</td><td>${new Date(s.created_at).toLocaleDateString()}</td></tr>`;
    });
    html += '</tbody></table></div>';
    container.innerHTML = html;
}

async function loadAllAttempts(filters = {}) {
    const container = document.getElementById('attemptsListContainer');
    if (!container) return;
    container.innerHTML = '<p>Loading attempts...</p>';

    let query = supabase
        .from('quiz_attempts')
        .select(`
            *,
            profiles (name, email),
            quizzes (title)
        `)
        .eq('status', 'completed')
        .order('submitted_at', { ascending: false });

    if (filters.quizId) {
        query = query.eq('quiz_id', filters.quizId);
    }
    // Student name filter: we'll do client-side for simplicity, or use ilike on profiles.name if we join
    // But we'll filter by name in JavaScript after fetch

    const { data, error } = await query;
    if (error) {
        container.innerHTML = '<p>Error loading attempts.</p>';
        return;
    }
    if (!data || data.length === 0) {
        container.innerHTML = '<p>No attempts found.</p>';
        return;
    }

    // Apply student name filter (client-side)
    let filtered = data;
    if (filters.studentName) {
        const lower = filters.studentName.toLowerCase();
        filtered = data.filter(a => a.profiles?.name?.toLowerCase().includes(lower) || a.profiles?.email?.toLowerCase().includes(lower));
    }

    if (filtered.length === 0) {
        container.innerHTML = '<p>No attempts match filters.</p>';
        return;
    }

    let html = '<div class="table-responsive"><table><thead><tr><th>Student</th><th>Email</th><th>Quiz</th><th>Score</th><th>%</th><th>Date</th><th>Actions</th></tr></thead><tbody>';
    filtered.forEach(a => {
        html += `<tr>
            <td>${a.profiles?.name || 'Unknown'}</td>
            <td>${a.profiles?.email || ''}</td>
            <td>${a.quizzes?.title || 'Quiz'}</td>
            <td>${a.score}/${a.total_marks}</td>
            <td>${a.percentage}%</td>
            <td>${new Date(a.submitted_at).toLocaleDateString()}</td>
            <td><button class="btn btn-sm btn-secondary view-detail" data-attempt="${a.id}">View Details</button></td>
        </tr>`;
    });
    html += '</tbody></table></div>';
    container.innerHTML = html;

    // Attach view detail listeners
    container.querySelectorAll('.view-detail').forEach(btn => {
        btn.addEventListener('click', function() {
            const attemptId = this.dataset.attempt;
            showAttemptDetail(attemptId);
        });
    });
}

async function showAttemptDetail(attemptId) {
    const modal = document.getElementById('attemptDetailModal');
    const content = document.getElementById('attemptDetailContent');
    if (!modal || !content) return;

    // Fetch attempt with answers
    const { data: attempt, error: aErr } = await supabase
        .from('quiz_attempts')
        .select(`
            *,
            profiles (name, email),
            quizzes (title)
        `)
        .eq('id', attemptId)
        .single();

    if (aErr || !attempt) {
        content.innerHTML = '<p>Error loading details.</p>';
        return;
    }

    // Fetch answers
    const { data: answers, error: ansErr } = await supabase
        .from('attempt_answers')
        .select(`
            *,
            questions (question_text, correct_answer, option_a, option_b, option_c, option_d)
        `)
        .eq('attempt_id', attemptId);

    let html = `<p><strong>Student:</strong> ${attempt.profiles?.name} (${attempt.profiles?.email})</p>`;
    html += `<p><strong>Quiz:</strong> ${attempt.quizzes?.title}</p>`;
    html += `<p><strong>Score:</strong> ${attempt.score} / ${attempt.total_marks} (${attempt.percentage}%)</p>`;
    html += `<p><strong>Submitted:</strong> ${new Date(attempt.submitted_at).toLocaleString()}</p>`;
    if (answers && answers.length > 0) {
        html += '<h4>Answers</h4><ul>';
        answers.forEach((a, idx) => {
            const q = a.questions;
            html += `<li><strong>Q${idx+1}:</strong> ${q.question_text}<br />`;
            html += `Selected: ${a.selected_answer || 'None'} | Correct: ${q.correct_answer} | ${a.is_correct ? '✅' : '❌'}</li>`;
        });
        html += '</ul>';
    } else {
        html += '<p>No answer details.</p>';
    }
    content.innerHTML = html;
    modal.style.display = 'flex';
    // close handlers
    const closeBtn = modal.querySelector('.close-modal');
    if (closeBtn) {
        closeBtn.onclick = function() {
            modal.style.display = 'none';
        };
    }
    modal.onclick = function(e) {
        if (e.target === modal) modal.style.display = 'none';
    };
}

async function populateQuizFilter() {
    const select = document.getElementById('filterQuiz');
    if (!select) return;
    const { data, error } = await supabase
        .from('quizzes')
        .select('id, title')
        .order('title');
    if (error) return;
    data.forEach(q => {
        const option = document.createElement('option');
        option.value = q.id;
        option.textContent = q.title;
        select.appendChild(option);
    });
}

function applyFilters() {
    const quizId = document.getElementById('filterQuiz').value;
    const studentName = document.getElementById('filterStudent').value.trim();
    loadAllAttempts({ quizId, studentName });
}