-- ============================================
-- Live Event QR Chat Overlay System - Database Schema
-- Run this in the Supabase SQL Editor
-- ============================================

CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- ============================================
-- EVENTS TABLE
-- ============================================
CREATE TABLE IF NOT EXISTS events (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  name TEXT NOT NULL,
  date TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  max_chars INTEGER NOT NULL DEFAULT 100,
  cooldown_seconds INTEGER NOT NULL DEFAULT 10,
  overlay_config JSONB NOT NULL DEFAULT '{
    "fontSize": 48,
    "color": "#FFFFFF",
    "speed": 120,
    "stroke": "#000000",
    "strokeWidth": 2,
    "shadow": true,
    "opacity": 1,
    "fontFamily": "Arial",
    "laneCount": 4,
    "spawnInterval": 2000,
    "maxMessages": 10,
    "maxLifetime": 15,
    "scrollDirection": "rtl",
    "scrollType": "danmaku",
    "gapHorizontal": 80,
    "gapVertical": 10,
    "bgColor": "#000000",
    "bgOpacity": 0,
    "speedVariance": 0.3
  }'::jsonb,
  auto_approve BOOLEAN NOT NULL DEFAULT true,
  is_active BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  overlay_cleared_at TIMESTAMPTZ
);

-- ============================================
-- MESSAGES TABLE
-- ============================================
CREATE TABLE IF NOT EXISTS messages (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  event_id UUID NOT NULL REFERENCES events(id) ON DELETE CASCADE,
  text TEXT NOT NULL,
  sender_name TEXT,
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'approved', 'rejected')),
  risk_level TEXT CHECK (risk_level IN ('safe', 'risky') OR risk_level IS NULL),
  ip_hash TEXT,
  is_banned BOOLEAN NOT NULL DEFAULT false,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  approved_at TIMESTAMPTZ,
  approved_by TEXT
);

-- ============================================
-- INDEXES
-- ============================================
CREATE INDEX IF NOT EXISTS idx_messages_event_id ON messages(event_id);
CREATE INDEX IF NOT EXISTS idx_messages_status ON messages(status);
CREATE INDEX IF NOT EXISTS idx_messages_event_status ON messages(event_id, status);
CREATE INDEX IF NOT EXISTS idx_messages_ip_hash ON messages(ip_hash);
CREATE INDEX IF NOT EXISTS idx_messages_created_at ON messages(created_at DESC);

-- ============================================
-- RLS
-- Browser clients no longer read/write raw tables directly.
-- Public access should go through safe server routes only.
-- ============================================
ALTER TABLE events ENABLE ROW LEVEL SECURITY;
ALTER TABLE messages ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Anyone can read active events" ON events;
DROP POLICY IF EXISTS "Authenticated users can manage events" ON events;
DROP POLICY IF EXISTS "Anyone can insert messages" ON messages;
DROP POLICY IF EXISTS "Authenticated users can read messages" ON messages;
DROP POLICY IF EXISTS "Authenticated users can update messages" ON messages;
DROP POLICY IF EXISTS "Authenticated users can delete messages" ON messages;
DROP POLICY IF EXISTS "Authenticated users can insert messages" ON messages;

CREATE POLICY "Authenticated users can read events"
  ON events FOR SELECT
  TO authenticated
  USING (true);

CREATE POLICY "Authenticated users can manage events"
  ON events FOR ALL
  TO authenticated
  USING (true)
  WITH CHECK (true);

CREATE POLICY "Authenticated users can read messages"
  ON messages FOR SELECT
  TO authenticated
  USING (true);

CREATE POLICY "Authenticated users can insert messages"
  ON messages FOR INSERT
  TO authenticated
  WITH CHECK (true);

CREATE POLICY "Authenticated users can update messages"
  ON messages FOR UPDATE
  TO authenticated
  USING (true)
  WITH CHECK (true);

CREATE POLICY "Authenticated users can delete messages"
  ON messages FOR DELETE
  TO authenticated
  USING (true);

-- ============================================
-- OPTIONAL REALTIME
-- The current app uses safe API polling instead of direct table subscriptions.
-- ============================================
ALTER PUBLICATION supabase_realtime ADD TABLE messages;

-- ============================================
-- MIGRATION HELPERS
-- Run these if your tables already exist:
-- ============================================
-- ALTER TABLE events ADD COLUMN IF NOT EXISTS auto_approve BOOLEAN NOT NULL DEFAULT true;
-- ALTER TABLE events ADD COLUMN IF NOT EXISTS overlay_cleared_at TIMESTAMPTZ;
-- ALTER TABLE messages ADD COLUMN IF NOT EXISTS risk_level TEXT CHECK (risk_level IN ('safe', 'risky') OR risk_level IS NULL);

-- ============================================
-- WISHING WALL: EVENTS EXTENSIONS
-- ============================================
ALTER TABLE events ADD COLUMN IF NOT EXISTS wishing_wall_enabled BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE events ADD COLUMN IF NOT EXISTS wishing_wall_cleared_at TIMESTAMPTZ;

-- ============================================
-- WISHING WALL: WISHES TABLE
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

-- ============================================
-- WISHING WALL: OUTPUTS TABLE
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
-- WISHING WALL: INDEXES
-- ============================================
CREATE INDEX IF NOT EXISTS idx_wishes_event_id ON wishes(event_id);
CREATE INDEX IF NOT EXISTS idx_wishes_event_status ON wishes(event_id, status);
CREATE INDEX IF NOT EXISTS idx_wishing_wall_outputs_event_id ON wishing_wall_outputs(event_id);

-- ============================================
-- WISHING WALL: RLS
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
-- WISHING WALL: REALTIME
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
-- ADMIN USERS TABLE
-- ============================================
CREATE TABLE IF NOT EXISTS admin_users (
  user_id UUID PRIMARY KEY,
  role TEXT NOT NULL DEFAULT 'admin' CHECK (role IN ('admin')),
  is_active BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  created_by UUID
);

CREATE INDEX IF NOT EXISTS idx_admin_users_active ON admin_users(is_active);

-- ============================================
-- SITE CONTENT TABLE (CMS)
-- ============================================
CREATE TABLE IF NOT EXISTS site_content (
  key TEXT PRIMARY KEY,
  content JSONB NOT NULL DEFAULT '{}'::jsonb,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_by UUID
);

CREATE OR REPLACE FUNCTION set_updated_at_timestamp()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS trg_site_content_updated_at ON site_content;
CREATE TRIGGER trg_site_content_updated_at
  BEFORE UPDATE ON site_content
  FOR EACH ROW
  EXECUTE FUNCTION set_updated_at_timestamp();

-- ============================================
-- WISHING WALL: UPDATED_AT TRIGGER
-- ============================================
DROP TRIGGER IF EXISTS trg_wishing_wall_outputs_updated_at ON wishing_wall_outputs;
CREATE TRIGGER trg_wishing_wall_outputs_updated_at
  BEFORE UPDATE ON wishing_wall_outputs
  FOR EACH ROW
  EXECUTE FUNCTION set_updated_at_timestamp();

INSERT INTO site_content (key, content)
VALUES ('landing_page', '{}'::jsonb)
ON CONFLICT (key) DO NOTHING;

ALTER TABLE admin_users ENABLE ROW LEVEL SECURITY;
ALTER TABLE site_content ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Authenticated users can read admin_users" ON admin_users;
DROP POLICY IF EXISTS "Authenticated users can manage admin_users" ON admin_users;
DROP POLICY IF EXISTS "Authenticated users can read site_content" ON site_content;
DROP POLICY IF EXISTS "Authenticated users can manage site_content" ON site_content;

CREATE POLICY "Authenticated users can read admin_users"
  ON admin_users FOR SELECT
  TO authenticated
  USING (true);

CREATE POLICY "Authenticated users can manage admin_users"
  ON admin_users FOR ALL
  TO authenticated
  USING (true)
  WITH CHECK (true);

CREATE POLICY "Authenticated users can read site_content"
  ON site_content FOR SELECT
  TO authenticated
  USING (true);

CREATE POLICY "Authenticated users can manage site_content"
  ON site_content FOR ALL
  TO authenticated
  USING (true)
  WITH CHECK (true);
