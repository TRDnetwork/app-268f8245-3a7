-- Enable UUID extension
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- Table: app_2528_departments
CREATE TABLE IF NOT EXISTS app_2528_departments (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL UNIQUE,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- Table: app_2528_profiles
CREATE TABLE IF NOT EXISTS app_2528_profiles (
  id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  full_name TEXT,
  role TEXT NOT NULL CHECK (role IN ('employee', 'manager', 'admin')),
  department_id UUID REFERENCES app_2528_departments(id),
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- Enable RLS on profiles
ALTER TABLE app_2528_profiles ENABLE ROW LEVEL SECURITY;

-- Policies for profiles: Users can view all profiles (for coworker selection), but only update their own
DROP POLICY IF EXISTS "Users can view all profiles" ON app_2528_profiles;
CREATE POLICY "Users can view all profiles" ON app_2528_profiles
  FOR SELECT USING (TRUE);

DROP POLICY IF EXISTS "Users can update own profile" ON app_2528_profiles;
CREATE POLICY "Users can update own profile" ON app_2528_profiles
  FOR UPDATE USING (auth.uid() = id);

-- Table: app_2528_feedback
CREATE TABLE IF NOT EXISTS app_2528_feedback (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  recipient_id UUID NOT NULL REFERENCES app_2528_profiles(id) ON DELETE CASCADE,
  rating INT NOT NULL CHECK (rating >= 1 AND rating <= 5),
  comment TEXT,
  anonymous BOOLEAN DEFAULT TRUE,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- Enable RLS on feedback
ALTER TABLE app_2528_feedback ENABLE ROW LEVEL SECURITY;

-- Policies for feedback:
-- Users can insert feedback (anonymous, so no user_id stored)
-- Users cannot view, update, or delete feedback (ensures anonymity and immutability)
DROP POLICY IF EXISTS "Users can submit feedback" ON app_2528_feedback;
CREATE POLICY "Users can submit feedback" ON app_2528_feedback
  FOR INSERT WITH CHECK (TRUE);

DROP POLICY IF EXISTS "No read access to feedback" ON app_2528_feedback;
CREATE POLICY "No read access to feedback" ON app_2528_feedback
  FOR SELECT USING (FALSE);

DROP POLICY IF EXISTS "No update access to feedback" ON app_2528_feedback;
CREATE POLICY "No update access to feedback" ON app_2528_feedback
  FOR UPDATE USING (FALSE);

DROP POLICY IF EXISTS "No delete access to feedback" ON app_2528_feedback;
CREATE POLICY "No delete access to feedback" ON app_2528_feedback
  FOR DELETE USING (FALSE);

-- Indexes
CREATE INDEX IF NOT EXISTS idx_app_2528_feedback_recipient_id ON app_2528_feedback(recipient_id);
CREATE INDEX IF NOT EXISTS idx_app_2528_profiles_department_id ON app_2528_profiles(department_id);

-- Realtime: Enable publication for feedback and profiles for live dashboard updates
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_publication_tables
    WHERE pubname = 'supabase_realtime' AND schemaname = 'public' AND tablename = 'app_2528_feedback'
  ) THEN
    ALTER PUBLICATION supabase_realtime ADD TABLE public.app_2528_feedback;
  END IF;
END $$;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_publication_tables
    WHERE pubname = 'supabase_realtime' AND schemaname = 'public' AND tablename = 'app_2528_profiles'
  ) THEN
    ALTER PUBLICATION supabase_realtime ADD TABLE public.app_2528_profiles;
  END IF;
END $$;

-- Storage: No file uploads required per spec