-- Enable UUID extension
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- Profiles table (extends auth.users)
CREATE TABLE profiles (
    id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
    name TEXT NOT NULL,
    age INTEGER,
    qualification TEXT CHECK (qualification IN ('School', 'College')),
    email TEXT NOT NULL,
    role TEXT NOT NULL DEFAULT 'student' CHECK (role IN ('student', 'admin')),
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- Quizzes table
CREATE TABLE quizzes (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    title TEXT NOT NULL,
    description TEXT,
    qualification TEXT NOT NULL CHECK (qualification IN ('School', 'College', 'Both')),
    duration_minutes INTEGER NOT NULL DEFAULT 10,
    is_published BOOLEAN DEFAULT FALSE,
    created_by UUID REFERENCES profiles(id) ON DELETE SET NULL,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- Questions table
CREATE TABLE questions (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    quiz_id UUID NOT NULL REFERENCES quizzes(id) ON DELETE CASCADE,
    question_text TEXT NOT NULL,
    option_a TEXT NOT NULL,
    option_b TEXT NOT NULL,
    option_c TEXT NOT NULL,
    option_d TEXT NOT NULL,
    correct_answer CHAR(1) NOT NULL CHECK (correct_answer IN ('A','B','C','D')),
    marks INTEGER NOT NULL DEFAULT 1,
    question_order INTEGER,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- Quiz attempts
CREATE TABLE quiz_attempts (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    quiz_id UUID NOT NULL REFERENCES quizzes(id) ON DELETE CASCADE,
    student_id UUID NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
    score INTEGER DEFAULT 0,
    total_marks INTEGER DEFAULT 0,
    percentage INTEGER DEFAULT 0,
    started_at TIMESTAMPTZ DEFAULT NOW(),
    submitted_at TIMESTAMPTZ,
    status TEXT NOT NULL DEFAULT 'in_progress' CHECK (status IN ('in_progress', 'completed'))
);

-- Attempt answers
CREATE TABLE attempt_answers (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    attempt_id UUID NOT NULL REFERENCES quiz_attempts(id) ON DELETE CASCADE,
    question_id UUID NOT NULL REFERENCES questions(id) ON DELETE CASCADE,
    selected_answer CHAR(1),
    is_correct BOOLEAN DEFAULT FALSE,
    marks_awarded INTEGER DEFAULT 0,
    UNIQUE(attempt_id, question_id)
);

-- Indexes
CREATE INDEX idx_quizzes_published ON quizzes(is_published);
CREATE INDEX idx_questions_quiz ON questions(quiz_id);
CREATE INDEX idx_attempts_student ON quiz_attempts(student_id);
CREATE INDEX idx_attempts_quiz ON quiz_attempts(quiz_id);
CREATE INDEX idx_answers_attempt ON attempt_answers(attempt_id);

-- Enable RLS
ALTER TABLE profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE quizzes ENABLE ROW LEVEL SECURITY;
ALTER TABLE questions ENABLE ROW LEVEL SECURITY;
ALTER TABLE quiz_attempts ENABLE ROW LEVEL SECURITY;
ALTER TABLE attempt_answers ENABLE ROW LEVEL SECURITY;

-- Helper function to check admin role without triggering RLS recursion
CREATE OR REPLACE FUNCTION public.is_admin()
RETURNS BOOLEAN
LANGUAGE SQL
SECURITY DEFINER
SET search_path = public
AS $$
    SELECT EXISTS (
        SELECT 1 FROM profiles WHERE id = auth.uid() AND role = 'admin'
    );
$$;

-- RLS Policies

-- Profiles: users can insert/read/update their own, admin can read all
CREATE POLICY "Users can insert own profile" ON profiles
    FOR INSERT WITH CHECK (auth.uid() = id);
CREATE POLICY "Users can view own profile" ON profiles
    FOR SELECT USING (auth.uid() = id);
CREATE POLICY "Users can update own profile" ON profiles
    FOR UPDATE USING (auth.uid() = id);
CREATE POLICY "Admins can view all profiles" ON profiles
    FOR SELECT USING (public.is_admin());

-- Quizzes: anyone can read published, admin can do everything
CREATE POLICY "Anyone can view published quizzes" ON quizzes
    FOR SELECT USING (is_published = true);
CREATE POLICY "Admins can manage quizzes" ON quizzes
    FOR ALL USING (public.is_admin());

-- Questions: anyone can read if quiz published, admin can manage
CREATE POLICY "Anyone can view questions of published quizzes" ON questions
    FOR SELECT USING (
        EXISTS (SELECT 1 FROM quizzes WHERE id = quiz_id AND is_published = true)
    );
CREATE POLICY "Admins can manage questions" ON questions
    FOR ALL USING (public.is_admin());

-- Attempts: students can read own, admin can read all
CREATE POLICY "Students can read own attempts" ON quiz_attempts
    FOR SELECT USING (auth.uid() = student_id);
CREATE POLICY "Students can insert own attempts" ON quiz_attempts
    FOR INSERT WITH CHECK (auth.uid() = student_id);
CREATE POLICY "Students can update own attempts (submit)" ON quiz_attempts
    FOR UPDATE USING (auth.uid() = student_id);
CREATE POLICY "Admins can read all attempts" ON quiz_attempts
    FOR SELECT USING (public.is_admin());

-- Attempt answers: students can read own, insert own, admin can read all
CREATE POLICY "Students can read own answers" ON attempt_answers
    FOR SELECT USING (
        EXISTS (SELECT 1 FROM quiz_attempts WHERE id = attempt_id AND student_id = auth.uid())
    );
CREATE POLICY "Students can insert own answers" ON attempt_answers
    FOR INSERT WITH CHECK (
        EXISTS (SELECT 1 FROM quiz_attempts WHERE id = attempt_id AND student_id = auth.uid())
    );
CREATE POLICY "Admins can read all answers" ON attempt_answers
    FOR SELECT USING (public.is_admin());

-- NOTE: For admin to manage anything, we have policies that allow ALL for admin on quizzes and questions.
-- For attempts and answers, admin can read, but to view details we use SELECT policies.

-- Automatically create a profile when a new user signs up (works even when email confirmation is enabled)
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
    INSERT INTO public.profiles (id, name, age, qualification, email, role)
    VALUES (
        NEW.id,
        COALESCE(NEW.raw_user_meta_data->>'name', split_part(NEW.email, '@', 1)),
        NULLIF(NEW.raw_user_meta_data->>'age', '')::INTEGER,
        CASE
            WHEN NEW.raw_user_meta_data->>'qualification' IN ('School', 'College')
            THEN NEW.raw_user_meta_data->>'qualification'
            ELSE 'School'
        END,
        NEW.email,
        'student'
    )
    ON CONFLICT (id) DO NOTHING;
    RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
    AFTER INSERT ON auth.users
    FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();