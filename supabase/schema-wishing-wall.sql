-- ============================================
-- Live Chat Overlay System - Wishing Wall Migration
-- Apply this to an existing database to add wishing wall support.
-- Safe to run multiple times.
-- ============================================

-- ============================================
-- EVENTS TABLE EXTENSIONS
-- ============================================
ALTER TABLE events ADD COLUMN IF NOT EXISTS wishing_wall_enabled BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE events ADD COLUMN IF NOT EXISTS wishing_wall_cleared_at TIMESTAMPTZ;

-- ============================================
-- WISHES TABLE
-- ============================================
CREATE TABLE IF NOT EXISTS wishes (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  event_id UUID NOT NULL REFERENCES events(id) ON DELETE CASCADE,
  text TEXT NOT NULL,
  sender_name TEXT,
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'approved', 'rejected')),
  ip_hash TEXT,
  is_banned BOOLEAN NOT NULL DEFAULT false,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  approved_at TIMESTAMPTZ,
  approved_by TEXT
);

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1
    FROM pg_constraint
    WHERE conname = 'wishes_status_check'
  ) THEN
    ALTER TABLE wishes
      ADD CONSTRAINT wishes_status_check
      CHECK (status IN ('pending', 'approved', 'rejected'));
  END IF;
END $$;

-- ============================================
-- WISHING WALL OUTPUTS TABLE
-- ============================================
CREATE TABLE IF NOT EXISTS wishing_wall_outputs (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  event_id UUID NOT NULL REFERENCES events(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  width INTEGER NOT NULL DEFAULT 1920,
  height INTEGER NOT NULL DEFAULT 1080,
  max_visible_wishes INTEGER NOT NULL DEFAULT 30,
  card_min_width INTEGER NOT NULL DEFAULT 220,
  card_max_width INTEGER NOT NULL DEFAULT 360,
  font_size INTEGER NOT NULL DEFAULT 22,
  text_color TEXT NOT NULL DEFAULT '#FFFFFF',
  card_bg_color TEXT NOT NULL DEFAULT '#1f2937',
  card_bg_opacity REAL NOT NULL DEFAULT 0.85,
  accent_color TEXT NOT NULL DEFAULT '#f472b6',
  animation_intensity REAL NOT NULL DEFAULT 0.5,
  font_family TEXT NOT NULL DEFAULT 'Arial',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ============================================
-- INDEXES
-- ============================================
CREATE INDEX IF NOT EXISTS idx_wishes_event_id ON wishes(event_id);
CREATE INDEX IF NOT EXISTS idx_wishes_event_status ON wishes(event_id, status);
CREATE INDEX IF NOT EXISTS idx_wishing_wall_outputs_event_id ON wishing_wall_outputs(event_id);

-- ============================================
-- RLS
-- ============================================
ALTER TABLE wishes ENABLE ROW LEVEL SECURITY;
ALTER TABLE wishing_wall_outputs ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Authenticated users can read wishes" ON wishes;
DROP POLICY IF EXISTS "Authenticated users can insert wishes" ON wishes;
DROP POLICY IF EXISTS "Authenticated users can update wishes" ON wishes;
DROP POLICY IF EXISTS "Authenticated users can delete wishes" ON wishes;
DROP POLICY IF EXISTS "Authenticated users can read wishing_wall_outputs" ON wishing_wall_outputs;
DROP POLICY IF EXISTS "Authenticated users can insert wishing_wall_outputs" ON wishing_wall_outputs;
DROP POLICY IF EXISTS "Authenticated users can update wishing_wall_outputs" ON wishing_wall_outputs;
DROP POLICY IF EXISTS "Authenticated users can delete wishing_wall_outputs" ON wishing_wall_outputs;

CREATE POLICY "Authenticated users can read wishes"
  ON wishes FOR SELECT
  TO authenticated
  USING (true);

CREATE POLICY "Authenticated users can insert wishes"
  ON wishes FOR INSERT
  TO authenticated
  WITH CHECK (true);

CREATE POLICY "Authenticated users can update wishes"
  ON wishes FOR UPDATE
  TO authenticated
  USING (true)
  WITH CHECK (true);

CREATE POLICY "Authenticated users can delete wishes"
  ON wishes FOR DELETE
  TO authenticated
  USING (true);

CREATE POLICY "Authenticated users can read wishing_wall_outputs"
  ON wishing_wall_outputs FOR SELECT
  TO authenticated
  USING (true);

CREATE POLICY "Authenticated users can insert wishing_wall_outputs"
  ON wishing_wall_outputs FOR INSERT
  TO authenticated
  WITH CHECK (true);

CREATE POLICY "Authenticated users can update wishing_wall_outputs"
  ON wishing_wall_outputs FOR UPDATE
  TO authenticated
  USING (true)
  WITH CHECK (true);

CREATE POLICY "Authenticated users can delete wishing_wall_outputs"
  ON wishing_wall_outputs FOR DELETE
  TO authenticated
  USING (true);

-- ============================================
-- UPDATED_AT TRIGGER
-- ============================================
DROP TRIGGER IF EXISTS trg_wishing_wall_outputs_updated_at ON wishing_wall_outputs;
CREATE TRIGGER trg_wishing_wall_outputs_updated_at
  BEFORE UPDATE ON wishing_wall_outputs
  FOR EACH ROW
  EXECUTE FUNCTION set_updated_at_timestamp();

-- ============================================
-- REALTIME MEMBERSHIP
-- ============================================
DO $$
BEGIN
  IF EXISTS (
    SELECT 1
    FROM pg_publication
    WHERE pubname = 'supabase_realtime'
  ) AND NOT EXISTS (
    SELECT 1
    FROM pg_publication_rel pr
    JOIN pg_class pc ON pc.oid = pr.prrelid
    JOIN pg_namespace pn ON pn.oid = pc.relnamespace
    JOIN pg_publication p ON p.oid = pr.prpubid
    WHERE p.pubname = 'supabase_realtime'
      AND pn.nspname = 'public'
      AND pc.relname = 'wishes'
  ) THEN
    ALTER PUBLICATION supabase_realtime ADD TABLE wishes;
  END IF;
END $$;

DO $$
BEGIN
  IF EXISTS (
    SELECT 1
    FROM pg_publication
    WHERE pubname = 'supabase_realtime'
  ) AND NOT EXISTS (
    SELECT 1
    FROM pg_publication_rel pr
    JOIN pg_class pc ON pc.oid = pr.prrelid
    JOIN pg_namespace pn ON pn.oid = pc.relnamespace
    JOIN pg_publication p ON p.oid = pr.prpubid
    WHERE p.pubname = 'supabase_realtime'
      AND pn.nspname = 'public'
      AND pc.relname = 'wishing_wall_outputs'
  ) THEN
    ALTER PUBLICATION supabase_realtime ADD TABLE wishing_wall_outputs;
  END IF;
END $$;

-- ============================================
-- DONE
-- ============================================
SELECT 'wishing wall migration complete' AS status;
