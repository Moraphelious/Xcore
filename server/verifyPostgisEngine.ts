import { pool } from './db.js';
import {
  VERIFICATION_RULES,
  recordAndEvaluateVenueVerification,
} from './verificationEngine.js';

/**
 * Automated PostGIS Spatial & Anti-Sybil Verification Engine Test
 * Runs inside a rolled-back transaction so seed data remains untouched.
 */
async function runPostgisVerificationTests() {
  const client = await pool.connect();
  try {
    console.log('1. Checking PostGIS spatial extension...');
    const ext = await client.query('SELECT PostGIS_Version() AS v');
    console.log('   PostGIS Version:', ext.rows[0].v);

    await client.query('BEGIN');

    // Target pending venue: Tuấn Net Cỏ Ngõ Tự Do — Bách Khoa (105.8438, 21.0008), currently 1/2 GPS check-ins
    const venueId = '22222222-2222-4222-8222-222222222203';
    const voterId = '11111111-1111-4111-8111-111111111101'; // @moraphelious (trust_weight 1.80, 4 linked PC+Mobile games)

    // Test A: Far coordinates (~1.35km away) -> PostGIS ST_Distance must exceed 200m -> isGpsVerified = false, stays pending_review
    const farOutcome = await recordAndEvaluateVenueVerification(client, {
      venueId,
      userId: voterId,
      voteType: 'approve',
      userLat: 21.0008 + 0.0115,
      userLng: 105.8438 + 0.0045,
      hasPhotoProof: false,
      comment: 'Remote vote without physical presence',
    });

    console.log('2. Test >200m Far Vote:', farOutcome);
    if (farOutcome.isGpsVerified || farOutcome.newStatus !== 'pending_review') {
      throw new Error('Expected >200m vote NOT to count as GPS check-in or unlock Tích Xanh!');
    }

    // Test B: Physical presence coordinates (~34m from Ngõ Tự Do) -> PostGIS ST_Distance <= 200m -> gpsCheckinCount becomes 2/2 -> unlocks community_verified!
    const nearOutcome = await recordAndEvaluateVenueVerification(client, {
      venueId,
      userId: voterId,
      voteType: 'approve',
      userLat: 21.0008 + 0.00024,
      userLng: 105.8438 + 0.00018,
      hasPhotoProof: true,
      priceConfirmedVnd: 7000,
      comment: 'Check-in thực tế tại Ngõ Tự Do, màn 240Hz mượt!',
    });

    console.log('3. Test <=200m Physical GPS Check-in:', nearOutcome);
    if (
      !nearOutcome.isGpsVerified ||
      nearOutcome.gpsCheckinCount < VERIFICATION_RULES.MIN_GPS_CHECKINS ||
      nearOutcome.newStatus !== 'community_verified' ||
      !nearOutcome.justUnlockedBlueTick
    ) {
      throw new Error('Expected 2nd physical GPS check-in to unlock Tích Xanh Cộng Đồng!');
    }

    console.log('✓ All PostGIS Spatial & Tích Xanh Verification tests PASSED!');
  } finally {
    await client.query('ROLLBACK');
    client.release();
    await pool.end();
  }
}

runPostgisVerificationTests().catch((err) => {
  console.error('PostGIS Test Failed:', err);
  process.exit(1);
});
