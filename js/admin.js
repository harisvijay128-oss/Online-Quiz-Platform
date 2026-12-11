// Admin common: load stats, recent data, etc.
let lastFilteredAttempts = [];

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
    if (document.getElementById('statsGrid')) {
        loadDashboardStats();
        loadQuizAnalytics();
        loadRecentQuizzes();
        loadRecentAttempts();
    }

    // If on students page
    if (document.getElementById('studentListContainer')) {
        loadAllStudents();
        ['searchStudentInput', 'filterUserRole', 'filterInstitution', 'filterCourse'].forEach(id => {
            const el = document.getElementById(id);
            if (!el) return;
            const evt = el.tagName === 'INPUT' ? 'input' : 'change';
            el.addEventListener(evt, () => renderStudentsTable());
        });
    }

    // If on results page
    if (document.getElementById('attemptsListContainer')) {
        loadAllAttempts();
        populateQuizFilter();
        const applyBtn = document.getElementById('applyFiltersBtn');
        if (applyBtn) applyBtn.addEventListener('click', applyFilters);
        const exportBtn = document.getElementById('exportCsvBtn');
        if (exportBtn) exportBtn.addEventListener('click', exportResultsToCsv);
        const filterQuiz = document.getElementById('filterQuiz');
        if (filterQuiz) filterQuiz.addEventListener('change', applyFilters);
        const filterStudent = document.getElementById('filterStudent');
        if (filterStudent) {
            filterStudent.addEventListener('keydown', function(e) {
                if (e.key === 'Enter') {
                    e.preventDefault();
                    applyFilters();
                }
            });
        }
    }

    // If on quizzes page, load quizzes
    if (document.getElementById('quizListContainer') && typeof loadQuizzesForAdmin === 'function') {
        loadQuizzesForAdmin();
    }

    // If on create-quiz page
    const createQuizForm = document.getElementById('createQuizForm');
    if (createQuizForm && typeof createQuizHandler === 'function') {
        createQuizForm.addEventListener('submit', createQuizHandler);
    }

    // If on questions page, we load via question-management.js
});

async function loadDashboardStats() {
    // Students count
    const { count: students, error: sErr } = await dbClient
        .from('profiles')
        .select('*', { count: 'exact', head: true })
        .eq('role', 'student');
    if (!sErr) document.getElementById('statStudents').textContent = students;

    // Quizzes count
    const { count: quizzes, error: qErr } = await dbClient
        .from('quizzes')
        .select('*', { count: 'exact', head: true });
    if (!qErr) document.getElementById('statQuizzes').textContent = quizzes;

    // Published count
    const { count: published, error: pErr } = await dbClient
        .from('quizzes')
        .select('*', { count: 'exact', head: true })
        .eq('is_published', true);
    if (!pErr) document.getElementById('statPublished').textContent = published;

    // Questions count
    const { count: questions, error: qsErr } = await dbClient
        .from('questions')
        .select('*', { count: 'exact', head: true });
    if (!qsErr) document.getElementById('statQuestions').textContent = questions;

    // Attempts count
    const { count: attempts, error: aErr } = await dbClient
        .from('quiz_attempts')
        .select('*', { count: 'exact', head: true });
    if (!aErr) document.getElementById('statAttempts').textContent = attempts;

    // Average score
    const { data: avgData, error: avgErr } = await dbClient
        .from('quiz_attempts')
        .select('percentage')
        .eq('status', 'completed');
    if (!avgErr && avgData && avgData.length > 0) {
        const sum = avgData.reduce((acc, cur) => acc + (Number(cur.percentage) || 0), 0);
        const avg = (sum / avgData.length).toFixed(1);
        document.getElementById('statAvgScore').textContent = avg + '%';
    } else {
        document.getElementById('statAvgScore').textContent = '-';
    }
}

async function loadRecentQuizzes() {
    const container = document.getElementById('recentQuizzes');
    if (!container) return;
    const { data, error } = await dbClient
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
        html += `<tr><td>${escapeHtml(q.title)}</td><td>${q.is_published ? 'Published' : 'Draft'}</td><td>${new Date(q.created_at).toLocaleDateString()}</td></tr>`;
    });
    html += '</tbody></table>';
    container.innerHTML = html;
}

async function loadRecentAttempts() {
    const container = document.getElementById('recentAttempts');
    if (!container) return;
    const { data, error } = await dbClient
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
        html += `<tr><td>${escapeHtml(a.profiles?.name || 'Unknown')}</td><td>${escapeHtml(a.quizzes?.title || 'Quiz')}</td><td>${a.score}/${a.total_marks}</td><td>${a.percentage}%</td></tr>`;
    });
    html += '</tbody></table>';
    container.innerHTML = html;
}

async function loadQuizAnalytics() {
    const container = document.getElementById('quizAnalyticsContainer');
    if (!container) return;

    const [{ data: quizzes }, { data: attempts }] = await Promise.all([
        dbClient.from('quizzes').select('id, title'),
        dbClient.from('quiz_attempts').select('quiz_id, percentage').eq('status', 'completed')
    ]);

    if (!quizzes || quizzes.length === 0) {
        container.innerHTML = '<p>No quizzes created yet.</p>';
        return;
    }

    const byQuiz = {};
    (attempts || []).forEach(a => {
        if (!byQuiz[a.quiz_id]) byQuiz[a.quiz_id] = [];
        byQuiz[a.quiz_id].push(Number(a.percentage) || 0);
    });

    const allPcts = (attempts || []).map(a => Number(a.percentage) || 0);
    const totalPass = allPcts.filter(p => p >= 50).length;
    const totalFail = allPcts.length - totalPass;

    let html = `<p style="margin-bottom:1rem;"><strong>Overall Pass / Fail:</strong> ✅ ${totalPass} Passed &nbsp;|&nbsp; ❌ ${totalFail} Failed</p>`;

    quizzes.forEach(q => {
        const scores = byQuiz[q.id] || [];
        if (scores.length === 0) {
            html += `<div class="analytics-bar-row"><span><strong>${escapeHtml(q.title)}</strong></span><div class="analytics-bar-track"><div class="analytics-bar-fill" style="width:0%"></div></div><span>0 attempts</span></div>`;
            return;
        }
        const avg = Math.round(scores.reduce((s, v) => s + v, 0) / scores.length);
        const high = Math.max(...scores);
        const low = Math.min(...scores);
        const passed = scores.filter(p => p >= 50).length;
        const failed = scores.length - passed;
        html += `<div class="analytics-bar-row">
            <span><strong>${escapeHtml(q.title)}</strong><br/><small>P:${passed} / F:${failed}</small></span>
            <div class="analytics-bar-track" title="Avg: ${avg}%"><div class="analytics-bar-fill" style="width:${avg}%"></div></div>
            <span>Avg ${avg}% (H:${high}% L:${low}%)</span>
        </div>`;
    });

    container.innerHTML = html;
}

let allStudentsCache = [];
let allCompletedAttemptsCache = [];

async function loadAllStudents() {
    const container = document.getElementById('studentListContainer');
    if (!container) return;
    container.innerHTML = '<p>Loading users & performance data...</p>';

    const [{ data: profiles, error }, { data: attempts }] = await Promise.all([
        dbClient.from('profiles').select('*').order('created_at', { ascending: false }),
        dbClient.from('quiz_attempts').select('student_id, percentage').eq('status', 'completed')
    ]);

    if (error) {
        container.innerHTML = '<p>Error loading users.</p>';
        return;
    }

    allStudentsCache = profiles || [];
    allCompletedAttemptsCache = attempts || [];

    // Populate College/School and Course filter dropdowns
    const instSelect = document.getElementById('filterInstitution');
    const courseSelect = document.getElementById('filterCourse');
    if (instSelect) {
        const insts = [...new Set(allStudentsCache.map(p => (p.institution_name || '').trim()).filter(Boolean))].sort();
        instSelect.innerHTML = '<option value="">All Colleges / Schools</option>';
        insts.forEach(name => {
            const opt = document.createElement('option');
            opt.value = name;
            opt.textContent = name;
            instSelect.appendChild(opt);
        });
    }
    if (courseSelect) {
        const courses = [...new Set(allStudentsCache.map(p => (p.course || '').trim()).filter(Boolean))].sort();
        courseSelect.innerHTML = '<option value="">All Courses / Classes</option>';
        courses.forEach(c => {
            const opt = document.createElement('option');
            opt.value = c;
            opt.textContent = c;
            courseSelect.appendChild(opt);
        });
    }

    renderCohortAnalytics();
    renderStudentsTable();
}

function getStudentStatsMap() {
    const map = {};
    allCompletedAttemptsCache.forEach(a => {
        if (!map[a.student_id]) map[a.student_id] = [];
        map[a.student_id].push(Number(a.percentage) || 0);
    });
    return map;
}

function renderCohortAnalytics() {
    const container = document.getElementById('cohortAnalytics');
    if (!container) return;

    const statsMap = getStudentStatsMap();
    const groups = {};

    allStudentsCache.forEach(u => {
        const inst = (u.institution_name || '').trim() || 'Unspecified College / School';
        const course = (u.course || '').trim() || 'Unspecified Course';
        const key = `${inst}__${course}`;
        if (!groups[key]) {
            groups[key] = { inst, course, students: 0, staff: 0, scores: [] };
        }
        if (u.role === 'admin') {
            groups[key].staff++;
        } else {
            groups[key].students++;
            if (statsMap[u.id]) groups[key].scores.push(...statsMap[u.id]);
        }
    });

    const rows = Object.values(groups);
    if (rows.length === 0) {
        container.innerHTML = '<p>No users registered yet.</p>';
        return;
    }

    let html = '';
    rows.sort((a, b) => a.inst.localeCompare(b.inst) || a.course.localeCompare(b.course)).forEach(g => {
        const count = g.scores.length;
        const avg = count ? Math.round(g.scores.reduce((s, v) => s + v, 0) / count) : 0;
        const high = count ? Math.max(...g.scores) : 0;
        const passRate = count ? Math.round((g.scores.filter(p => p >= 50).length / count) * 100) : 0;
        html += `<div class="analytics-bar-row">
            <span><strong>${escapeHtml(g.inst)}</strong><br/><small>${escapeHtml(g.course)} · ${g.students} Students / ${g.staff} Staff</small></span>
            <div class="analytics-bar-track" title="Avg: ${avg}%"><div class="analytics-bar-fill" style="width:${avg}%"></div></div>
            <span>${count ? `Avg ${avg}% · High ${high}% · Pass ${passRate}%` : 'No attempts yet'}</span>
        </div>`;
    });
    container.innerHTML = html;
}

function renderStudentsTable() {
    const container = document.getElementById('studentListContainer');
    if (!container) return;

    const roleFilter = document.getElementById('filterUserRole')?.value || 'student';
    const instFilter = document.getElementById('filterInstitution')?.value || '';
    const courseFilter = document.getElementById('filterCourse')?.value || '';
    const lower = (document.getElementById('searchStudentInput')?.value || '').trim().toLowerCase();

    const list = allStudentsCache.filter(s => {
        if (roleFilter !== 'all' && s.role !== roleFilter) return false;
        if (instFilter && (s.institution_name || '').trim() !== instFilter) return false;
        if (courseFilter && (s.course || '').trim() !== courseFilter) return false;
        if (lower) {
            const hay = `${s.name || ''} ${s.roll_no || ''} ${s.email || ''} ${s.institution_name || ''} ${s.course || ''} ${s.city || ''}`.toLowerCase();
            if (!hay.includes(lower)) return false;
        }
        return true;
    });

    if (list.length === 0) {
        container.innerHTML = '<p>No matching users found.</p>';
        return;
    }

    const statsMap = getStudentStatsMap();
    let html = '<div class="table-responsive"><table><thead><tr><th>Name</th><th>Roll No</th><th>Role</th><th>School / College</th><th>Course</th><th>City</th><th>Attempts</th><th>Avg %</th><th>Actions</th></tr></thead><tbody>';
    list.forEach(s => {
        const scores = statsMap[s.id] || [];
        const avg = scores.length ? Math.round(scores.reduce((acc, v) => acc + v, 0) / scores.length) + '%' : '-';
        const roleLabel = s.role === 'admin' ? 'Staff' : 'Student';
        html += `<tr>
            <td><strong>${escapeHtml(s.name)}</strong><br/><small style="color:var(--text-muted);">${escapeHtml(s.email)}</small></td>
            <td>${escapeHtml(s.roll_no || '-')}</td>
            <td>${roleLabel}</td>
            <td>${escapeHtml(s.institution_name || s.qualification || '-')}</td>
            <td>${escapeHtml(s.course || '-')}</td>
            <td>${escapeHtml(s.city || '-')}</td>
            <td>${scores.length}</td>
            <td>${avg}</td>
            <td><button class="btn btn-sm btn-secondary view-student-profile" data-id="${escapeHtml(s.id)}">View Profile</button></td>
        </tr>`;
    });
    html += '</tbody></table></div>';
    container.innerHTML = html;

    container.querySelectorAll('.view-student-profile').forEach(btn => {
        btn.addEventListener('click', () => showStudentProfile(btn.dataset.id));
    });
}

async function showStudentProfile(studentId) {
    const modal = document.getElementById('studentProfileModal');
    const content = document.getElementById('studentProfileContent');
    if (!modal || !content) return;
    const student = allStudentsCache.find(s => s.id === studentId);
    content.innerHTML = '<p>Loading profile...</p>';
    modal.style.display = 'flex';

    const closeBtn = modal.querySelector('.close-modal');
    if (closeBtn) closeBtn.onclick = () => { modal.style.display = 'none'; };
    modal.onclick = e => { if (e.target === modal) modal.style.display = 'none'; };

    const { data: attempts, error } = await dbClient
        .from('quiz_attempts')
        .select('score, total_marks, percentage, tab_switch_count, submitted_at, quizzes (title)')
        .eq('student_id', studentId)
        .eq('status', 'completed')
        .order('submitted_at', { ascending: false });

    const list = (!error && attempts) ? attempts : [];
    const avg = list.length > 0 ? Math.round(list.reduce((s, a) => s + (Number(a.percentage) || 0), 0) / list.length) : 0;
    const best = list.length > 0 ? Math.max(...list.map(a => Number(a.percentage) || 0)) : 0;

    let html = `<p><strong>Name:</strong> ${escapeHtml(student?.name || 'Student')}</p>
        <p><strong>Email:</strong> ${escapeHtml(student?.email || '')}</p>
        <p><strong>Qualification:</strong> ${escapeHtml(student?.qualification || '-')}</p>
        <p><strong>Total Quizzes:</strong> ${list.length} &nbsp;|&nbsp; <strong>Avg Score:</strong> ${list.length ? avg + '%' : '-'} &nbsp;|&nbsp; <strong>Best:</strong> ${list.length ? best + '%' : '-'}</p>`;

    if (list.length > 0) {
        html += '<h4 style="margin-top:1rem;">Attempt History</h4><div class="table-responsive"><table><thead><tr><th>Quiz</th><th>Score</th><th>%</th><th>Tab Switches</th><th>Date</th></tr></thead><tbody>';
        list.forEach(a => {
            html += `<tr><td>${escapeHtml(a.quizzes?.title || 'Quiz')}</td><td>${a.score}/${a.total_marks}</td><td>${a.percentage}%</td><td>${Number(a.tab_switch_count) || 0}</td><td>${new Date(a.submitted_at).toLocaleDateString()}</td></tr>`;
        });
        html += '</tbody></table></div>';
    } else {
        html += '<p style="margin-top:0.75rem;">No completed quizzes yet.</p>';
    }
    content.innerHTML = html;
}

async function loadAllAttempts(filters = {}) {
    const container = document.getElementById('attemptsListContainer');
    if (!container) return;
    container.innerHTML = '<p>Loading attempts...</p>';

    let query = dbClient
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
        lastFilteredAttempts = [];
        container.innerHTML = '<p>No attempts match filters.</p>';
        return;
    }

    lastFilteredAttempts = filtered;

    let html = '<div class="table-responsive"><table><thead><tr><th>Student</th><th>Email</th><th>Quiz</th><th>Score</th><th>%</th><th>Tab Switches</th><th>Date</th><th>Actions</th></tr></thead><tbody>';
    filtered.forEach(a => {
        html += `<tr>
            <td>${escapeHtml(a.profiles?.name || 'Unknown')}</td>
            <td>${escapeHtml(a.profiles?.email || '')}</td>
            <td>${escapeHtml(a.quizzes?.title || 'Quiz')}</td>
            <td>${a.score}/${a.total_marks}</td>
            <td>${a.percentage}%</td>
            <td>${Number(a.tab_switch_count) || 0}</td>
            <td>${new Date(a.submitted_at).toLocaleDateString()}</td>
            <td><button class="btn btn-sm btn-secondary view-detail" data-attempt="${escapeHtml(a.id)}">View Details</button></td>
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
    const { data: attempt, error: aErr } = await dbClient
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
        modal.style.display = 'flex';
        return;
    }

    // Fetch answers
    const { data: answers, error: ansErr } = await dbClient
        .from('attempt_answers')
        .select(`
            *,
            questions (question_text, correct_answer, option_a, option_b, option_c, option_d)
        `)
        .eq('attempt_id', attemptId);

    let html = `<p><strong>Student:</strong> ${escapeHtml(attempt.profiles?.name || 'Unknown')} (${escapeHtml(attempt.profiles?.email || '')})</p>`;
    html += `<p><strong>Quiz:</strong> ${escapeHtml(attempt.quizzes?.title || 'Quiz')}</p>`;
    html += `<p><strong>Score:</strong> ${attempt.score} / ${attempt.total_marks} (${attempt.percentage}%)</p>`;
    html += `<p><strong>Tab Switches / Warnings:</strong> ${Number(attempt.tab_switch_count) || 0}</p>`;
    if (Array.isArray(attempt.violation_log) && attempt.violation_log.length > 0) {
        html += `<p><strong>Security Log:</strong> ${attempt.violation_log.map(v => `${escapeHtml(v.type)} (${new Date(v.at).toLocaleTimeString()})`).join(', ')}</p>`;
    }
    html += `<p><strong>Submitted:</strong> ${new Date(attempt.submitted_at).toLocaleString()}</p>`;
    if (ansErr) {
        html += '<p>Error loading answer details.</p>';
    } else if (answers && answers.length > 0) {
        html += '<h4>Answers</h4><ul>';
        answers.forEach((a, idx) => {
            const q = a.questions;
            if (!q) {
                html += `<li><strong>Q${idx+1}:</strong> <em>Question removed</em><br />`;
                html += `Selected: ${escapeHtml(a.selected_answer || 'None')} | ${a.is_correct ? '✅' : '❌'}</li>`;
                return;
            }
            html += `<li><strong>Q${idx+1}:</strong> ${escapeHtml(q.question_text)}<br />`;
            html += `Selected: ${escapeHtml(a.selected_answer || 'None')} | Correct: ${escapeHtml(q.correct_answer)} | ${a.is_correct ? '✅' : '❌'}</li>`;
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
    const { data, error } = await dbClient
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

function csvCell(val) {
    const str = String(val ?? '');
    if (/[",\n\r]/.test(str)) {
        return '"' + str.replace(/"/g, '""') + '"';
    }
    return str;
}

function exportResultsToCsv() {
    if (!lastFilteredAttempts || lastFilteredAttempts.length === 0) {
        alert('No results available to export.');
        return;
    }
    const headers = ['Student', 'Email', 'Quiz', 'Score', 'Total Marks', 'Percentage', 'Tab Switches', 'Submitted At'];
    const rows = lastFilteredAttempts.map(a => [
        csvCell(a.profiles?.name || 'Unknown'),
        csvCell(a.profiles?.email || ''),
        csvCell(a.quizzes?.title || 'Quiz'),
        csvCell(a.score),
        csvCell(a.total_marks),
        csvCell(a.percentage + '%'),
        csvCell(Number(a.tab_switch_count) || 0),
        csvCell(a.submitted_at ? new Date(a.submitted_at).toISOString() : '')
    ].join(','));
    const csvContent = [headers.join(','), ...rows].join('\r\n');
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `quiz-results-${new Date().toISOString().slice(0, 10)}.csv`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
}