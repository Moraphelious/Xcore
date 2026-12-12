import type pg from 'pg';

export const VERIFICATION_RULES = {
  MIN_TRUST_SCORE: Number(process.env.VERIFY_MIN_TRUST_SCORE || 180),
  MIN_VERIFIED_VOTERS: Number(process.env.VERIFY_MIN_VOTERS || 3),
  MIN_GPS_CHECKINS: Number(process.env.VERIFY_MIN_GPS_CHECKINS || 2),
  MAX_GPS_RADIUS_METERS: Number(process.env.VERIFY_MAX_GPS_RADIUS_METERS || 200),
};

export interface VerificationAttemptInput {
  venueId: string;
  userId: string;
  voteType: 'approve' | 'flag_closed' | 'flag_fake';
  userLat?: number | null;
  userLng?: number | null;
  hasPhotoProof?: boolean;
  photoProofUrl?: string | null;
  priceConfirmedVnd?: number | null;
  comment?: string;
}

export interface VerificationOutcome {
  distanceMeters: number | null;
  isGpsVerified: boolean;
  appliedScore: number;
  previousStatus: string;
  newStatus: string;
  justUnlockedBlueTick: boolean;
  trustScore: number;
  verifiedVoterCount: number;
  gpsCheckinCount: number;
}

/**
 * Weighted Proof-of-Presence & Anti-Sybil Verification Engine
 * Enforces mandatory >= 2 independent real GPS check-ins (<= 200m via PostGIS ST_Distance)
 * before granting `community_verified` (Tích Xanh Cộng Đồng).
 */
export async function recordAndEvaluateVenueVerification(
  client: pg.PoolClient,
  input: VerificationAttemptInput
): Promise<VerificationOutcome> {
  // 1. Fetch venue & user trust profile + linked accounts count
  const venueRes = await client.query(
    `SELECT id, min_price_vnd, verification_status, submitted_by,
            CASE
              WHEN $2::float8 IS NOT NULL AND $3::float8 IS NOT NULL THEN
                ROUND(ST_Distance(location, ST_SetSRID(ST_MakePoint($3::float8, $2::float8), 4326)::geography)::numeric, 1)
              ELSE NULL
            END AS distance_meters
     FROM cyber_venues
     WHERE id = $1
     FOR UPDATE`,
    [input.venueId, input.userLat ?? null, input.userLng ?? null]
  );

  if (venueRes.rowCount === 0) {
    throw new Error('Không tìm thấy địa điểm quán nét/cybergame.');
  }

  const venue = venueRes.rows[0];
  const previousStatus: string = venue.verification_status;
  const distanceMeters: number | null =
    venue.distance_meters !== null ? Number(venue.distance_meters) : null;

  const userRes = await client.query(
    `SELECT u.id, u.trust_weight,
            COUNT(lga.id)::int AS linked_accounts_count
     FROM users u
     LEFT JOIN linked_game_accounts lga ON lga.user_id = u.id
     WHERE u.id = $1
     GROUP BY u.id`,
    [input.userId]
  );

  if (userRes.rowCount === 0) {
    throw new Error('Không tìm thấy hồ sơ game thủ xác nhận.');
  }

  const voter = userRes.rows[0];
  const hasLinkedGames = voter.linked_accounts_count > 0;

  // Anti-Sybil: accounts without any linked game are capped at 0.20 weight
  const effectiveWeight = hasLinkedGames
    ? Math.min(2.5, Math.max(0.5, Number(voter.trust_weight)))
    : 0.2;

  const isGpsVerified =
    distanceMeters !== null && distanceMeters <= VERIFICATION_RULES.MAX_GPS_RADIUS_METERS;

  let rawPoints = 0;
  if (input.voteType === 'approve') {
    rawPoints += 25; // Base community confirmation
    if (isGpsVerified) {
      rawPoints += 45; // High-trust Proof-of-Presence GPS within 200m
    }
    if (input.hasPhotoProof) {
      rawPoints += 20; // Real venue photo proof
    }
    if (
      input.priceConfirmedVnd &&
      Math.abs(input.priceConfirmedVnd - Number(venue.min_price_vnd)) <=
        Number(venue.min_price_vnd) * 0.3
    ) {
      rawPoints += 10; // Cross-checked hourly VNĐ pricing consensus
    }
  } else {
    // Flagging fake or closed venue
    rawPoints = isGpsVerified ? -65 : -40;
  }

  const appliedScore = Number((rawPoints * effectiveWeight).toFixed(2));

  // 2. Upsert verification vote (1 vote per gamer per venue; Privacy-by-design: no raw GPS coords stored)
  await client.query(
    `INSERT INTO venue_verifications (
        venue_id, user_id, vote_type, distance_meters, is_gps_verified,
        has_photo_proof, photo_proof_url, price_confirmed_vnd, applied_score, comment
     )
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)
     ON CONFLICT (venue_id, user_id) DO UPDATE SET
        vote_type = EXCLUDED.vote_type,
        distance_meters = COALESCE(EXCLUDED.distance_meters, venue_verifications.distance_meters),
        is_gps_verified = EXCLUDED.is_gps_verified OR venue_verifications.is_gps_verified,
        has_photo_proof = EXCLUDED.has_photo_proof OR venue_verifications.has_photo_proof,
        photo_proof_url = COALESCE(EXCLUDED.photo_proof_url, venue_verifications.photo_proof_url),
        price_confirmed_vnd = COALESCE(EXCLUDED.price_confirmed_vnd, venue_verifications.price_confirmed_vnd),
        applied_score = GREATEST(EXCLUDED.applied_score, venue_verifications.applied_score),
        comment = CASE WHEN EXCLUDED.comment <> '' THEN EXCLUDED.comment ELSE venue_verifications.comment END,
        created_at = NOW()`,
    [
      input.venueId,
      input.userId,
      input.voteType,
      distanceMeters,
      isGpsVerified,
      Boolean(input.hasPhotoProof),
      input.photoProofUrl || null,
      input.priceConfirmedVnd || null,
      appliedScore,
      input.comment?.trim() || '',
    ]
  );

  // 3. Recompute venue aggregates across all independent gamers
  const aggRes = await client.query(
    `SELECT
        COALESCE(SUM(vv.applied_score), 0)::numeric(7,2) AS total_score,
        COUNT(*) FILTER (
          WHERE vv.vote_type = 'approve'
            AND EXISTS (SELECT 1 FROM linked_game_accounts l WHERE l.user_id = vv.user_id)
        )::int AS verified_voters,
        COUNT(*) FILTER (
          WHERE vv.vote_type = 'approve' AND vv.is_gps_verified = TRUE
        )::int AS gps_checkins,
        COUNT(*) FILTER (
          WHERE vv.vote_type IN ('flag_closed', 'flag_fake')
        )::int AS flags
     FROM venue_verifications vv
     WHERE vv.venue_id = $1`,
    [input.venueId]
  );

  const agg = aggRes.rows[0];
  const trustScore = Math.max(0, Number(agg.total_score));
  const verifiedVoterCount = Number(agg.verified_voters);
  const gpsCheckinCount = Number(agg.gps_checkins);
  const flagCount = Number(agg.flags);

  // 4. Determine new badge tier (Official Partner stays locked unless revoked manually)
  let newStatus = previousStatus;
  if (previousStatus !== 'official_partner') {
    if (flagCount >= 3 && trustScore < 80) {
      newStatus = 'needs_reverify';
    } else if (
      trustScore >= VERIFICATION_RULES.MIN_TRUST_SCORE &&
      verifiedVoterCount >= VERIFICATION_RULES.MIN_VERIFIED_VOTERS &&
      gpsCheckinCount >= VERIFICATION_RULES.MIN_GPS_CHECKINS
    ) {
      newStatus = 'community_verified';
    } else {
      newStatus = 'pending_review';
    }
  }

  const justUnlockedBlueTick =
    previousStatus !== 'community_verified' &&
    previousStatus !== 'official_partner' &&
    newStatus === 'community_verified';

  await client.query(
    `UPDATE cyber_venues
     SET trust_score = $2,
         verified_voter_count = $3,
         gps_checkin_count = $4,
         flag_count = $5,
         verification_status = $6::varchar,
         updated_at = NOW(),
         verified_at = CASE
           WHEN $6::varchar = 'community_verified' AND verified_at IS NULL THEN NOW()
           ELSE verified_at
         END
     WHERE id = $1`,
    [
      input.venueId,
      trustScore,
      verifiedVoterCount,
      gpsCheckinCount,
      flagCount,
      newStatus,
    ]
  );

  // 5. Reward community contributors
  await client.query(
    `UPDATE users SET karma_score = karma_score + $2 WHERE id = $1`,
    [input.userId, isGpsVerified ? 8 : 3]
  );

  if (justUnlockedBlueTick && venue.submitted_by) {
    await client.query(
      `UPDATE users
       SET karma_score = karma_score + 20,
           trust_weight = LEAST(2.50, trust_weight + 0.10)
       WHERE id = $1`,
      [venue.submitted_by]
    );
  }

  return {
    distanceMeters,
    isGpsVerified,
    appliedScore,
    previousStatus,
    newStatus,
    justUnlockedBlueTick,
    trustScore,
    verifiedVoterCount,
    gpsCheckinCount,
  };
}
