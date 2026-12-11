// Load student dashboard
document.addEventListener('DOMContentLoaded', async function() {
    // Require student role
    const session = await requireStudent();
    if (!session) return;
    const { user } = session;

    // Display name
    const { data: profile } = await dbClient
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
        loadAvailableQuizzes(user.id);
        const searchEl = document.getElementById('searchQuizInput');
        if (searchEl) {
            searchEl.addEventListener('input', () => renderAvailableQuizzes(searchEl.value));
        }
        const catEl = document.getElementById('filterCategory');
        if (catEl) {
            catEl.addEventListener('change', () => renderAvailableQuizzes(document.getElementById('searchQuizInput')?.value || ''));
        }
        const joinBtn = document.getElementById('joinCodeBtn');
        if (joinBtn) joinBtn.addEventListener('click', joinQuizByCode);
    }

    // Edit Profile modal
    const editProfileBtn = document.getElementById('editProfileBtn');
    if (editProfileBtn) {
        editProfileBtn.addEventListener('click', () => openEditProfileModal(user.id));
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
            const targetTab = document.getElementById(tab + 'Tab');
            if (targetTab) targetTab.classList.add('active');
        });
    });
});

let availableQuizzesCache = [];
let completedQuizzesMap = {};

async function loadAvailableQuizzes(userId) {
    const container = document.getElementById('quizList');
    container.innerHTML = '<p>Loading quizzes...</p>';

    let currentUserId = userId;
    if (!currentUserId) {
        const { data: { user } } = await dbClient.auth.getUser();
        if (!user) return;
        currentUserId = user.id;
    }

    // Get current user's qualification
    const { data: profile } = await dbClient
        .from('profiles')
        .select('qualification')
        .eq('id', currentUserId)
        .single();
    const qual = profile?.qualification || 'School';

    const { data: quizzes, error } = await dbClient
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

    const { data: myAttempts } = await dbClient
        .from('quiz_attempts')
        .select('id, quiz_id, score, total_marks, percentage')
        .eq('student_id', currentUserId)
        .eq('status', 'completed');

    completedQuizzesMap = {};
    (myAttempts || []).forEach(a => {
        if (!completedQuizzesMap[a.quiz_id]) completedQuizzesMap[a.quiz_id] = a;
    });
    updateStudentStats(myAttempts || []);

    availableQuizzesCache = quizzes || [];
    const catSelect = document.getElementById('filterCategory');
    if (catSelect) {
        const categories = [...new Set(availableQuizzesCache.map(q => q.category || 'General'))].sort();
        catSelect.innerHTML = '<option value="">All Topics</option>';
        categories.forEach(c => {
            const opt = document.createElement('option');
            opt.value = c;
            opt.textContent = c;
            catSelect.appendChild(opt);
        });
    }
    renderAvailableQuizzes('');
}

async function joinQuizByCode() {
    const input = document.getElementById('quizCodeInput');
    const code = (input?.value || '').trim().toUpperCase();
    if (!code) {
        showToast('Please enter a 6-digit quiz code.', 'warning');
        return;
    }
    const { data: quizzes, error } = await dbClient
        .from('quizzes')
        .select('id, title, is_published')
        .eq('quiz_code', code)
        .limit(1);
    if (error || !quizzes || quizzes.length === 0) {
        showToast('Invalid quiz code. Please check and try again.', 'error');
        return;
    }
    if (!quizzes[0].is_published) {
        showToast('This quiz is not published yet.', 'warning');
        return;
    }
    window.location.href = `quiz.html?id=${encodeURIComponent(quizzes[0].id)}`;
}

async function openEditProfileModal(userId) {
    const modal = document.getElementById('editProfileModal');
    if (!modal) return;
    const { data: prof } = await dbClient
        .from('profiles')
        .select('name, age, qualification')
        .eq('id', userId)
        .single();
    if (prof) {
        document.getElementById('profileName').value = prof.name || '';
        document.getElementById('profileAge').value = prof.age || 18;
        document.getElementById('profileQualification').value = prof.qualification || 'School';
    }
    modal.style.display = 'flex';
    modal.querySelectorAll('.close-modal').forEach(el => {
        el.onclick = () => { modal.style.display = 'none'; };
    });
    modal.onclick = e => { if (e.target === modal) modal.style.display = 'none'; };

    const form = document.getElementById('editProfileForm');
    form.onsubmit = async function(e) {
        e.preventDefault();
        const name = document.getElementById('profileName').value.trim();
        const age = parseInt(document.getElementById('profileAge').value);
        const qualification = document.getElementById('profileQualification').value;
        if (!name || isNaN(age) || age < 5 || age > 120) {
            showToast('Please enter a valid name and age.', 'error');
            return;
        }
        const { error } = await dbClient
            .from('profiles')
            .update({ name, age, qualification })
            .eq('id', userId);
        if (error) {
            showToast('Profile update failed: ' + error.message, 'error');
        } else {
            showToast('Profile updated!', 'success');
            if (document.getElementById('welcomeName')) document.getElementById('welcomeName').textContent = name;
            if (document.getElementById('studentName')) document.getElementById('studentName').textContent = name;
            modal.style.display = 'none';
            loadAvailableQuizzes(userId);
        }
    };
}

function updateStudentStats(attempts) {
    const takenEl = document.getElementById('statTaken');
    if (!takenEl) return;
    const badgesEl = document.getElementById('badgesSection');
    if (!attempts || attempts.length === 0) {
        takenEl.textContent = '0';
        document.getElementById('statAvg').textContent = '-';
        document.getElementById('statBest').textContent = '-';
        document.getElementById('statPassRate').textContent = '-';
        if (badgesEl) badgesEl.innerHTML = '';
        return;
    }
    const pcts = attempts.map(a => Number(a.percentage) || 0);
    const avg = Math.round(pcts.reduce((s, v) => s + v, 0) / pcts.length);
    const best = Math.max(...pcts);
    const passCount = pcts.filter(p => p >= 50).length;
    const passRate = Math.round((passCount / pcts.length) * 100);
    takenEl.textContent = String(attempts.length);
    document.getElementById('statAvg').textContent = avg + '%';
    document.getElementById('statBest').textContent = best + '%';
    document.getElementById('statPassRate').textContent = passRate + '%';

    if (badgesEl) {
        const earned = ['🏅 First Quiz'];
        if (attempts.length >= 3) earned.push('🔥 3+ Quizzes');
        if (best >= 90) earned.push('⭐ 90%+ Club');
        if (best === 100) earned.push('🏆 Perfect 100%');
        if (passCount >= 3) earned.push('✅ Streak Master');
        badgesEl.innerHTML = earned.map(b => `<span class="achievement-badge">${b}</span>`).join('');
    }
}

function renderAvailableQuizzes(query) {
    const container = document.getElementById('quizList');
    if (!container) return;
    const lower = (query || '').trim().toLowerCase();
    const selectedCategory = document.getElementById('filterCategory')?.value || '';
    const list = availableQuizzesCache.filter(q => {
        const matchText = !lower ||
            (q.title || '').toLowerCase().includes(lower) ||
            (q.description || '').toLowerCase().includes(lower);
        const matchCat = !selectedCategory || (q.category || 'General') === selectedCategory;
        return matchText && matchCat;
    });

    if (list.length === 0) {
        container.innerHTML = '<p>No matching quizzes found.</p>';
        return;
    }

    container.innerHTML = '';
    list.forEach(quiz => {
        const done = completedQuizzesMap[quiz.id];
        const blockRetake = done && quiz.allow_retake !== true;
        const badgeHtml = done
            ? `<span class="status-badge completed">Completed (${done.score}/${done.total_marks} — ${done.percentage}%)</span>`
            : `<span class="status-badge pending">Not Started</span>`;
        const card = document.createElement('div');
        card.className = 'quiz-card';
        card.innerHTML = `
            <div style="display:flex;justify-content:space-between;align-items:flex-start;gap:0.5rem;flex-wrap:wrap;margin-bottom:0.4rem;">
                <h3 style="margin:0;">${escapeHtml(quiz.title)}</h3>
                ${badgeHtml}
            </div>
            <p>${escapeHtml(quiz.description || '')}</p>
            <p><strong>Qualification:</strong> ${escapeHtml(quiz.qualification)}</p>
            <p><strong>Duration:</strong> ${quiz.duration_minutes} min</p>
            <div class="actions">
                ${blockRetake
                    ? `<a href="result.html?attempt=${encodeURIComponent(done.id)}" class="btn btn-secondary btn-sm">View Result</a>`
                    : `<a href="quiz.html?id=${encodeURIComponent(quiz.id)}" class="btn btn-primary btn-sm">${done ? 'Retake Quiz' : 'Start Quiz'}</a>`
                }
            </div>
        `;
        container.appendChild(card);
    });
}

async function loadMyResults(containerId) {
    const container = document.getElementById(containerId);
    if (!container) return;
    container.innerHTML = '<p>Loading your results...</p>';

    const { data: { user } } = await dbClient.auth.getUser();
    if (!user) return;

    const { data: attempts, error } = await dbClient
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
            <strong>${escapeHtml(attempt.quizzes?.title || 'Quiz')}</strong><br />
            Score: ${attempt.score} / ${attempt.total_marks} (${attempt.percentage}%)<br />
            Submitted: ${new Date(attempt.submitted_at).toLocaleDateString()}
            <a href="result.html?attempt=${encodeURIComponent(attempt.id)}" class="btn btn-sm btn-secondary" style="margin-left:1rem;">View Details</a>
        `;
        container.appendChild(div);
    });
}