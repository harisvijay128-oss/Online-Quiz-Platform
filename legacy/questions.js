/*
=====================================================
ONLINE QUIZ APPLICATION
DEFAULT QUESTION BANK
=====================================================

Qualification
    |
    |--- School
    |       |--- English
    |       |--- Maths
    |       |--- General Knowledge
    |
    |--- College
            |--- English
            |--- Statistics
            |--- Computer

answer = zero-based option number
=====================================================
*/

const QUESTION_BANK = {

    school: {

        english: [

            {
                question: "Choose the correct spelling.",
                options: [
                    "Definately",
                    "Definitely",
                    "Definetely",
                    "Definitly"
                ],
                answer: 1
            },

            {
                question: "What is the opposite of 'Hot'?",
                options: [
                    "Warm",
                    "Cold",
                    "Heat",
                    "Fire"
                ],
                answer: 1
            },

            {
                question: "Choose the correct sentence.",
                options: [
                    "She go to school.",
                    "She going to school.",
                    "She goes to school.",
                    "She gone to school."
                ],
                answer: 2
            },

            {
                question: "Which word is a noun?",
                options: [
                    "Run",
                    "Beautiful",
                    "School",
                    "Quickly"
                ],
                answer: 2
            },

            {
                question: "What is the synonym of 'Happy'?",
                options: [
                    "Sad",
                    "Angry",
                    "Joyful",
                    "Tired"
                ],
                answer: 2
            },

            {
                question: "Which sentence uses a question mark correctly?",
                options: [
                    "Where are you going.",
                    "Where are you going?",
                    "Where are you going!",
                    "Where are you going,"
                ],
                answer: 1
            }

        ],

        maths: [

            {
                question: "What is 12 + 8?",
                options: [
                    "18",
                    "19",
                    "20",
                    "22"
                ],
                answer: 2
            },

            {
                question: "What is 15 × 4?",
                options: [
                    "50",
                    "60",
                    "70",
                    "80"
                ],
                answer: 1
            },

            {
                question: "What is 100 ÷ 5?",
                options: [
                    "10",
                    "15",
                    "20",
                    "25"
                ],
                answer: 2
            },

            {
                question: "What is the square of 9?",
                options: [
                    "18",
                    "27",
                    "72",
                    "81"
                ],
                answer: 3
            },

            {
                question: "What is 25% of 200?",
                options: [
                    "25",
                    "40",
                    "50",
                    "75"
                ],
                answer: 2
            },

            {
                question: "If x = 5, what is 2x + 3?",
                options: [
                    "10",
                    "11",
                    "13",
                    "15"
                ],
                answer: 2
            }

        ],

        gk: [

            {
                question: "What is the capital of India?",
                options: [
                    "Mumbai",
                    "Chennai",
                    "New Delhi",
                    "Kolkata"
                ],
                answer: 2
            },

            {
                question: "Which planet is known as the Red Planet?",
                options: [
                    "Earth",
                    "Mars",
                    "Jupiter",
                    "Venus"
                ],
                answer: 1
            },

            {
                question: "Which is the largest ocean in the world?",
                options: [
                    "Atlantic Ocean",
                    "Indian Ocean",
                    "Pacific Ocean",
                    "Arctic Ocean"
                ],
                answer: 2
            },

            {
                question: "How many days are there in a leap year?",
                options: [
                    "364",
                    "365",
                    "366",
                    "367"
                ],
                answer: 2
            },

            {
                question: "Which animal is known as the King of the Jungle?",
                options: [
                    "Tiger",
                    "Lion",
                    "Elephant",
                    "Leopard"
                ],
                answer: 1
            },

            {
                question: "Which is the national bird of India?",
                options: [
                    "Parrot",
                    "Sparrow",
                    "Peacock",
                    "Eagle"
                ],
                answer: 2
            }

        ]

    },

    college: {

        english: [

            {
                question: "Choose the correct passive voice: 'They completed the project.'",
                options: [
                    "The project was completed by them.",
                    "The project is completed by them.",
                    "The project completed them.",
                    "The project has complete by them."
                ],
                answer: 0
            },

            {
                question: "Choose the synonym of 'Abundant'.",
                options: [
                    "Rare",
                    "Plentiful",
                    "Small",
                    "Weak"
                ],
                answer: 1
            },

            {
                question: "Choose the correct sentence.",
                options: [
                    "He have completed the work.",
                    "He has completed the work.",
                    "He having completed the work.",
                    "He complete the work."
                ],
                answer: 1
            },

            {
                question: "What is the antonym of 'Ancient'?",
                options: [
                    "Old",
                    "Historic",
                    "Modern",
                    "Traditional"
                ],
                answer: 2
            },

            {
                question: "Which word is an adjective?",
                options: [
                    "Quickly",
                    "Beautiful",
                    "Run",
                    "Happiness"
                ],
                answer: 1
            },

            {
                question: "Choose the correct meaning of 'Ubiquitous'.",
                options: [
                    "Present everywhere",
                    "Very expensive",
                    "Very old",
                    "Rarely available"
                ],
                answer: 0
            }

        ],

        statistics: [

            {
                question: "What is the mean of 2, 4, 6, 8?",
                options: [
                    "4",
                    "5",
                    "6",
                    "8"
                ],
                answer: 1
            },

            {
                question: "Which measure represents the most frequently occurring value?",
                options: [
                    "Mean",
                    "Median",
                    "Mode",
                    "Range"
                ],
                answer: 2
            },

            {
                question: "What is the median of 2, 4, 6, 8, 10?",
                options: [
                    "4",
                    "5",
                    "6",
                    "8"
                ],
                answer: 2
            },

            {
                question: "What is the range of 10, 20, 30, 40?",
                options: [
                    "20",
                    "30",
                    "40",
                    "50"
                ],
                answer: 1
            },

            {
                question: "If P(A) = 0.5, what is the probability of not A?",
                options: [
                    "0.25",
                    "0.5",
                    "1",
                    "1.5"
                ],
                answer: 1
            },

            {
                question: "What is the mean of 10, 20 and 30?",
                options: [
                    "15",
                    "20",
                    "25",
                    "30"
                ],
                answer: 1
            }

        ],

        computer: [

            {
                question: "Which one is a programming language?",
                options: [
                    "HTML",
                    "CSS",
                    "Python",
                    "HTTP"
                ],
                answer: 2
            },

            {
                question: "What does CPU stand for?",
                options: [
                    "Central Process Unit",
                    "Central Processing Unit",
                    "Computer Processing Unit",
                    "Central Program Unit"
                ],
                answer: 1
            },

            {
                question: "Which language is mainly used to style web pages?",
                options: [
                    "HTML",
                    "CSS",
                    "SQL",
                    "Python"
                ],
                answer: 1
            },

            {
                question: "Which data structure follows FIFO?",
                options: [
                    "Stack",
                    "Queue",
                    "Tree",
                    "Graph"
                ],
                answer: 1
            },

            {
                question: "What does SQL stand for?",
                options: [
                    "Structured Query Language",
                    "Simple Query Language",
                    "System Query Language",
                    "Sequential Query Logic"
                ],
                answer: 0
            },

            {
                question: "Which technology is used to create the structure of a web page?",
                options: [
                    "CSS",
                    "JavaScript",
                    "HTML",
                    "SQL"
                ],
                answer: 2
            }

        ]

    }

};


/*
-----------------------------------------------------
SUBJECT DISPLAY NAMES
-----------------------------------------------------
*/

const SUBJECT_NAMES = {

    english: "English",

    maths: "Mathematics",

    gk: "General Knowledge",

    statistics: "Statistics",

    computer: "Computer Science"

};


/*
-----------------------------------------------------
QUALIFICATION SUBJECTS
-----------------------------------------------------
*/

const QUALIFICATION_SUBJECTS = {

    school: [
        "english",
        "maths",
        "gk"
    ],

    college: [
        "english",
        "statistics",
        "computer"
    ]

};