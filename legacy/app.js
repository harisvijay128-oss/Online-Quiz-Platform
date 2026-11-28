/*
=====================================================
ONLINE QUIZ APPLICATION
MAIN JAVASCRIPT
=====================================================
Frontend only
Storage:
    sessionStorage = current user/session
    localStorage   = all completed users/results
=====================================================
*/


/* =====================================================
   STORAGE KEYS
===================================================== */

const STORAGE_USERS = "online_quiz_users";

const STORAGE_CURRENT_USER = "online_quiz_current_user";

const STORAGE_CURRENT_QUIZ = "online_quiz_current_quiz";

const STORAGE_ADMIN = "online_quiz_admin";


/* =====================================================
   HELPER FUNCTIONS
===================================================== */

function getUsers() {

    try {

        return JSON.parse(
            localStorage.getItem(STORAGE_USERS)
        ) || [];

    } catch (error) {

        return [];

    }

}


function saveUsers(users) {

    localStorage.setItem(
        STORAGE_USERS,
        JSON.stringify(users)
    );

}


function getCurrentUser() {

    try {

        return JSON.parse(
            sessionStorage.getItem(
                STORAGE_CURRENT_USER
            )
        );

    } catch (error) {

        return null;

    }

}


function saveCurrentUser(user) {

    sessionStorage.setItem(
        STORAGE_CURRENT_USER,
        JSON.stringify(user)
    );

}


function getCurrentQuiz() {

    try {

        return JSON.parse(
            sessionStorage.getItem(
                STORAGE_CURRENT_QUIZ
            )
        );

    } catch (error) {

        return null;

    }

}


function saveCurrentQuiz(quiz) {

    sessionStorage.setItem(
        STORAGE_CURRENT_QUIZ,
        JSON.stringify(quiz)
    );

}


function clearQuizSession() {

    sessionStorage.removeItem(
        STORAGE_CURRENT_USER
    );

    sessionStorage.removeItem(
        STORAGE_CURRENT_QUIZ
    );

}


/* =====================================================
   PAGE DETECTION
===================================================== */

const currentPage =
    window.location.pathname
        .split("/")
        .pop();


/* =====================================================
   USER INFORMATION PAGE
===================================================== */

if (
    currentPage === "" ||
    currentPage === "index.html"
) {

    const userForm =
        document.getElementById("userForm");


    if (userForm) {

        userForm.addEventListener(
            "submit",
            function (event) {

                event.preventDefault();


                const name =
                    document
                        .getElementById("name")
                        .value
                        .trim();


                const age =
                    Number(
                        document
                            .getElementById("age")
                            .value
                    );


                const qualification =
                    document
                        .getElementById("qualification")
                        .value;


                const email =
                    document
                        .getElementById("email")
                        .value
                        .trim()
                        .toLowerCase();


                if (!name) {

                    alert("Please enter your name.");

                    return;

                }


                if (
                    !age ||
                    age < 5 ||
                    age > 100
                ) {

                    alert(
                        "Please enter a valid age."
                    );

                    return;

                }


                if (!qualification) {

                    alert(
                        "Please select your qualification."
                    );

                    return;

                }


                if (!email) {

                    alert(
                        "Please enter your email."
                    );

                    return;

                }


                const emailPattern =
                    /^[^\s@]+@[^\s@]+\.[^\s@]+$/;


                if (
                    !emailPattern.test(email)
                ) {

                    alert(
                        "Please enter a valid email."
                    );

                    return;

                }


                /*
                -----------------------------------------
                Create temporary user
                -----------------------------------------
                */

                const user = {

                    id:
                        Date.now().toString(),

                    name,

                    age,

                    qualification,

                    email

                };


                saveCurrentUser(user);


                /*
                -----------------------------------------
                Go to subject selection
                -----------------------------------------
                */

                window.location.href =
                    "subjects.html";

            }
        );

    }

}


/* =====================================================
   SUBJECT SELECTION PAGE
===================================================== */

if (
    currentPage === "subjects.html"
) {

    const user =
        getCurrentUser();


    if (!user) {

        alert(
            "User information not found."
        );

        window.location.href =
            "index.html";

    } else {

        const greeting =
            document.getElementById(
                "userGreeting"
            );


        if (greeting) {

            greeting.textContent =
                `Welcome ${user.name} • ${
                    user.qualification === "school"
                        ? "School"
                        : "College"
                }`;

        }


        const container =
            document.getElementById(
                "subjectContainer"
            );


        const subjects =
            QUALIFICATION_SUBJECTS[
                user.qualification
            ];


        if (!subjects) {

            alert(
                "Invalid qualification."
            );

            window.location.href =
                "index.html";

        } else {

            const icons = {

                english: "📖",

                maths: "➗",

                gk: "🌍",

                statistics: "📊",

                computer: "💻"

            };


            subjects.forEach(
                function (subject) {

                    const questions =
                        QUESTION_BANK[
                            user.qualification
                        ][subject];


                    const card =
                        document.createElement(
                            "div"
                        );


                    card.className =
                        "subject-card";


                    card.innerHTML = `

                        <div class="subject-icon">
                            ${icons[subject] || "📝"}
                        </div>

                        <h3>
                            ${
                                SUBJECT_NAMES[
                                    subject
                                ]
                            }
                        </h3>

                        <p>
                            ${
                                questions.length
                            } questions available
                        </p>

                    `;


                    card.addEventListener(
                        "click",
                        function () {

                            startSubjectQuiz(
                                subject
                            );

                        }
                    );


                    container.appendChild(
                        card
                    );

                }
            );

        }

    }

}


/* =====================================================
   START SUBJECT QUIZ
===================================================== */

function startSubjectQuiz(subject) {

    const user =
        getCurrentUser();


    if (!user) {

        alert(
            "User information not found."
        );

        window.location.href =
            "index.html";

        return;

    }


    const questions =
        QUESTION_BANK[
            user.qualification
        ][subject];


    if (
        !questions ||
        questions.length === 0
    ) {

        alert(
            "No questions available for this subject."
        );

        return;

    }


    /*
    -----------------------------------------
    Create quiz session
    -----------------------------------------
    */

    const quiz = {

        qualification:
            user.qualification,

        subject,

        currentQuestion: 0,

        answers:
            new Array(
                questions.length
            ).fill(null),

        startedAt:
            new Date().toISOString()

    };


    saveCurrentQuiz(quiz);


    window.location.href =
        "quiz.html";

}


/* =====================================================
   QUIZ PAGE
===================================================== */

if (
    currentPage === "quiz.html"
) {

    initializeQuiz();

}


function initializeQuiz() {

    const user =
        getCurrentUser();


    const quiz =
        getCurrentQuiz();


    if (!user || !quiz) {

        alert(
            "Quiz session not found."
        );

        window.location.href =
            "index.html";

        return;

    }


    const questions =
        QUESTION_BANK[
            quiz.qualification
        ][quiz.subject];


    if (
        !questions ||
        questions.length === 0
    ) {

        alert(
            "Quiz questions not found."
        );

        window.location.href =
            "subjects.html";

        return;

    }


    const quizTitle =
        document.getElementById(
            "quizTitle"
        );


    const quizUser =
        document.getElementById(
            "quizUser"
        );


    if (quizTitle) {

        quizTitle.textContent =
            `${SUBJECT_NAMES[quiz.subject]} Quiz`;

    }


    if (quizUser) {

        quizUser.textContent =
            `${user.name} • ${
                user.qualification === "school"
                    ? "School"
                    : "College"
            }`;

    }


    renderQuestion(
        questions
    );

}


/* =====================================================
   RENDER QUESTION
===================================================== */

function renderQuestion(questions) {

    const quiz =
        getCurrentQuiz();


    if (!quiz) return;


    const index =
        quiz.currentQuestion;


    const question =
        questions[index];


    const questionText =
        document.getElementById(
            "questionText"
        );


    const questionNumber =
        document.getElementById(
            "questionNumber"
        );


    const questionCounter =
        document.getElementById(
            "questionCounter"
        );


    const optionsContainer =
        document.getElementById(
            "optionsContainer"
        );


    const progressBar =
        document.getElementById(
            "progressBar"
        );


    const previousBtn =
        document.getElementById(
            "previousBtn"
        );


    const nextBtn =
        document.getElementById(
            "nextBtn"
        );


    const submitBtn =
        document.getElementById(
            "submitBtn"
        );


    if (!question) return;


    /*
    -----------------------------------------
    Question text
    -----------------------------------------
    */

    questionNumber.textContent =
        `Question ${index + 1}`;


    questionCounter.textContent =
        `${index + 1} / ${questions.length}`;


    questionText.textContent =
        question.question;


    /*
    -----------------------------------------
    Progress
    -----------------------------------------
    */

    const percentage =
        ((index + 1) /
            questions.length) *
        100;


    progressBar.style.width =
        `${percentage}%`;


    /*
    -----------------------------------------
    Options
    -----------------------------------------
    */

    optionsContainer.innerHTML = "";


    question.options.forEach(
        function (option, optionIndex) {

            const optionElement =
                document.createElement(
                    "div"
                );


            optionElement.className =
                "option";


            if (
                quiz.answers[index] ===
                optionIndex
            ) {

                optionElement.classList.add(
                    "selected"
                );

            }


            const letter =
                String.fromCharCode(
                    65 + optionIndex
                );


            optionElement.innerHTML = `

                <span class="option-letter">
                    ${letter}
                </span>

                <span>
                    ${escapeHTML(option)}
                </span>

            `;


            optionElement.addEventListener(
                "click",
                function () {

                    quiz.answers[index] =
                        optionIndex;


                    saveCurrentQuiz(
                        quiz
                    );


                    renderQuestion(
                        questions
                    );

                }
            );


            optionsContainer.appendChild(
                optionElement
            );

        }
    );


    /*
    -----------------------------------------
    Previous button
    -----------------------------------------
    */

    previousBtn.disabled =
        index === 0;


    previousBtn.style.opacity =
        index === 0 ? "0.5" : "1";


    /*
    -----------------------------------------
    Next / Submit
    -----------------------------------------
    */

    if (
        index ===
        questions.length - 1
    ) {

        nextBtn.classList.add(
            "hidden"
        );

        submitBtn.classList.remove(
            "hidden"
        );

    } else {

        nextBtn.classList.remove(
            "hidden"
        );

        submitBtn.classList.add(
            "hidden"
        );

    }


    /*
    -----------------------------------------
    Previous
    -----------------------------------------
    */

    previousBtn.onclick =
        function () {

            if (index > 0) {

                quiz.currentQuestion--;

                saveCurrentQuiz(
                    quiz
                );

                renderQuestion(
                    questions
                );

            }

        };


    /*
    -----------------------------------------
    Next
    -----------------------------------------
    */

    nextBtn.onclick =
        function () {

            if (
                quiz.answers[index] ===
                null
            ) {

                alert(
                    "Please select an answer before continuing."
                );

                return;

            }


            if (
                index <
                questions.length - 1
            ) {

                quiz.currentQuestion++;

                saveCurrentQuiz(
                    quiz
                );

                renderQuestion(
                    questions
                );

            }

        };


    /*
    -----------------------------------------
    Submit
    -----------------------------------------
    */

    submitBtn.onclick =
        function () {

            submitQuiz(
                questions
            );

        };

}


/* =====================================================
   SUBMIT QUIZ
===================================================== */

function submitQuiz(questions) {

    const user =
        getCurrentUser();


    const quiz =
        getCurrentQuiz();


    if (!user || !quiz) {

        alert(
            "Quiz session expired."
        );

        window.location.href =
            "index.html";

        return;

    }


    const unanswered =
        quiz.answers.filter(
            answer =>
                answer === null
        ).length;


    if (unanswered > 0) {

        const confirmSubmit =
            confirm(
                `You have ${unanswered} unanswered question(s). Do you want to submit anyway?`
            );


        if (!confirmSubmit) {

            return;

        }

    }


    let correct = 0;


    const details =
        questions.map(
            function (question, index) {

                const selectedAnswer =
                    quiz.answers[index];


                const isCorrect =
                    selectedAnswer ===
                    question.answer;


                if (isCorrect) {

                    correct++;

                }


                return {

                    question:
                        question.question,

                    options:
                        question.options,

                    selectedAnswer,

                    correctAnswer:
                        question.answer,

                    isCorrect

                };

            }
        );


    const result = {

        id:
            Date.now().toString(),

        subject:
            quiz.subject,

        qualification:
            quiz.qualification,

        score:
            correct,

        total:
            questions.length,

        percentage:
            Math.round(
                (correct /
                    questions.length) *
                100
            ),

        date:
            new Date().toISOString(),

        details

    };


    /*
    -----------------------------------------
    Save user + result
    -----------------------------------------
    */

    const users =
        getUsers();


    /*
    Find existing user by ID.
    -----------------------------------------
    */

    let userRecord =
        users.find(
            item =>
                item.id === user.id
        );


    if (!userRecord) {

        userRecord = {

            id: user.id,

            name: user.name,

            age: user.age,

            qualification:
                user.qualification,

            email: user.email,

            results: []

        };


        users.push(
            userRecord
        );

    }


    /*
    Save this quiz result.
    -----------------------------------------
    */

    userRecord.results.push(
        result
    );


    saveUsers(
        users
    );


    /*
    -----------------------------------------
    Save result for current scorecard.
    -----------------------------------------
    */

    sessionStorage.setItem(
        "online_quiz_last_result",
        JSON.stringify(result)
    );


    /*
    -----------------------------------------
    Clear current quiz only.
    Keep user information.
    -----------------------------------------
    */

    sessionStorage.removeItem(
        STORAGE_CURRENT_QUIZ
    );


    window.location.href =
        "scorecard.html";

}


/* =====================================================
   SCORECARD PAGE
===================================================== */

if (
    currentPage === "scorecard.html"
) {

    initializeScorecard();

}


function initializeScorecard() {

    const user =
        getCurrentUser();


    let result;


    try {

        result =
            JSON.parse(
                sessionStorage.getItem(
                    "online_quiz_last_result"
                )
            );

    } catch (error) {

        result = null;

    }


    if (!user || !result) {

        alert(
            "Scorecard information not found."
        );

        window.location.href =
            "index.html";

        return;

    }


    const summary =
        document.getElementById(
            "scoreSummary"
        );


    const review =
        document.getElementById(
            "answerReview"
        );


    /*
    -----------------------------------------
    Summary
    -----------------------------------------
    */

    summary.innerHTML = `

        <div class="score-summary">

            <div class="summary-item">

                <span>Name</span>

                <strong>
                    ${escapeHTML(user.name)}
                </strong>

            </div>

            <div class="summary-item">

                <span>Subject</span>

                <strong>
                    ${
                        SUBJECT_NAMES[
                            result.subject
                        ]
                    }
                </strong>

            </div>

            <div class="summary-item">

                <span>Score</span>

                <strong>
                    ${result.score} / ${result.total}
                </strong>

            </div>

            <div class="summary-item">

                <span>Percentage</span>

                <strong>
                    ${result.percentage}%
                </strong>

            </div>

        </div>

    `;


    /*
    -----------------------------------------
    Answer Review
    -----------------------------------------
    */

    review.innerHTML = "";


    result.details.forEach(
        function (item, index) {

            const element =
                document.createElement(
                    "div"
                );


            element.className =
                "review-item";


            const selectedText =
                item.selectedAnswer === null
                    ? "Not answered"
                    : item.options[
                        item.selectedAnswer
                    ];


            const correctText =
                item.options[
                    item.correctAnswer
                ];


            element.innerHTML = `

                <div class="review-question">

                    ${index + 1}.
                    ${escapeHTML(
                        item.question
                    )}

                </div>

                <div class="review-answer">

                    Your answer:
                    <strong>
                        ${escapeHTML(
                            selectedText
                        )}
                    </strong>

                </div>

                <div class="review-answer">

                    Correct answer:
                    <strong>
                        ${escapeHTML(
                            correctText
                        )}
                    </strong>

                </div>

                <div class="review-answer ${
                    item.isCorrect
                        ? "correct"
                        : "incorrect"
                }">

                    ${
                        item.isCorrect
                            ? "✓ Correct"
                            : "✗ Incorrect"
                    }

                </div>

            `;


            review.appendChild(
                element
            );

        }
    );


    /*
    -----------------------------------------
    Buttons
    -----------------------------------------
    */

    document
        .getElementById(
            "anotherQuizBtn"
        )
        .addEventListener(
            "click",
            function () {

                window.location.href =
                    "subjects.html";

            }
        );


    document
        .getElementById(
            "homeBtn"
        )
        .addEventListener(
            "click",
            function () {

                clearQuizSession();

                sessionStorage.removeItem(
                    "online_quiz_last_result"
                );

                window.location.href =
                    "index.html";

            }
        );

}


/* =====================================================
   ADMIN LOGIN
===================================================== */

if (
    currentPage ===
    "admin-login.html"
) {

    const adminForm =
        document.getElementById(
            "adminLoginForm"
        );


    if (adminForm) {

        adminForm.addEventListener(
            "submit",
            function (event) {

                event.preventDefault();


                const username =
                    document
                        .getElementById(
                            "adminUsername"
                        )
                        .value
                        .trim();


                const password =
                    document
                        .getElementById(
                            "adminPassword"
                        )
                        .value;


                const error =
                    document.getElementById(
                        "adminError"
                    );


                /*
                -----------------------------------------
                Frontend-only credentials
                -----------------------------------------
                */

                if (
                    username === "admin" &&
                    password === "admin123"
                ) {

                    sessionStorage.setItem(
                        STORAGE_ADMIN,
                        "true"
                    );


                    window.location.href =
                        "admin.html";

                } else {

                    error.textContent =
                        "Invalid username or password.";

                }

            }
        );

    }

}


/* =====================================================
   ADMIN DASHBOARD
===================================================== */

if (
    currentPage === "admin.html"
) {

    const adminLoggedIn =
        sessionStorage.getItem(
            STORAGE_ADMIN
        );


    if (
        adminLoggedIn !== "true"
    ) {

        alert(
            "Please login as admin."
        );

        window.location.href =
            "admin-login.html";

    } else {

        initializeAdminDashboard();

    }

}


/* =====================================================
   ADMIN DASHBOARD INITIALIZATION
===================================================== */

function initializeAdminDashboard() {

    loadAdminStatistics();

    loadUsersTable();


    /*
    -----------------------------------------
    Logout
    -----------------------------------------
    */

    const logoutBtn =
        document.getElementById(
            "adminLogoutBtn"
        );


    logoutBtn.addEventListener(
        "click",
        function () {

            sessionStorage.removeItem(
                STORAGE_ADMIN
            );

            window.location.href =
                "admin-login.html";

        }
    );


    /*
    -----------------------------------------
    Clear all data
    -----------------------------------------
    */

    const clearBtn =
        document.getElementById(
            "clearDataBtn"
        );


    clearBtn.addEventListener(
        "click",
        function () {

            const users =
                getUsers();


            if (users.length === 0) {

                alert(
                    "There is no data to clear."
                );

                return;

            }


            const confirmed =
                confirm(
                    "Are you sure you want to delete all user and quiz result data?"
                );


            if (!confirmed) {

                return;

            }


            localStorage.removeItem(
                STORAGE_USERS
            );


            loadAdminStatistics();

            loadUsersTable();


            alert(
                "All user data has been cleared."
            );

        }
    );


    /*
    -----------------------------------------
    Modal close
    -----------------------------------------
    */

    document
        .getElementById(
            "closeModal"
        )
        .addEventListener(
            "click",
            closeUserModal
        );


    document
        .getElementById(
            "userModal"
        )
        .addEventListener(
            "click",
            function (event) {

                if (
                    event.target ===
                    this
                ) {

                    closeUserModal();

                }

            }
        );

}


/* =====================================================
   ADMIN STATISTICS
===================================================== */

function loadAdminStatistics() {

    const users =
        getUsers();


    let totalAttempts = 0;

    let schoolUsers = 0;

    let collegeUsers = 0;


    users.forEach(
        function (user) {

            totalAttempts +=
                user.results.length;


            if (
                user.qualification ===
                "school"
            ) {

                schoolUsers++;

            }


            if (
                user.qualification ===
                "college"
            ) {

                collegeUsers++;

            }

        }
    );


    document.getElementById(
        "totalUsers"
    ).textContent =
        users.length;


    document.getElementById(
        "totalAttempts"
    ).textContent =
        totalAttempts;


    document.getElementById(
        "schoolUsers"
    ).textContent =
        schoolUsers;


    document.getElementById(
        "collegeUsers"
    ).textContent =
        collegeUsers;

}


/* =====================================================
   ADMIN USERS TABLE
===================================================== */

function loadUsersTable() {

    const users =
        getUsers();


    const tbody =
        document.getElementById(
            "usersTableBody"
        );


    const noUsers =
        document.getElementById(
            "noUsers"
        );


    tbody.innerHTML = "";


    if (
        users.length === 0
    ) {

        noUsers.classList.remove(
            "hidden"
        );

        return;

    }


    noUsers.classList.add(
        "hidden"
    );


    users.forEach(
        function (user, index) {

            const row =
                document.createElement(
                    "tr"
                );


            const qualification =
                user.qualification ===
                "school"
                    ? "School"
                    : "College";


            row.innerHTML = `

                <td>
                    ${index + 1}
                </td>

                <td>
                    <strong>
                        ${escapeHTML(
                            user.name
                        )}
                    </strong>
                </td>

                <td>
                    ${user.age}
                </td>

                <td>
                    ${qualification}
                </td>

                <td>
                    ${escapeHTML(
                        user.email
                    )}
                </td>

                <td>
                    ${user.results.length}
                </td>

                <td>

                    <button
                        class="view-btn"
                        onclick="viewUser('${user.id}')"
                    >
                        View
                    </button>

                </td>

            `;


            tbody.appendChild(
                row
            );

        }
    );

}


/* =====================================================
   ADMIN VIEW USER
===================================================== */

function viewUser(userId) {

    const users =
        getUsers();


    const user =
        users.find(
            item =>
                item.id === userId
        );


    if (!user) {

        alert(
            "User not found."
        );

        return;

    }


    const modal =
        document.getElementById(
            "userModal"
        );


    const modalTitle =
        document.getElementById(
            "modalTitle"
        );


    const modalBody =
        document.getElementById(
            "modalBody"
        );


    modalTitle.textContent =
        `${user.name} - Details`;


    let resultsHTML = "";


    if (
        user.results.length === 0
    ) {

        resultsHTML = `

            <div class="empty-state">

                <div>📝</div>

                <h3>
                    No quiz attempts
                </h3>

            </div>

        `;

    } else {

        user.results
            .slice()
            .reverse()
            .forEach(
                function (result, index) {

                    const date =
                        new Date(
                            result.date
                        )
                            .toLocaleString();


                    resultsHTML += `

                        <div class="result-row">

                            <div
                                class="result-row-header"
                            >

                                <strong>
                                    ${
                                        SUBJECT_NAMES[
                                            result.subject
                                        ]
                                    }
                                </strong>

                                <span
                                    class="result-score"
                                >
                                    ${result.score}
                                    /
                                    ${result.total}
                                    (${result.percentage}%)
                                </span>

                            </div>

                            <p
                                style="
                                    margin-top:8px;
                                    color:#667085;
                                    font-size:13px;
                                "
                            >
                                Attempt ${
                                    user.results.length -
                                    index
                                }
                                • ${date}
                            </p>

                            <div
                                style="
                                    margin-top:15px;
                                "
                            >

                                ${renderAdminAnswers(
                                    result
                                )}

                            </div>

                        </div>

                    `;

                }
            );

    }


    modalBody.innerHTML = `

        <div class="user-details">

            <div class="detail-box">

                <span>Name</span>

                <strong>
                    ${escapeHTML(
                        user.name
                    )}
                </strong>

            </div>

            <div class="detail-box">

                <span>Age</span>

                <strong>
                    ${user.age}
                </strong>

            </div>

            <div class="detail-box">

                <span>Qualification</span>

                <strong>
                    ${
                        user.qualification ===
                        "school"
                            ? "School"
                            : "College"
                    }
                </strong>

            </div>

            <div class="detail-box">

                <span>Email</span>

                <strong>
                    ${escapeHTML(
                        user.email
                    )}
                </strong>

            </div>

        </div>

        <h3 style="margin-bottom:15px;">
            Quiz Scorecards
        </h3>

        ${resultsHTML}

    `;


    modal.classList.remove(
        "hidden"
    );

}


/* =====================================================
   ADMIN ANSWER REVIEW
===================================================== */

function renderAdminAnswers(result) {

    return result.details
        .map(
            function (item, index) {

                const selected =
                    item.selectedAnswer ===
                    null
                        ? "Not answered"
                        : item.options[
                            item.selectedAnswer
                        ];


                const correct =
                    item.options[
                        item.correctAnswer
                    ];


                return `

                    <div
                        style="
                            padding:10px;
                            margin-bottom:8px;
                            background:#f8fafc;
                            border-radius:8px;
                            font-size:13px;
                        "
                    >

                        <strong>
                            ${index + 1}.
                            ${escapeHTML(
                                item.question
                            )}
                        </strong>

                        <div
                            style="
                                margin-top:5px;
                            "
                        >

                            User:
                            ${escapeHTML(
                                selected
                            )}

                        </div>

                        <div
                            style="
                                margin-top:3px;
                                color:#16a34a;
                            "
                        >

                            Correct:
                            ${escapeHTML(
                                correct
                            )}

                        </div>

                    </div>

                `;

            }
        )
        .join("");

}


/* =====================================================
   CLOSE MODAL
===================================================== */

function closeUserModal() {

    const modal =
        document.getElementById(
            "userModal"
        );


    modal.classList.add(
        "hidden"
    );

}


/* =====================================================
   HTML ESCAPE
===================================================== */

function escapeHTML(value) {

    if (
        value === null ||
        value === undefined
    ) {

        return "";

    }


    return String(value)
        .replace(
            /&/g,
            "&amp;"
        )
        .replace(
            /</g,
            "&lt;"
        )
        .replace(
            />/g,
            "&gt;"
        )
        .replace(
            /"/g,
            "&quot;"
        )
        .replace(
            /'/g,
            "&#039;"
        );

}