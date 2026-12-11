# Online Quiz Platform

A modern, responsive Online Quiz Platform built with **HTML5, CSS3 (60-30-10 Light/Dark Design System), Vanilla JavaScript, and Firebase (Auth + Cloud Firestore)** with automatic **LocalStorage Demo Mode** fallback.

## Features

### Staff (Admin)
- **Quiz Management:** Create, edit, duplicate, publish/unpublish, delete quizzes; toggle `allow_retake`; configure `quiz_mode` (`test` / `practice`), `negative_marks`, `category`, `start_time` / `end_time`, and auto-generated 6-digit `quiz_code`.
- **Templates & Generator:** 1-click starter templates (`Web Dev Basics`, `JS Mixed Format`, `General Science`) and a **Smart Text-to-Quiz Generator** (`Q: / A) / B) / C) / D) / Answer:` format).
- **Question Bank:** Supports `mcq`, `true_false`, `multi_select`, and `short_answer` with `difficulty`, `code_snippet`, `image_url`, `explanation`, and **Bulk CSV/JSON Import** (samples in `demo-quizzes/`).
- **Live Host Mode:** Display a 6-digit PIN, step through questions live, and refresh the live leaderboard (`admin/live-host.html`).
- **Analytics & Reports:** Dashboard bar charts (Pass/Fail, Avg/High/Low per quiz), student search & performance profile modal, tab-switch violation tracking, and **Export CSV**.

### Student
- **Dashboard:** Personal stats (`Quizzes Taken`, `Avg`, `Best`, `Pass Rate`), achievement badges, **Join by 6-Digit Quiz Code**, search & topic filter, status badges, and **Edit Profile** modal.
- **Exam Engine:** Question & option shuffle, Question Palette (`Answered` / `Review` / `Pending`), per-question timer, auto-save/restore (`localStorage`), negative marking, Practice Mode instant feedback (`Check Answer`, streak counter, Web Audio chime), and Read-Aloud (`speechSynthesis`).
- **Security & Proctoring (Test Mode):** Fullscreen mode with exit warning, copy/cut/paste/right-click/shortcut blocking, screenshot focus-blur, and 3-strike tab-switch auto-submit.
- **Results:** Animated Top-3 Podium, confetti on pass, Top-10 Leaderboard with rank, **PASS/FAIL** badge, detailed answer explanations, branded certificate (`CERT-XXXXXXXX`), and **Print / Save PDF**.

### Technical
- **Minimalist 60-30-10 UI** with persistent Light/Dark mode and toast notifications.
- **AJAX JSON Helper:** `js/ajax.js` (`XMLHttpRequest` + `fetchJSON`).
- **Security Rules:** `firestore.rules` ready to publish in Firebase Console.

## Setup

### 1. Local Development
1. Copy `.env.example` to `.env` and fill in your Firebase Web App config.
2. Run `node scripts/sync-env.js` to generate `js/config.js`.
3. Serve the folder with VS Code Live Server (or `python -m http.server 5500`) and open `index.html`.
   *(If `js/config.js` has placeholders, the app runs in Local Demo Mode automatically with `admin@quiz.com` / `admin123` and `student@quiz.com` / `student123`.)*

### 2. Firebase Configuration
1. Enable **Authentication → Email/Password** in Firebase Console.
2. Create **Cloud Firestore Database**.
3. Publish the rules from `firestore.rules` in **Firestore → Rules**.

### 3. Vercel Deployment
1. Push to GitHub (`.env` and `js/config.js` are git-ignored).
2. Import the repo in Vercel:
   - **Framework Preset:** `Other`
   - **Build Command:** `npm run build`
   - **Output Directory:** `.`
3. Add all `FIREBASE_*` variables from `.env.example` under **Environment Variables**.
4. Add your Vercel domain to **Firebase Console → Authentication → Settings → Authorized domains**.
