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
    const { data: attempt, error: attemptError } = await supabase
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
    const { data: { user } } = await supabase.auth.getUser();
    if (attempt.student_id !== user.id) {
        alert('You are not authorized to view this result.');
        window.location.href = 'dashboard.html';
        return;
    }

    // Load student name
    const { data: profile } = await supabase
        .from('profiles')
        .select('name')
        .eq('id', user.id)
        .single();

    // Display summary
    const summary = document.getElementById('resultSummary');
    summary.innerHTML = `
        <div class="result-item"><div class="number">${attempt.score}</div><div class="label">Score</div></div>
        <div class="result-item"><div class="number">${attempt.total_marks}</div><div class="label">Total Marks</div></div>
        <div class="result-item"><div class="number">${attempt.percentage}%</div><div class="label">Percentage</div></div>
    `;

    // Load answers
    const { data: answers, error: ansError } = await supabase
        .from('attempt_answers')
        .select(`
            *,
            questions (question_text, correct_answer, option_a, option_b, option_c, option_d)
        `)
        .eq('attempt_id', attemptId);

    if (!ansError && answers) {
        const details = document.getElementById('resultDetails');
        details.innerHTML = '<h3>Detailed Review</h3>';
        answers.forEach((ans, idx) => {
            const q = ans.questions;
            const div = document.createElement('div');
            div.className = `question-review ${ans.is_correct ? 'correct' : 'wrong'}`;
            div.innerHTML = `
                <strong>Q${idx+1}:</strong> ${q.question_text}<br />
                Your Answer: ${ans.selected_answer || 'Not answered'} (Correct: ${q.correct_answer})<br />
                Status: ${ans.is_correct ? '✅ Correct' : '❌ Wrong'}
            `;
            details.appendChild(div);
        });
    }

    // Performance message
    const msg = document.getElementById('resultMessage');
    if (msg) {
        const pct = attempt.percentage;
        let text = 'Needs Improvement';
        if (pct >= 90) text = 'Excellent!';
        else if (pct >= 75) text = 'Very Good';
        else if (pct >= 50) text = 'Good';
        msg.textContent = text;
    }
});