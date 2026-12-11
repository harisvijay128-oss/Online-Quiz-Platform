let quizData = null;
let questions = [];
let currentQuestionIndex = 0;
let selectedAnswers = {}; // question_id -> selected original option letter
let markedForReview = new Set(); // question_id
let shuffledOptionsMap = {}; // question_id -> [{ origLetter, text }, ...]
let timerInterval = null;
let questionTimerInterval = null;
let questionTimeSpent = 0;
let currentUserId = null;
let timeLeft = 0;
let soundEnabled = true;
let currentStreak = 0;
let checkedQuestions = new Set();
let attemptId = null;
let isSubmitting = false;
let quizActive = false;
let violationCount = 0;
let violationLog = [];
let lastViolationAt = 0;
const MAX_VIOLATIONS = 3;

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
        return;
    }

    // Event listeners
    document.getElementById('startQuizBtn').addEventListener('click', startQuiz);
    document.getElementById('prevBtn').addEventListener('click', () => navigate(-1));
    document.getElementById('nextBtn').addEventListener('click', () => navigate(1));
    document.getElementById('submitQuizBtn').addEventListener('click', () => submitQuiz(false));
    const markBtn = document.getElementById('markReviewBtn');
    if (markBtn) markBtn.addEventListener('click', toggleMarkForReview);
    const soundBtn = document.getElementById('soundToggleBtn');
    if (soundBtn) {
        soundBtn.addEventListener('click', () => {
            soundEnabled = !soundEnabled;
            soundBtn.textContent = soundEnabled ? '🔊 Sound: ON' : '🔇 Sound: OFF';
        });
    }
    const readBtn = document.getElementById('readAloudBtn');
    if (readBtn) readBtn.addEventListener('click', readCurrentQuestion);
    const checkBtn = document.getElementById('checkAnswerBtn');
    if (checkBtn) checkBtn.addEventListener('click', checkCurrentAnswer);
});

function playTone(isCorrect) {
    if (!soundEnabled || typeof AudioContext === 'undefined') return;
    try {
        const ctx = new (window.AudioContext || window.webkitAudioContext)();
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'sine';
        osc.frequency.value = isCorrect ? 660 : 240;
        gain.gain.value = 0.08;
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start();
        setTimeout(() => { osc.stop(); ctx.close(); }, 180);
    } catch (e) {}
}

function readCurrentQuestion() {
    if (!('speechSynthesis' in window)) {
        showToast('Read aloud is not supported in this browser.', 'warning');
        return;
    }
    const q = questions[currentQuestionIndex];
    if (!q) return;
    window.speechSynthesis.cancel();
    const utter = new SpeechSynthesisUtterance(q.question_text);
    utter.rate = 1;
    window.speechSynthesis.speak(utter);
}

function isAnswerCorrect(q, selectedRaw) {
    if (selectedRaw == null || String(selectedRaw).trim() === '') return false;
    const selected = String(selectedRaw).trim();
    const qType = q.question_type || 'mcq';
    const expected = String(q.correct_answer || '').trim();
    if (qType === 'math') {
        const a = parseFloat(selected);
        const b = parseFloat(expected);
        return !isNaN(a) && !isNaN(b) && Math.abs(a - b) < 1e-6;
    }
    if (qType === 'fill_blank') {
        return selected.toLowerCase() === expected.toLowerCase();
    }
    if (qType === 'short_answer' || qType === 'coding') {
        const sLow = selected.toLowerCase().replace(/\s+/g, ' ');
        const eLow = expected.toLowerCase().replace(/\s+/g, ' ');
        return sLow === eLow || (eLow.length > 0 && sLow.includes(eLow));
    }
    if (qType === 'multi_select') {
        const sel = selected.split(',').map(s => s.trim().toUpperCase()).filter(Boolean).sort().join(',');
        const cor = expected.split(',').map(s => s.trim().toUpperCase()).filter(Boolean).sort().join(',');
        return sel === cor;
    }
    return selected.toUpperCase() === expected.toUpperCase();
}

function checkCurrentAnswer() {
    const q = questions[currentQuestionIndex];
    if (!q) return;
    const sel = selectedAnswers[q.id];
    if (sel == null || String(sel).trim() === '') {
        showToast('Please select or enter an answer first.', 'warning');
        return;
    }
    const ok = isAnswerCorrect(q, sel);
    if (!checkedQuestions.has(q.id)) {
        checkedQuestions.add(q.id);
        currentStreak = ok ? currentStreak + 1 : 0;
        const streakEl = document.getElementById('streakBadge');
        if (streakEl) streakEl.textContent = `🔥 Streak: ${currentStreak}`;
    }
    playTone(ok);
    const box = document.getElementById('instantFeedbackBox');
    if (box) {
        box.className = `instant-feedback ${ok ? 'correct' : 'wrong'}`;
        box.innerHTML = `<strong>${ok ? '✅ Correct!' : '❌ Incorrect'}</strong> — Correct Answer: <strong>${escapeHtml(q.correct_answer)}</strong>${q.explanation ? `<br/>${escapeHtml(q.explanation)}` : ''}`;
    }
}

function shuffleArray(arr) {
    const copy = [...arr];
    for (let i = copy.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [copy[i], copy[j]] = [copy[j], copy[i]];
    }
    return copy;
}

function toggleMarkForReview() {
    const q = questions[currentQuestionIndex];
    if (!q) return;
    if (markedForReview.has(q.id)) {
        markedForReview.delete(q.id);
    } else {
        markedForReview.add(q.id);
    }
    updateMarkButton();
    renderQuestionPalette();
}

function updateMarkButton() {
    const btn = document.getElementById('markReviewBtn');
    const q = questions[currentQuestionIndex];
    if (!btn || !q) return;
    btn.textContent = markedForReview.has(q.id) ? 'Unmark Review' : 'Mark for Review';
}

function renderQuestionPalette() {
    const grid = document.getElementById('paletteGrid');
    if (!grid) return;
    grid.innerHTML = '';
    questions.forEach((q, idx) => {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'palette-btn';
        btn.textContent = idx + 1;
        if (markedForReview.has(q.id)) btn.classList.add('marked');
        else if (selectedAnswers[q.id]) btn.classList.add('answered');
        if (idx === currentQuestionIndex) btn.classList.add('current');
        btn.addEventListener('click', () => showQuestion(idx));
        grid.appendChild(btn);
    });
}

async function loadQuiz(quizId) {
    // Fetch quiz details
    const { data: quiz, error: quizError } = await dbClient
        .from('quizzes')
        .select('*')
        .eq('id', quizId)
        .single();

    if (quizError || !quiz) throw new Error('Quiz not found.');
    if (!quiz.is_published) throw new Error('This quiz is currently unavailable.');

    // Fetch questions
    const { data: qs, error: qError } = await dbClient
        .from('questions')
        .select('*')
        .eq('quiz_id', quizId)
        .order('question_order', { ascending: true, nullsFirst: false });

    if (qError) throw new Error('Failed to load questions.');
    if (!qs || qs.length === 0) throw new Error('This quiz has no questions.');

    quizData = quiz;
    // Shuffle questions and options per student attempt
    questions = shuffleArray(qs);
    shuffledOptionsMap = {};
    questions.forEach(q => {
        const opts = [
            { origLetter: 'A', text: q.option_a },
            { origLetter: 'B', text: q.option_b },
            { origLetter: 'C', text: q.option_c },
            { origLetter: 'D', text: q.option_d }
        ].filter(o => o.text);
        shuffledOptionsMap[q.id] = shuffleArray(opts);
    });

    // Display instructions
    const navTitle = document.getElementById('quizTitleNav');
    if (navTitle) navTitle.textContent = quiz.title;
    document.getElementById('instructionTitle').textContent = quiz.title;
    document.getElementById('instructionDesc').textContent = quiz.description || '';
    document.getElementById('questionCount').textContent = questions.length;
    document.getElementById('durationDisplay').textContent = quiz.duration_minutes;

    const { data: { user } } = await dbClient.auth.getUser();
    currentUserId = user ? user.id : null;

    // Enforce scheduled quiz window
    const nowMs = Date.now();
    const startBtnEl = document.getElementById('startQuizBtn');
    const noticeEl = document.getElementById('retakeNotice');
    if (quiz.start_time && nowMs < new Date(quiz.start_time).getTime()) {
        if (noticeEl) {
            noticeEl.textContent = `This quiz opens on ${new Date(quiz.start_time).toLocaleString()}.`;
            noticeEl.classList.remove('hidden');
        }
        if (startBtnEl) { startBtnEl.disabled = true; startBtnEl.textContent = 'Not Open Yet'; }
    } else if (quiz.end_time && nowMs > new Date(quiz.end_time).getTime()) {
        if (noticeEl) {
            noticeEl.textContent = `This quiz closed on ${new Date(quiz.end_time).toLocaleString()}.`;
            noticeEl.classList.remove('hidden');
        }
        if (startBtnEl) { startBtnEl.disabled = true; startBtnEl.textContent = 'Quiz Closed'; }
    }

    // Restore autosaved answers if any exist
    if (currentUserId) {
        try {
            const savedRaw = localStorage.getItem(`quiz_autosave_${quizId}_${currentUserId}`);
            if (savedRaw) {
                selectedAnswers = JSON.parse(savedRaw) || {};
            }
        } catch (e) {}
    }

    // Enforce one attempt per student unless retake is explicitly allowed
    if (quiz.allow_retake !== true) {
        if (user) {
            const { data: existingAttempts } = await dbClient
                .from('quiz_attempts')
                .select('id, score, total_marks, percentage')
                .eq('quiz_id', quizId)
                .eq('student_id', user.id)
                .eq('status', 'completed')
                .limit(1);
            if (existingAttempts && existingAttempts.length > 0) {
                const prev = existingAttempts[0];
                const notice = document.getElementById('retakeNotice');
                if (notice) {
                    notice.innerHTML = `You have already completed this quiz (Score: ${prev.score}/${prev.total_marks} — ${prev.percentage}%). Retakes are not allowed. <a href="result.html?attempt=${encodeURIComponent(prev.id)}">View Result</a>`;
                    notice.classList.remove('hidden');
                }
                const startBtn = document.getElementById('startQuizBtn');
                if (startBtn) {
                    startBtn.disabled = true;
                    startBtn.textContent = 'Already Completed';
                }
            }
        }
    }

    // Show instructions
    document.getElementById('quizInstructions').style.display = 'block';
    document.getElementById('quizInterface').style.display = 'none';
}

async function startQuiz() {
    const startBtn = document.getElementById('startQuizBtn');
    startBtn.disabled = true;
    startBtn.textContent = 'Starting...';

    // Request fullscreen synchronously inside the click gesture (before any await)
    requestExamFullscreen();

    // Create attempt record before starting timer
    const created = await createAttempt();
    if (!created) {
        startBtn.disabled = false;
        startBtn.textContent = 'Start Quiz';
        return;
    }

    document.getElementById('quizInstructions').style.display = 'none';
    const quizInterface = document.getElementById('quizInterface');
    quizInterface.style.display = 'block';
    const isPractice = quizData.quiz_mode === 'practice';
    const checkBtn = document.getElementById('checkAnswerBtn');
    if (checkBtn) checkBtn.classList.toggle('hidden', !isPractice);

    // Always enable exam security protections during any active quiz
    quizActive = true;
    enableExamProtection(quizInterface);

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
    const { data: { user } } = await dbClient.auth.getUser();
    if (!user) {
        alert('Session expired. Please log in again.');
        window.location.href = '../login.html';
        return false;
    }
    const { data: attempt, error } = await dbClient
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

function persistAnswers() {
    if (!quizData || !currentUserId) return;
    try {
        localStorage.setItem(`quiz_autosave_${quizData.id}_${currentUserId}`, JSON.stringify(selectedAnswers));
    } catch (e) {}
}

function showQuestion(index) {
    if (index < 0 || index >= questions.length) return;
    currentQuestionIndex = index;
    const q = questions[index];
    const qType = q.question_type || 'mcq';
    document.getElementById('currentQNum').textContent = index + 1;

    // Per-question timer
    if (questionTimerInterval) clearInterval(questionTimerInterval);
    questionTimeSpent = 0;
    let qtEl = document.getElementById('questionTimerDisplay');
    if (!qtEl) {
        const header = document.querySelector('.quiz-header');
        if (header) {
            qtEl = document.createElement('div');
            qtEl.id = 'questionTimerDisplay';
            qtEl.className = 'question-timer';
            header.appendChild(qtEl);
        }
    }
    if (qtEl) qtEl.textContent = 'Q Time: 0s';
    questionTimerInterval = setInterval(() => {
        questionTimeSpent++;
        if (qtEl) qtEl.textContent = `Q Time: ${questionTimeSpent}s`;
    }, 1000);

    const diffLabel = q.difficulty ? ` [${q.difficulty}]` : '';
    document.getElementById('questionText').textContent = q.question_text + diffLabel;

    // Code snippet & image rendering
    const qContainer = document.querySelector('.question-container');
    const oldExtras = qContainer.querySelectorAll('.question-extra');
    oldExtras.forEach(el => el.remove());
    const optionsContainer = document.getElementById('optionsContainer');
    if (q.code_snippet) {
        const pre = document.createElement('pre');
        pre.className = 'code-block question-extra';
        const code = document.createElement('code');
        code.textContent = q.code_snippet;
        pre.appendChild(code);
        qContainer.insertBefore(pre, optionsContainer);
    }
    if (q.image_url) {
        const img = document.createElement('img');
        img.src = q.image_url;
        img.alt = 'Question image';
        img.className = 'question-image question-extra';
        qContainer.insertBefore(img, optionsContainer);
    }

    optionsContainer.innerHTML = '';
    if (qType === 'short_answer' || qType === 'coding') {
        const ta = document.createElement('textarea');
        ta.rows = qType === 'coding' ? 6 : 3;
        ta.className = 'short-answer-input';
        if (qType === 'coding') {
            ta.style.fontFamily = 'Consolas, Monaco, monospace';
            ta.placeholder = `Write your ${q.code_language || 'code'} solution here...`;
        } else {
            ta.placeholder = 'Write your answer sentence here...';
        }
        ta.value = selectedAnswers[q.id] || '';
        ta.addEventListener('input', function() {
            selectedAnswers[q.id] = this.value;
            persistAnswers();
            renderQuestionPalette();
        });
        optionsContainer.appendChild(ta);
    } else if (qType === 'math') {
        const input = document.createElement('input');
        input.type = 'number';
        input.step = 'any';
        input.className = 'short-answer-input';
        input.placeholder = 'Enter numeric answer...';
        input.value = selectedAnswers[q.id] || '';
        input.addEventListener('input', function() {
            selectedAnswers[q.id] = this.value;
            persistAnswers();
            renderQuestionPalette();
        });
        optionsContainer.appendChild(input);
    } else if (qType === 'fill_blank') {
        const input = document.createElement('input');
        input.type = 'text';
        input.className = 'short-answer-input';
        input.placeholder = 'Fill in the blank...';
        input.value = selectedAnswers[q.id] || '';
        input.addEventListener('input', function() {
            selectedAnswers[q.id] = this.value;
            persistAnswers();
            renderQuestionPalette();
        });
        optionsContainer.appendChild(input);
    } else if (qType === 'multi_select') {
        const displayLetters = ['A', 'B', 'C', 'D'];
        const opts = shuffledOptionsMap[q.id] || [];
        const currentSet = new Set(String(selectedAnswers[q.id] || '').split(',').filter(Boolean));
        opts.forEach((opt, i) => {
            const displayLetter = displayLetters[i] || opt.origLetter;
            const label = document.createElement('label');
            const cb = document.createElement('input');
            cb.type = 'checkbox';
            cb.value = opt.origLetter;
            cb.checked = currentSet.has(opt.origLetter);
            cb.addEventListener('change', function() {
                if (this.checked) currentSet.add(this.value);
                else currentSet.delete(this.value);
                selectedAnswers[q.id] = [...currentSet].sort().join(',');
                persistAnswers();
                renderQuestionPalette();
            });
            label.appendChild(cb);
            label.appendChild(document.createTextNode(' ' + displayLetter + '. ' + opt.text));
            optionsContainer.appendChild(label);
        });
    } else {
        const displayLetters = ['A', 'B', 'C', 'D'];
        const opts = qType === 'true_false'
            ? [{ origLetter: 'A', text: 'True' }, { origLetter: 'B', text: 'False' }]
            : (shuffledOptionsMap[q.id] || [
                { origLetter: 'A', text: q.option_a },
                { origLetter: 'B', text: q.option_b },
                { origLetter: 'C', text: q.option_c },
                { origLetter: 'D', text: q.option_d }
            ].filter(o => o.text));
        opts.forEach((opt, i) => {
            const displayLetter = displayLetters[i] || opt.origLetter;
            const label = document.createElement('label');
            const radio = document.createElement('input');
            radio.type = 'radio';
            radio.name = 'question';
            radio.value = opt.origLetter;
            radio.checked = (selectedAnswers[q.id] === opt.origLetter);
            radio.addEventListener('change', function() {
                selectedAnswers[q.id] = this.value;
                persistAnswers();
                renderQuestionPalette();
            });
            label.appendChild(radio);
            label.appendChild(document.createTextNode(' ' + displayLetter + '. ' + opt.text));
            optionsContainer.appendChild(label);
        });
    }

    // Navigation buttons
    const fbBox = document.getElementById('instantFeedbackBox');
    if (fbBox) fbBox.className = 'instant-feedback hidden';
    document.getElementById('prevBtn').style.display = (index === 0) ? 'none' : 'inline-block';
    document.getElementById('nextBtn').style.display = (index === questions.length - 1) ? 'none' : 'inline-block';
    document.getElementById('submitQuizBtn').style.display = (index === questions.length - 1) ? 'inline-block' : 'none';
    updateMarkButton();
    renderQuestionPalette();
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
    if (isSubmitting) return;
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
    isSubmitting = true;
    quizActive = false;
    const submitBtn = document.getElementById('submitQuizBtn');
    submitBtn.disabled = true;
    submitBtn.textContent = 'Submitting...';

    if (document.fullscreenElement && document.exitFullscreen) {
        document.exitFullscreen().catch(() => {});
    }

    // Calculate score (supports all question types + negative marking)
    let score = 0;
    let totalMarks = 0;
    const attemptAnswers = [];
    const negMarks = Math.max(0, Number(quizData.negative_marks) || 0);

    questions.forEach(q => {
        const qType = q.question_type || 'mcq';
        const selectedRaw = selectedAnswers[q.id];
        const selected = selectedRaw != null && String(selectedRaw).trim() !== '' ? String(selectedRaw).trim() : null;
        let isCorrect = false;
        if (selected !== null) {
            isCorrect = isAnswerCorrect(q, selected);
        }

        const qMarks = Number(q.marks) || 0;
        let marksAwarded = 0;
        if (isCorrect) {
            marksAwarded = qMarks;
            score += qMarks;
        } else if (selected !== null && negMarks > 0) {
            marksAwarded = -negMarks;
            score -= negMarks;
        }
        totalMarks += qMarks;
        attemptAnswers.push({
            attempt_id: attemptId,
            question_id: q.id,
            selected_answer: selected,
            is_correct: isCorrect,
            marks_awarded: marksAwarded
        });
    });

    score = Math.max(0, Math.round(score * 100) / 100);
    const percentage = totalMarks > 0 ? Math.round((score / totalMarks) * 100) : 0;

    if (questionTimerInterval) clearInterval(questionTimerInterval);
    if (quizData && currentUserId) {
        localStorage.removeItem(`quiz_autosave_${quizData.id}_${currentUserId}`);
    }

    // Update attempt record
    const { error: updateError } = await dbClient
        .from('quiz_attempts')
        .update({
            score: score,
            total_marks: totalMarks,
            percentage: percentage,
            tab_switch_count: violationCount,
            violation_log: violationLog,
            submitted_at: new Date().toISOString(),
            status: 'completed'
        })
        .eq('id', attemptId);

    if (updateError) {
        console.error('Failed to update attempt:', updateError);
        alert('Submission failed. Please contact support.');
        isSubmitting = false;
        submitBtn.disabled = false;
        submitBtn.textContent = 'Submit Quiz';
        return;
    }

    // Insert attempt answers
    const { error: ansError } = await dbClient
        .from('attempt_answers')
        .insert(attemptAnswers);

    if (ansError) {
        console.error('Failed to save answers:', ansError);
        // Attempt already updated, but we'll still redirect
    }

    // Redirect to result page
    window.location.href = `result.html?attempt=${attemptId}`;
}

function requestExamFullscreen() {
    const el = document.documentElement;
    if (el && el.requestFullscreen && !document.fullscreenElement) {
        el.requestFullscreen().catch(() => {});
    }
}

function updateViolationBadge() {
    const badge = document.getElementById('violationBadge');
    if (!badge) return;
    badge.textContent = `Warnings: ${violationCount} / ${MAX_VIOLATIONS}`;
    badge.classList.remove('warning', 'danger');
    if (violationCount >= MAX_VIOLATIONS) {
        badge.classList.add('danger');
    } else if (violationCount > 0) {
        badge.classList.add('warning');
    }
}

function recordViolation(reason = 'tab_switch') {
    if (!quizActive || isSubmitting) return;
    const now = Date.now();
    // Debounce simultaneous blur + visibilitychange + fullscreenchange for the same switch
    if (now - lastViolationAt < 1200) return;
    lastViolationAt = now;

    violationCount++;
    violationLog.push({ type: reason, at: new Date().toISOString() });
    updateViolationBadge();

    if (violationCount >= MAX_VIOLATIONS) {
        alert(`Security limit reached (${MAX_VIOLATIONS} violations: ${reason}). Your quiz is being submitted automatically.`);
        submitQuiz(true);
    } else {
        alert(`Security Warning ${violationCount}/${MAX_VIOLATIONS} (${reason.replace('_', ' ')}): Please stay in fullscreen on this exam tab. At ${MAX_VIOLATIONS} warnings, your quiz will be auto-submitted.`);
    }
}

function attachExamWatermark() {
    if (document.getElementById('examWatermark')) return;
    const wm = document.createElement('div');
    wm.id = 'examWatermark';
    wm.className = 'exam-watermark no-print';
    const label = `${currentUserId ? currentUserId.slice(0, 8).toUpperCase() : 'STUDENT'} · ${new Date().toLocaleDateString()}`;
    for (let i = 0; i < 12; i++) {
        const s = document.createElement('span');
        s.textContent = label;
        wm.appendChild(s);
    }
    document.body.appendChild(wm);
}

function enableExamProtection(container) {
    if (!container || container.dataset.protected === 'true') return;
    container.dataset.protected = 'true';
    container.classList.add('quiz-protected');
    attachExamWatermark();

    ['copy', 'cut', 'paste', 'contextmenu', 'selectstart', 'dragstart', 'drop'].forEach(evt => {
        container.addEventListener(evt, e => e.preventDefault());
    });

    // Warn before accidental reload or closing exam tab
    window.addEventListener('beforeunload', e => {
        if (!quizActive || isSubmitting) return;
        e.preventDefault();
        e.returnValue = '';
    });

    document.addEventListener('keydown', function(e) {
        if (!quizActive || isSubmitting) return;
        const key = e.key.toLowerCase();
        if (e.key === 'PrintScreen' || e.key === 'F12') {
            e.preventDefault();
            if (navigator.clipboard && navigator.clipboard.writeText) {
                navigator.clipboard.writeText('').catch(() => {});
            }
            recordViolation(e.key === 'PrintScreen' ? 'screenshot_key' : 'devtools_key');
            return;
        }
        if ((e.ctrlKey || e.metaKey) && ['c', 'v', 'x', 'a', 'p', 's', 'u'].includes(key)) {
            e.preventDefault();
        }
        if ((e.ctrlKey || e.metaKey) && e.shiftKey && ['i', 'j', 'c', 's'].includes(key)) {
            e.preventDefault();
            recordViolation('devtools_shortcut');
        }
    });

    // Docked DevTools resize detection heuristic
    setInterval(() => {
        if (!quizActive || isSubmitting) return;
        const widthDiff = window.outerWidth - window.innerWidth;
        const heightDiff = window.outerHeight - window.innerHeight;
        if (widthDiff > 180 || heightDiff > 180) {
            recordViolation('devtools_detected');
        }
    }, 3000);

    window.addEventListener('blur', () => {
        if (!quizActive) return;
        container.classList.add('quiz-blurred');
        recordViolation('window_blur');
    });
    window.addEventListener('focus', () => container.classList.remove('quiz-blurred'));
    document.addEventListener('visibilitychange', () => {
        if (document.hidden) {
            if (!quizActive) return;
            container.classList.add('quiz-blurred');
            recordViolation('tab_switch');
        } else {
            container.classList.remove('quiz-blurred');
        }
    });

    // Fullscreen exit warning + re-enter button + count violation
    const fsWarning = document.getElementById('fullscreenWarning');
    const reenterBtn = document.getElementById('reenterFullscreenBtn');
    if (reenterBtn) {
        reenterBtn.addEventListener('click', () => requestExamFullscreen());
    }
    document.addEventListener('fullscreenchange', () => {
        if (!fsWarning) return;
        if (quizActive && !document.fullscreenElement) {
            fsWarning.classList.remove('hidden');
            recordViolation('fullscreen_exit');
        } else {
            fsWarning.classList.add('hidden');
        }
    });
}