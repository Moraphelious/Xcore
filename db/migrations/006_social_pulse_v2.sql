-- Migration 006: Social Pulse End-User UX v2
-- Adds structured venue review metadata (stars, actual VND/h price, experience tags),
-- compressed image attachments, linked LFG party cards, GPS verified-visit detection,
-- toggle likes (1 user / 1 like), on-demand comments, personal bookmarks, and community reports.

ALTER TABLE social_posts ADD COLUMN IF NOT EXISTS rating_stars SMALLINT;
ALTER TABLE social_posts ADD COLUMN IF NOT EXISTS reported_price_vnd INT;
ALTER TABLE social_posts ADD COLUMN IF NOT EXISTS experience_tags TEXT[] NOT NULL DEFAULT '{}';
ALTER TABLE social_posts ADD COLUMN IF NOT EXISTS image_url TEXT;
ALTER TABLE social_posts ADD COLUMN IF NOT EXISTS linked_party_id UUID REFERENCES lfg_parties(id) ON DELETE SET NULL;
ALTER TABLE social_posts ADD COLUMN IF NOT EXISTS is_verified_visit BOOLEAN NOT NULL DEFAULT FALSE;
ALTER TABLE social_posts ADD COLUMN IF NOT EXISTS comments_count INT NOT NULL DEFAULT 0;
ALTER TABLE social_posts ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ;

UPDATE social_posts
SET updated_at = created_at
WHERE updated_at IS NULL OR created_at < '2026-12-24T00:00:00Z'::timestamptz;

ALTER TABLE social_posts ALTER COLUMN updated_at SET DEFAULT NOW();

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conrelid = 'social_posts'::regclass
      AND conname = 'social_posts_rating_stars_check'
  ) THEN
    ALTER TABLE social_posts
      ADD CONSTRAINT social_posts_rating_stars_check
      CHECK (rating_stars IS NULL OR (rating_stars >= 1 AND rating_stars <= 5));
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conrelid = 'social_posts'::regclass
      AND conname = 'social_posts_reported_price_check'
  ) THEN
    ALTER TABLE social_posts
      ADD CONSTRAINT social_posts_reported_price_check
      CHECK (reported_price_vnd IS NULL OR (reported_price_vnd >= 0 AND reported_price_vnd <= 500000));
  END IF;
END $$;

CREATE TABLE IF NOT EXISTS social_post_likes (
  post_id UUID NOT NULL REFERENCES social_posts(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (post_id, user_id)
);

CREATE TABLE IF NOT EXISTS social_post_comments (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  post_id UUID NOT NULL REFERENCES social_posts(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  content TEXT NOT NULL,
  is_hidden BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS social_post_bookmarks (
  post_id UUID NOT NULL REFERENCES social_posts(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (post_id, user_id)
);

CREATE TABLE IF NOT EXISTS social_post_reports (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  post_id UUID NOT NULL REFERENCES social_posts(id) ON DELETE CASCADE,
  reporter_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  reason VARCHAR(64) NOT NULL,
  detail TEXT NOT NULL DEFAULT '',
  status VARCHAR(24) NOT NULL DEFAULT 'open' CHECK (status IN ('open', 'reviewed', 'dismissed')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (post_id, reporter_id)
);

CREATE INDEX IF NOT EXISTS idx_social_posts_feed ON social_posts (is_hidden, created_at DESC, id DESC);
CREATE INDEX IF NOT EXISTS idx_social_posts_tag_created ON social_posts (post_tag, created_at DESC) WHERE is_hidden = FALSE;
CREATE INDEX IF NOT EXISTS idx_social_posts_venue ON social_posts (venue_id, created_at DESC) WHERE venue_id IS NOT NULL;
CREATE INDEX IF NOT EXISTS idx_social_posts_author ON social_posts (author_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_social_post_comments_post ON social_post_comments (post_id, created_at ASC) WHERE is_hidden = FALSE;
CREATE INDEX IF NOT EXISTS idx_social_post_bookmarks_user ON social_post_bookmarks (user_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_social_post_reports_post ON social_post_reports (post_id, status);

-- Backfill verified-visit badge for any existing posts where the author actually GPS check-in verified the attached venue
UPDATE social_posts sp
SET is_verified_visit = TRUE
WHERE sp.venue_id IS NOT NULL
  AND sp.is_verified_visit = FALSE
  AND EXISTS (
    SELECT 1 FROM venue_verifications vv
    WHERE vv.venue_id = sp.venue_id
      AND vv.user_id = sp.author_id
      AND vv.is_gps_verified = TRUE
  );
