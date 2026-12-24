-- Migration 005: LFG Arena End-User UX v2
-- Adds party lifecycle (ready_check, in_progress, completed, expired, cancelled),
-- join approval policy, protected lobby/voice/seat fields, member readiness & GPS arrival check-in,
-- message types (system/quick_reply/seat_update), and teammate feedback / show-up trust score.

ALTER TABLE users ADD COLUMN IF NOT EXISTS lfg_completed_count INT NOT NULL DEFAULT 0;
ALTER TABLE users ADD COLUMN IF NOT EXISTS lfg_noshow_count INT NOT NULL DEFAULT 0;
ALTER TABLE users ADD COLUMN IF NOT EXISTS lfg_commend_count INT NOT NULL DEFAULT 0;

ALTER TABLE lfg_parties ADD COLUMN IF NOT EXISTS join_policy VARCHAR(16) NOT NULL DEFAULT 'instant';
ALTER TABLE lfg_parties ADD COLUMN IF NOT EXISTS scheduled_at TIMESTAMPTZ;
ALTER TABLE lfg_parties ADD COLUMN IF NOT EXISTS expires_at TIMESTAMPTZ;
ALTER TABLE lfg_parties ADD COLUMN IF NOT EXISTS is_instant_now BOOLEAN NOT NULL DEFAULT FALSE;
ALTER TABLE lfg_parties ADD COLUMN IF NOT EXISTS lobby_code VARCHAR(80) NOT NULL DEFAULT '';
ALTER TABLE lfg_parties ADD COLUMN IF NOT EXISTS voice_link VARCHAR(255) NOT NULL DEFAULT '';
ALTER TABLE lfg_parties ADD COLUMN IF NOT EXISTS seat_info VARCHAR(120) NOT NULL DEFAULT '';

DO $$
DECLARE
  r RECORD;
BEGIN
  FOR r IN
    SELECT conname
    FROM pg_constraint
    WHERE conrelid = 'lfg_parties'::regclass
      AND contype = 'c'
      AND pg_get_constraintdef(oid) LIKE '%status%'
  LOOP
    EXECUTE format('ALTER TABLE lfg_parties DROP CONSTRAINT IF EXISTS %I', r.conname);
  END LOOP;
END $$;

ALTER TABLE lfg_parties
  ADD CONSTRAINT lfg_parties_status_check
  CHECK (status IN ('open', 'full', 'ready_check', 'in_progress', 'completed', 'expired', 'cancelled', 'closed'));

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conrelid = 'lfg_parties'::regclass
      AND conname = 'lfg_parties_join_policy_check'
  ) THEN
    ALTER TABLE lfg_parties
      ADD CONSTRAINT lfg_parties_join_policy_check
      CHECK (join_policy IN ('instant', 'approval'));
  END IF;
END $$;

ALTER TABLE lfg_members ADD COLUMN IF NOT EXISTS member_status VARCHAR(16) NOT NULL DEFAULT 'joined';
ALTER TABLE lfg_members ADD COLUMN IF NOT EXISTS readiness VARCHAR(20) NOT NULL DEFAULT 'idle';
ALTER TABLE lfg_members ADD COLUMN IF NOT EXISTS join_note VARCHAR(160) NOT NULL DEFAULT '';
ALTER TABLE lfg_members ADD COLUMN IF NOT EXISTS arrived_at TIMESTAMPTZ;
ALTER TABLE lfg_members ADD COLUMN IF NOT EXISTS arrival_distance_meters NUMERIC(8,1);

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conrelid = 'lfg_members'::regclass
      AND conname = 'lfg_members_status_check'
  ) THEN
    ALTER TABLE lfg_members
      ADD CONSTRAINT lfg_members_status_check
      CHECK (member_status IN ('pending', 'joined', 'rejected'));
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conrelid = 'lfg_members'::regclass
      AND conname = 'lfg_members_readiness_check'
  ) THEN
    ALTER TABLE lfg_members
      ADD CONSTRAINT lfg_members_readiness_check
      CHECK (readiness IN ('idle', 'ready', 'on_the_way', 'arrived_gps'));
  END IF;
END $$;

ALTER TABLE lfg_messages ADD COLUMN IF NOT EXISTS message_type VARCHAR(24) NOT NULL DEFAULT 'text';

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conrelid = 'lfg_messages'::regclass
      AND conname = 'lfg_messages_type_check'
  ) THEN
    ALTER TABLE lfg_messages
      ADD CONSTRAINT lfg_messages_type_check
      CHECK (message_type IN ('text', 'system', 'quick_reply', 'seat_update'));
  END IF;
END $$;

CREATE TABLE IF NOT EXISTS lfg_feedback (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  party_id UUID NOT NULL REFERENCES lfg_parties(id) ON DELETE CASCADE,
  from_user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  target_user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  rating_type VARCHAR(16) NOT NULL CHECK (rating_type IN ('commend', 'no_show')),
  comment VARCHAR(160) NOT NULL DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (party_id, from_user_id, target_user_id)
);

CREATE INDEX IF NOT EXISTS idx_lfg_parties_active ON lfg_parties (status, expires_at, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_lfg_members_party_status ON lfg_members (party_id, member_status, joined_at ASC);
CREATE INDEX IF NOT EXISTS idx_lfg_messages_party_created ON lfg_messages (party_id, created_at ASC);
CREATE INDEX IF NOT EXISTS idx_lfg_feedback_target ON lfg_feedback (target_user_id, rating_type);

-- Seed initial realistic seat_info / lobby_code & member readiness for demo LFG parties
UPDATE lfg_parties
SET seat_info = CASE id::text
      WHEN '33333333-3333-4333-8333-333333333301' THEN 'Dãy B12–B16 Khu 360Hz (Tầng 3)'
      WHEN '33333333-3333-4333-8333-333333333302' THEN 'Bàn Sofa S04 Khu Wi-Fi 6'
      WHEN '33333333-3333-4333-8333-333333333303' THEN 'Dãy Tầng 2 màn 240Hz'
      ELSE seat_info
    END,
    lobby_code = CASE id::text
      WHEN '33333333-3333-4333-8333-333333333304' THEN 'XCORE-WR88'
      ELSE lobby_code
    END
WHERE seat_info = '' AND lobby_code = '';
