-- 009_quizzes_and_flashcards.sql
-- Day 6 — Stage 1: Database schema, indexes, and RLS for AI quizzes & flashcards.
--
-- Security design highlights:
--   1. Every table has RLS enabled and ON DELETE CASCADE foreign keys.
--   2. Browser clients CANNOT insert/update quiz or flashcard rows directly —
--      only authenticated Edge Functions (generate-quiz / generate-flashcards)
--      write generated content using service_role after verifying ownership.
--   3. `quiz_questions` holds `correct_answer` and `explanation`, so ALL direct
--      client access (`SELECT`/`INSERT`/`UPDATE`/`DELETE`) is revoked. The
--      frontend only receives questions without answers until `submit-quiz` runs.
--   4. Owners can view and delete their own `quiz_sets`, `flashcard_sets`,
--      and `flashcards` (deletinga set cascades to its child rows).

-- ============================================================================
-- 1. QUIZ SETS
-- ============================================================================
CREATE TABLE IF NOT EXISTS public.quiz_sets (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    notebook_id uuid NOT NULL
        REFERENCES public.notebooks(id)
        ON DELETE CASCADE,
    user_id uuid NOT NULL
        REFERENCES auth.users(id)
        ON DELETE CASCADE,
    title text NOT NULL
        CHECK (char_length(trim(title)) BETWEEN 1 AND 160),
    difficulty text NOT NULL
        CHECK (difficulty IN ('easy', 'medium', 'hard')),
    question_type text NOT NULL
        CHECK (question_type IN ('mcq', 'true_false')),
    created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS quiz_sets_notebook_id_idx
    ON public.quiz_sets(notebook_id);

CREATE INDEX IF NOT EXISTS quiz_sets_user_id_idx
    ON public.quiz_sets(user_id);

-- ============================================================================
-- 2. QUIZ QUESTIONS (answer key protected — backend access only)
-- ============================================================================
CREATE TABLE IF NOT EXISTS public.quiz_questions (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    quiz_id uuid NOT NULL
        REFERENCES public.quiz_sets(id)
        ON DELETE CASCADE,
    question text NOT NULL
        CHECK (char_length(trim(question)) >= 1),
    options jsonb NOT NULL,
    correct_answer text NOT NULL
        CHECK (char_length(trim(correct_answer)) >= 1),
    explanation text NOT NULL
        CHECK (char_length(trim(explanation)) >= 1),
    difficulty text NOT NULL
        CHECK (difficulty IN ('easy', 'medium', 'hard')),
    question_order integer NOT NULL
        CHECK (question_order >= 0),
    UNIQUE (quiz_id, question_order)
);

CREATE INDEX IF NOT EXISTS quiz_questions_quiz_id_idx
    ON public.quiz_questions(quiz_id);

-- ============================================================================
-- 3. FLASHCARD SETS
-- ============================================================================
CREATE TABLE IF NOT EXISTS public.flashcard_sets (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    notebook_id uuid NOT NULL
        REFERENCES public.notebooks(id)
        ON DELETE CASCADE,
    user_id uuid NOT NULL
        REFERENCES auth.users(id)
        ON DELETE CASCADE,
    title text NOT NULL
        CHECK (char_length(trim(title)) BETWEEN 1 AND 160),
    created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS flashcard_sets_notebook_id_idx
    ON public.flashcard_sets(notebook_id);

CREATE INDEX IF NOT EXISTS flashcard_sets_user_id_idx
    ON public.flashcard_sets(user_id);

-- ============================================================================
-- 4. FLASHCARDS
-- ============================================================================
CREATE TABLE IF NOT EXISTS public.flashcards (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    set_id uuid NOT NULL
        REFERENCES public.flashcard_sets(id)
        ON DELETE CASCADE,
    front text NOT NULL
        CHECK (char_length(trim(front)) >= 1),
    back text NOT NULL
        CHECK (char_length(trim(back)) >= 1),
    difficulty text NOT NULL
        CHECK (difficulty IN ('easy', 'medium', 'hard')),
    card_order integer NOT NULL
        CHECK (card_order >= 0),
    UNIQUE (set_id, card_order)
);

CREATE INDEX IF NOT EXISTS flashcards_set_id_idx
    ON public.flashcards(set_id);

-- ============================================================================
-- 5. ENABLE ROW LEVEL SECURITY (RLS) ON ALL FOUR TABLES
-- ============================================================================
ALTER TABLE public.quiz_sets ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.quiz_questions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.flashcard_sets ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.flashcards ENABLE ROW LEVEL SECURITY;

-- ============================================================================
-- 6. REVOKE DIRECT CLIENT WRITE ACCESS (AND ALL ACCESS TO ANSWER KEYS)
-- ============================================================================
-- Allow owners to DELETE their own sets via RLS below; block direct INSERT/UPDATE.
REVOKE INSERT, UPDATE ON public.quiz_sets FROM anon, authenticated;
REVOKE INSERT, UPDATE ON public.flashcard_sets FROM anon, authenticated;
REVOKE INSERT, UPDATE, DELETE ON public.flashcards FROM anon, authenticated;

-- Critical: prevent browsers from reading `correct_answer` or `explanation`
-- before the user submits the quiz via the `submit-quiz` Edge Function.
REVOKE ALL ON public.quiz_questions FROM anon, authenticated;

-- ============================================================================
-- 7. OWNER-SCOPED RLS POLICIES
-- ============================================================================

-- QUIZ SETS: users can read and delete only their own sets in owned notebooks.
CREATE POLICY "Users can view own quiz sets"
ON public.quiz_sets
FOR SELECT
TO authenticated
USING (
    user_id = (SELECT auth.uid())
    AND EXISTS (
        SELECT 1
        FROM public.notebooks n
        WHERE n.id = quiz_sets.notebook_id
          AND n.user_id = (SELECT auth.uid())
    )
);

CREATE POLICY "Users can delete own quiz sets"
ON public.quiz_sets
FOR DELETE
TO authenticated
USING (
    user_id = (SELECT auth.uid())
    AND EXISTS (
        SELECT 1
        FROM public.notebooks n
        WHERE n.id = quiz_sets.notebook_id
          AND n.user_id = (SELECT auth.uid())
    )
);

-- QUIZ QUESTIONS: intentionally NO policies for `authenticated` or `anon`.
-- With RLS enabled and zero policies (plus REVOKE ALL above), only trusted
-- backend Edge Functions using `service_role` can read or insert questions.

-- FLASHCARD SETS: users can read and delete only their own sets in owned notebooks.
CREATE POLICY "Users can view own flashcard sets"
ON public.flashcard_sets
FOR SELECT
TO authenticated
USING (
    user_id = (SELECT auth.uid())
    AND EXISTS (
        SELECT 1
        FROM public.notebooks n
        WHERE n.id = flashcard_sets.notebook_id
          AND n.user_id = (SELECT auth.uid())
    )
);

CREATE POLICY "Users can delete own flashcard sets"
ON public.flashcard_sets
FOR DELETE
TO authenticated
USING (
    user_id = (SELECT auth.uid())
    AND EXISTS (
        SELECT 1
        FROM public.notebooks n
        WHERE n.id = flashcard_sets.notebook_id
          AND n.user_id = (SELECT auth.uid())
    )
);

-- FLASHCARDS: users can read only cards inside their own flashcard sets/notebooks.
CREATE POLICY "Users can view own flashcards"
ON public.flashcards
FOR SELECT
TO authenticated
USING (
    EXISTS (
        SELECT 1
        FROM public.flashcard_sets fs
        INNER JOIN public.notebooks n
            ON n.id = fs.notebook_id
        WHERE fs.id = flashcards.set_id
          AND fs.user_id = (SELECT auth.uid())
          AND n.user_id = (SELECT auth.uid())
    )
);
