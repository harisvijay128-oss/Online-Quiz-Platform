# Online Quiz Application

A complete, production-style online quiz platform built with HTML, CSS, Vanilla JavaScript, and Supabase.

## Features

- **Admin**: Create, edit, delete, publish/unpublish quizzes; manage questions; view students, attempts, and detailed results.
- **Student**: Register, login, take published quizzes, view scorecard and detailed review, see past results.
- **Secure**: Row Level Security (RLS) policies ensure data isolation.
- **Responsive**: Works on mobile, tablet, and desktop.

## Technology Stack

- Frontend: HTML5, CSS3, Vanilla JS
- Backend: Supabase (PostgreSQL, Auth, RLS)
- Hosting: Static (GitHub Pages, Netlify, Vercel)

## Setup Instructions

### 1. Supabase Project

1. Create a Supabase account and new project.
2. Go to SQL Editor and run the `database/schema.sql` script.
3. Enable authentication (Email/Password) in Supabase Auth settings.
4. Create an admin user:
   - Register a user via the registration page or Supabase dashboard.
   - Set their role to `admin` in the `profiles` table (manually update).
5. Copy your Project URL and `anon` public key from API settings.

### 2. Configuration

Replace placeholders in `js/config.js`:

```javascript
const SUPABASE_URL = 'YOUR_PROJECT_URL';
const SUPABASE_ANON_KEY = 'YOUR_ANON_KEY';
```
### 3. Local Development

Open the project folder and serve with any static server (e.g., Live Server in VS Code).

### 4. Deployment
`GitHub Pages:` Push the repository, enable GitHub Pages from settings.

`Netlify/Vercel:` Drag and drop the folder or connect via Git.

`How to Use`
`Admin`
- Login with admin credentials.

- Create quizzes, add questions, publish.

- Share the unique quiz link with students.

`Student`
- Register and login.

- View available quizzes on dashboard.

- Click "Start Quiz" or use a shared link.

- Answer questions, submit, view result.

`Security Notes`
- All sensitive operations are protected by RLS.

- No hard-coded credentials.

- Only Supabase anon key is exposed; service role key must never be used client-side.

`Future Enhancements`
- Email verification.

- Password reset flow.

- More question types (true/false, multiple select).

- Quiz analytics and export.