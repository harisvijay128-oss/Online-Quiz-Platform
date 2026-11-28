// Load student dashboard
document.addEventListener('DOMContentLoaded', async function() {
    // Require student role
    const session = await requireStudent();
    if (!session) return;
    const { user } = session;

    // Display name
    const { data: profile } = await supabase
        .from('profiles')
        .select('name')
        .eq('id', user.id)
        .single();
    if (profile) {
        const welcomeEl = document.getElementById('welcomeName');
        const studentNameEl = document.getElementById('studentName');
        if (welcomeEl) welcomeEl.textContent = profile.name;
        if (studentNameEl) studentNameEl.textContent = profile.name;
    }

    // Load available quizzes if on dashboard
    if (document.getElementById('quizList')) {
        loadAvailableQuizzes();
    }

    // Load my results
    loadMyResults('myResultsList');

    // Tab switching
    document.querySelectorAll('.tab-btn').forEach(btn => {
        btn.addEventListener('click', function() {
            document.querySelectorAll('.tab-btn').forEach(b => b.classList.remove('active'));
            this.classList.add('active');
            const tab = this.dataset.tab;
            document.querySelectorAll('.tab-content').forEach(el => el.classList.remove('active'));
            document.getElementById(tab + 'Tab').classList.add('active');
        });
    });
});

async function loadAvailableQuizzes() {
    const container = document.getElementById('quizList');
    container.innerHTML = '<p>Loading quizzes...</p>';

    // Get current user's qualification
    const { data: profile } = await supabase
        .from('profiles')
        .select('qualification')
        .eq('id', (await supabase.auth.getUser()).data.user.id)
        .single();
    const qual = profile?.qualification || 'School';

    const { data: quizzes, error } = await supabase
        .from('quizzes')
        .select('*')
        .eq('is_published', true)
        .or(`qualification.eq.${qual},qualification.eq.Both`)
        .order('created_at', { ascending: false });

    if (error) {
        container.innerHTML = '<p>Error loading quizzes.</p>';
        console.error(error);
        return;
    }

    if (!quizzes || quizzes.length === 0) {
        container.innerHTML = '<p>No quizzes available for your qualification.</p>';
        return;
    }

    container.innerHTML = '';
    quizzes.forEach(quiz => {
        const card = document.createElement('div');
        card.className = 'quiz-card';
        card.innerHTML = `
            <h3>${quiz.title}</h3>
            <p>${quiz.description || ''}</p>
            <p><strong>Qualification:</strong> ${quiz.qualification}</p>
            <p><strong>Duration:</strong> ${quiz.duration_minutes} min</p>
            <div class="actions">
                <a href="quiz.html?id=${quiz.id}" class="btn btn-primary btn-sm">Start Quiz</a>
            </div>
        `;
        container.appendChild(card);
    });
}

async function loadMyResults(containerId) {
    const container = document.getElementById(containerId);
    if (!container) return;
    container.innerHTML = '<p>Loading your results...</p>';

    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return;

    const { data: attempts, error } = await supabase
        .from('quiz_attempts')
        .select(`
            *,
            quizzes (title)
        `)
        .eq('student_id', user.id)
        .eq('status', 'completed')
        .order('submitted_at', { ascending: false });

    if (error) {
        container.innerHTML = '<p>Error loading results.</p>';
        return;
    }

    if (!attempts || attempts.length === 0) {
        container.innerHTML = '<p>You have not completed any quizzes yet.</p>';
        return;
    }

    container.innerHTML = '';
    attempts.forEach(attempt => {
        const div = document.createElement('div');
        div.className = 'result-item';
        div.style.padding = '1rem';
        div.style.borderBottom = '1px solid #edf2f7';
        div.innerHTML = `
            <strong>${attempt.quizzes?.title || 'Quiz'}</strong><br />
            Score: ${attempt.score} / ${attempt.total_marks} (${attempt.percentage}%)<br />
            Submitted: ${new Date(attempt.submitted_at).toLocaleDateString()}
            <a href="result.html?attempt=${attempt.id}" class="btn btn-sm btn-secondary" style="margin-left:1rem;">View Details</a>
        `;
        container.appendChild(div);
    });
}