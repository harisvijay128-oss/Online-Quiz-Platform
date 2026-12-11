document.addEventListener('DOMContentLoaded', async function() {
    const session = await requireStudent();
    if (!session) return;

    const urlParams = new URLSearchParams(window.location.search);
    const attemptId = urlParams.get('attempt');
    if (!attemptId) {
        alert('No attempt specified.');
        window.location.href = 'dashboard.html';
        return;
    }

    // Load attempt details with quiz info
    const { data: attempt, error: attemptError } = await dbClient
        .from('quiz_attempts')
        .select(`
            *,
            quizzes (title, id)
        `)
        .eq('id', attemptId)
        .single();

    if (attemptError || !attempt) {
        alert('Result not found.');
        window.location.href = 'dashboard.html';
        return;
    }

    // Verify student owns this attempt
    const { data: { user } } = await dbClient.auth.getUser();
    if (!user || attempt.student_id !== user.id) {
        alert('You are not authorized to view this result.');
        window.location.href = 'dashboard.html';
        return;
    }

    // Display summary
    const summary = document.getElementById('resultSummary');
    summary.innerHTML = `
        <div class="result-item"><div class="number">${attempt.score}</div><div class="label">Score</div></div>
        <div class="result-item"><div class="number">${attempt.total_marks}</div><div class="label">Total Marks</div></div>
        <div class="result-item"><div class="number">${attempt.percentage}%</div><div class="label">Percentage</div></div>
    `;

    // Load answers
    const { data: answers, error: ansError } = await dbClient
        .from('attempt_answers')
        .select(`
            *,
            questions (question_text, correct_answer, option_a, option_b, option_c, option_d, explanation)
        `)
        .eq('attempt_id', attemptId);

    if (!ansError && answers) {
        const details = document.getElementById('resultDetails');
        details.innerHTML = '<h3>Detailed Review</h3>';
        answers.forEach((ans, idx) => {
            const q = ans.questions;
            const div = document.createElement('div');
            div.className = `question-review ${ans.is_correct ? 'correct' : 'wrong'}`;
            if (!q) {
                div.innerHTML = `
                    <strong>Q${idx+1}:</strong> <em>Question removed</em><br />
                    Your Answer: ${escapeHtml(ans.selected_answer || 'Not answered')}<br />
                    Status: ${ans.is_correct ? '✅ Correct' : '❌ Wrong'}
                `;
            } else {
                const expHtml = q.explanation
                    ? `<div class="explanation-note"><strong>Explanation:</strong> ${escapeHtml(q.explanation)}</div>`
                    : '';
                div.innerHTML = `
                    <strong>Q${idx+1}:</strong> ${escapeHtml(q.question_text)}<br />
                    Your Answer: ${escapeHtml(ans.selected_answer || 'Not answered')} (Correct: ${escapeHtml(q.correct_answer)})<br />
                    Status: ${ans.is_correct ? '✅ Correct' : '❌ Wrong'}
                    ${expHtml}
                `;
            }
            details.appendChild(div);
        });
    }

    // Performance message & Pass/Fail badge
    const pct = attempt.percentage;
    const badge = document.getElementById('passFailBadge');
    if (badge) {
        const passed = pct >= 50;
        badge.textContent = passed ? 'PASS' : 'FAIL';
        badge.className = `pass-fail-badge ${passed ? 'pass' : 'fail'}`;
    }

    // Branded Certificate with Verification ID for passed students
    const certSection = document.getElementById('certificateSection');
    if (certSection && pct >= 50) {
        launchConfetti();
        const { data: studentProfile } = await dbClient
            .from('profiles')
            .select('name')
            .eq('id', user.id)
            .single();
        const certId = 'CERT-' + String(attempt.id || '').slice(0, 8).toUpperCase();
        certSection.innerHTML = `
            <div class="certificate-card">
                <div class="cert-label">CERTIFICATE OF ACHIEVEMENT</div>
                <h3>${escapeHtml(studentProfile?.name || user.email || 'Student')}</h3>
                <p>successfully passed <strong>${escapeHtml(attempt.quizzes?.title || 'Quiz')}</strong></p>
                <p>Score: <strong>${attempt.score}/${attempt.total_marks} (${attempt.percentage}%)</strong></p>
                <p class="cert-meta">Date: ${new Date(attempt.submitted_at).toLocaleDateString()} &nbsp;|&nbsp; Verification ID: <code>${escapeHtml(certId)}</code></p>
            </div>
        `;
    }
    const msg = document.getElementById('resultMessage');
    if (msg) {
        let text = 'Needs Improvement';
        if (pct >= 90) text = 'Excellent!';
        else if (pct >= 75) text = 'Very Good';
        else if (pct >= 50) text = 'Good';
        msg.textContent = text;
    }

    // Load Top 10 Leaderboard for this quiz
    loadLeaderboard(attempt.quiz_id, user.id);
});

async function loadLeaderboard(quizId, currentUserId) {
    const container = document.getElementById('leaderboardSection');
    if (!container || !quizId) return;

    const { data: attempts, error } = await dbClient
        .from('quiz_attempts')
        .select('student_id, score, total_marks, percentage, submitted_at, profiles (name)')
        .eq('quiz_id', quizId)
        .eq('status', 'completed');

    if (error || !attempts || attempts.length === 0) return;

    attempts.sort((a, b) => {
        if ((b.percentage || 0) !== (a.percentage || 0)) return (b.percentage || 0) - (a.percentage || 0);
        return String(a.submitted_at || '').localeCompare(String(b.submitted_at || ''));
    });

    const myRankIdx = attempts.findIndex(r => r.student_id === currentUserId);
    const rankLine = myRankIdx >= 0
        ? `<p style="margin-bottom:0.6rem;font-weight:600;">Your Rank: #${myRankIdx + 1} of ${attempts.length}</p>`
        : '';

    const top = attempts.slice(0, 10);

    // Animated Top-3 Podium (2nd - 1st - 3rd)
    let podiumHtml = '';
    if (top.length > 0) {
        const first = top[0];
        const second = top[1];
        const third = top[2];
        const step = (row, rankClass, medal) => row
            ? `<div class="podium-step ${rankClass}">
                <div class="podium-medal">${medal}</div>
                <div class="podium-name">${escapeHtml(row.profiles?.name || 'Student')}</div>
                <div class="podium-score">${row.percentage}%</div>
                <div class="podium-bar"></div>
               </div>`
            : '';
        podiumHtml = `<div class="podium-wrapper">${step(second, 'second', '🥈')}${step(first, 'first', '🥇')}${step(third, 'third', '🥉')}</div>`;
    }

    let html = `<h3>Top Scorers Leaderboard</h3>${rankLine}${podiumHtml}<div class="table-responsive"><table class="leaderboard-table"><thead><tr><th>Rank</th><th>Student</th><th>Score</th><th>%</th></tr></thead><tbody>`;
    top.forEach((row, i) => {
        const isMe = row.student_id === currentUserId;
        const medal = i === 0 ? '🥇' : i === 1 ? '🥈' : i === 2 ? '🥉' : `#${i + 1}`;
        html += `<tr class="${isMe ? 'current-user-row' : ''}">
            <td>${medal}</td>
            <td>${escapeHtml(row.profiles?.name || 'Student')}${isMe ? ' (You)' : ''}</td>
            <td>${row.score}/${row.total_marks}</td>
            <td>${row.percentage}%</td>
        </tr>`;
    });
    html += '</tbody></table></div>';
    container.innerHTML = html;
}

function launchConfetti() {
    const colors = ['#4f46e5', '#059669', '#d97706', '#dc2626', '#06b6d4', '#ec4899'];
    const wrap = document.createElement('div');
    wrap.className = 'confetti-container no-print';
    for (let i = 0; i < 36; i++) {
        const piece = document.createElement('span');
        piece.className = 'confetti-piece';
        piece.style.left = Math.random() * 100 + 'vw';
        piece.style.background = colors[i % colors.length];
        piece.style.animationDelay = (Math.random() * 0.6) + 's';
        piece.style.animationDuration = (2.2 + Math.random() * 1.4) + 's';
        wrap.appendChild(piece);
    }
    document.body.appendChild(wrap);
    setTimeout(() => wrap.remove(), 4200);
}