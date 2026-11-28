let quizData = null;
let questions = [];
let currentQuestionIndex = 0;
let selectedAnswers = {}; // question_id -> selected option letter
let timerInterval = null;
let timeLeft = 0;
let attemptId = null;

document.addEventListener('DOMContentLoaded', async function() {
    // Require student
    const session = await requireStudent();
    if (!session) return;

    const urlParams = new URLSearchParams(window.location.search);
    const quizId = urlParams.get('id');
    if (!quizId) {
        alert('Quiz ID missing.');
        window.location.href = 'dashboard.html';
        return;
    }

    // Load quiz and questions
    try {
        await loadQuiz(quizId);
    } catch (err) {
        alert(err.message);
        window.location.href = 'dashboard.html';
    }

    // Event listeners
    document.getElementById('startQuizBtn').addEventListener('click', startQuiz);
    document.getElementById('prevBtn').addEventListener('click', () => navigate(-1));
    document.getElementById('nextBtn').addEventListener('click', () => navigate(1));
    document.getElementById('submitQuizBtn').addEventListener('click', () => submitQuiz(false));
});

async function loadQuiz(quizId) {
    // Fetch quiz details
    const { data: quiz, error: quizError } = await supabase
        .from('quizzes')
        .select('*')
        .eq('id', quizId)
        .single();

    if (quizError || !quiz) throw new Error('Quiz not found.');
    if (!quiz.is_published) throw new Error('This quiz is currently unavailable.');

    // Fetch questions
    const { data: qs, error: qError } = await supabase
        .from('questions')
        .select('*')
        .eq('quiz_id', quizId)
        .order('question_order', { ascending: true, nullsFirst: false });

    if (qError) throw new Error('Failed to load questions.');
    if (!qs || qs.length === 0) throw new Error('This quiz has no questions.');

    quizData = quiz;
    questions = qs;

    // Display instructions
    const navTitle = document.getElementById('quizTitleNav');
    if (navTitle) navTitle.textContent = quiz.title;
    document.getElementById('instructionTitle').textContent = quiz.title;
    document.getElementById('instructionDesc').textContent = quiz.description || '';
    document.getElementById('questionCount').textContent = questions.length;
    document.getElementById('durationDisplay').textContent = quiz.duration_minutes;

    // Show instructions
    document.getElementById('quizInstructions').style.display = 'block';
    document.getElementById('quizInterface').style.display = 'none';
}

async function startQuiz() {
    const startBtn = document.getElementById('startQuizBtn');
    startBtn.disabled = true;
    startBtn.textContent = 'Starting...';

    // Create attempt record before starting timer
    const created = await createAttempt();
    if (!created) {
        startBtn.disabled = false;
        startBtn.textContent = 'Start Quiz';
        return;
    }

    document.getElementById('quizInstructions').style.display = 'none';
    document.getElementById('quizInterface').style.display = 'block';

    // Initialize timer
    const duration = quizData.duration_minutes * 60; // seconds
    timeLeft = duration;
    updateTimerDisplay();
    timerInterval = setInterval(() => {
        timeLeft--;
        updateTimerDisplay();
        if (timeLeft <= 0) {
            clearInterval(timerInterval);
            alert('Time is up! Submitting quiz...');
            submitQuiz(true);
        }
    }, 1000);

    // Set total questions
    document.getElementById('totalQNum').textContent = questions.length;

    // Show first question
    showQuestion(0);
}

async function createAttempt() {
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) {
        alert('Session expired. Please log in again.');
        window.location.href = '../login.html';
        return false;
    }
    const { data: attempt, error } = await supabase
        .from('quiz_attempts')
        .insert([{
            quiz_id: quizData.id,
            student_id: user.id,
            status: 'in_progress',
            started_at: new Date().toISOString()
        }])
        .select()
        .single();
    if (error || !attempt) {
        console.error('Failed to create attempt:', error);
        alert('Could not start quiz. Please try again.');
        return false;
    }
    attemptId = attempt.id;
    return true;
}

function showQuestion(index) {
    if (index < 0 || index >= questions.length) return;
    currentQuestionIndex = index;
    const q = questions[index];
    document.getElementById('currentQNum').textContent = index + 1;
    document.getElementById('questionText').textContent = q.question_text;

    const optionsContainer = document.getElementById('optionsContainer');
    optionsContainer.innerHTML = '';
    const letters = ['A', 'B', 'C', 'D'];
    const optionFields = ['option_a', 'option_b', 'option_c', 'option_d'];
    letters.forEach((letter, i) => {
        const optionText = q[optionFields[i]];
        if (!optionText) return;
        const label = document.createElement('label');
        const radio = document.createElement('input');
        radio.type = 'radio';
        radio.name = 'question';
        radio.value = letter;
        radio.checked = (selectedAnswers[q.id] === letter);
        radio.addEventListener('change', function() {
            selectedAnswers[q.id] = this.value;
        });
        label.appendChild(radio);
        label.appendChild(document.createTextNode(' ' + letter + '. ' + optionText));
        optionsContainer.appendChild(label);
    });

    // Navigation buttons
    document.getElementById('prevBtn').style.display = (index === 0) ? 'none' : 'inline-block';
    document.getElementById('nextBtn').style.display = (index === questions.length - 1) ? 'none' : 'inline-block';
    document.getElementById('submitQuizBtn').style.display = (index === questions.length - 1) ? 'inline-block' : 'none';
}

function navigate(delta) {
    const newIndex = currentQuestionIndex + delta;
    if (newIndex >= 0 && newIndex < questions.length) {
        showQuestion(newIndex);
    }
}

function updateTimerDisplay() {
    const mins = Math.floor(timeLeft / 60);
    const secs = timeLeft % 60;
    document.getElementById('timerDisplay').textContent = `⏱️ ${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

async function submitQuiz(autoSubmit = false) {
    if (timerInterval) clearInterval(timerInterval);

    // Confirm submission unless time expired
    if (!autoSubmit && !confirm('Are you sure you want to submit the quiz?')) {
        // Restart timer if not submitted
        if (timeLeft > 0) {
            timerInterval = setInterval(() => {
                timeLeft--;
                updateTimerDisplay();
                if (timeLeft <= 0) {
                    clearInterval(timerInterval);
                    submitQuiz(true);
                }
            }, 1000);
        }
        return;
    }

    // Prevent double submission
    const submitBtn = document.getElementById('submitQuizBtn');
    submitBtn.disabled = true;
    submitBtn.textContent = 'Submitting...';

    // Calculate score
    let score = 0;
    let totalMarks = 0;
    const attemptAnswers = [];

    questions.forEach(q => {
        const selected = selectedAnswers[q.id] || null;
        const isCorrect = (selected === q.correct_answer);
        const marksAwarded = isCorrect ? q.marks : 0;
        if (isCorrect) score += q.marks;
        totalMarks += q.marks;
        attemptAnswers.push({
            attempt_id: attemptId,
            question_id: q.id,
            selected_answer: selected,
            is_correct: isCorrect,
            marks_awarded: marksAwarded
        });
    });

    const percentage = totalMarks > 0 ? Math.round((score / totalMarks) * 100) : 0;

    // Update attempt record
    const { error: updateError } = await supabase
        .from('quiz_attempts')
        .update({
            score: score,
            total_marks: totalMarks,
            percentage: percentage,
            submitted_at: new Date().toISOString(),
            status: 'completed'
        })
        .eq('id', attemptId);

    if (updateError) {
        console.error('Failed to update attempt:', updateError);
        alert('Submission failed. Please contact support.');
        submitBtn.disabled = false;
        submitBtn.textContent = 'Submit Quiz';
        return;
    }

    // Insert attempt answers
    const { error: ansError } = await supabase
        .from('attempt_answers')
        .insert(attemptAnswers);

    if (ansError) {
        console.error('Failed to save answers:', ansError);
        // Attempt already updated, but we'll still redirect
    }

    // Redirect to result page
    window.location.href = `result.html?attempt=${attemptId}`;
}