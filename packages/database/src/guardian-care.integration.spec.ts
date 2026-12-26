import pg from 'pg';

const MIGRATION_URL =
  process.env.TEST_DATABASE_MIGRATION_URL ?? process.env.MIGRATION_DATABASE_URL;
const RUNTIME_URL = process.env.TEST_DATABASE_RUNTIME_URL ?? process.env.DATABASE_URL;
const hasLiveDb = Boolean(MIGRATION_URL && RUNTIME_URL);

/**
 * Prompt 05 Live PostgreSQL Guardian Care, Multi-Patient Isolation,
 * Care Notes & Daily Check-ins RLS Suite (Neon `ghealth_app`, NOBYPASSRLS).
 */
(hasLiveDb ? describe : describe.skip)(
  'Prompt 05 Guardian Care RLS & Consent Enforcement (Neon ghealth_app)',
  () => {
    let adminClient: pg.Client;
    let pool: pg.Pool;

    const ids = {
      pat1User: 'f1010000-0000-4000-8000-000000000001',
      pat2User: 'f1020000-0000-4000-8000-000000000001',
      guardUser: 'f1030000-0000-4000-8000-000000000001',
      pat1: 'f1010000-0000-4000-8000-000000000002',
      pat2: 'f1020000-0000-4000-8000-000000000002',
      note1: 'f1040000-0000-4000-8000-000000000001',
      note2: 'f1040000-0000-4000-8000-000000000002',
      checkin1: 'f1050000-0000-4000-8000-000000000001',
      checkin2: 'f1050000-0000-4000-8000-000000000002',
      consentNote1: 'f1060000-0000-4000-8000-000000000001',
      consentCheckin1: 'f1060000-0000-4000-8000-000000000002',
    };

    beforeAll(async () => {
      adminClient = new pg.Client({ connectionString: MIGRATION_URL });
      pool = new pg.Pool({ connectionString: RUNTIME_URL, max: 2 });
      await adminClient.connect();
      await adminClient.query(`SELECT set_config('app.user_id', $1, false)`, [ids.pat1User]);
      await adminClient.query(`SELECT set_config('app.user_roles', 'ADMIN', false)`);

      await adminClient.query(
        `INSERT INTO users (id, firebase_uid, full_name, phone)
         VALUES ($1, 'p5-pat-1', 'P5 Patient 1', '+919600000001'),
                ($2, 'p5-pat-2', 'P5 Patient 2', '+919600000002'),
                ($3, 'p5-guard', 'P5 Guardian', '+919600000003')
         ON CONFLICT DO NOTHING`,
        [ids.pat1User, ids.pat2User, ids.guardUser],
      );
      await adminClient.query(
        `INSERT INTO patient_profiles (id, user_id) VALUES ($1, $2), ($3, $4) ON CONFLICT DO NOTHING`,
        [ids.pat1, ids.pat1User, ids.pat2, ids.pat2User],
      );
      await adminClient.query(
        `INSERT INTO guardian_links (patient_id, guardian_user_id, guardian_phone, relationship, status)
         VALUES ($1, $2, '+919600000003', 'daughter', 'active'),
                ($3, $2, '+919600000003', 'daughter', 'active')
         ON CONFLICT DO NOTHING`,
        [ids.pat1, ids.guardUser, ids.pat2],
      );
      await adminClient.query(
        `INSERT INTO care_notes (id, patient_id, author_id, note, visibility)
         VALUES ($1, $2, $3, 'Pat 1 shared note', 'guardians')
         ON CONFLICT DO NOTHING`,
        [ids.note1, ids.pat1, ids.pat1User],
      );
      await adminClient.query(`SELECT set_config('app.user_id', $1, false)`, [ids.pat2User]);
      await adminClient.query(
        `INSERT INTO care_notes (id, patient_id, author_id, note, visibility)
         VALUES ($1, $2, $3, 'Pat 2 unshared note', 'guardians')
         ON CONFLICT DO NOTHING`,
        [ids.note2, ids.pat2, ids.pat2User],
      );
      await adminClient.query(`SELECT set_config('app.user_id', $1, false)`, [ids.pat1User]);
      await adminClient.query(
        `INSERT INTO daily_checkins (id, patient_id, scheduled_at, completed_at, status)
         VALUES ($1, $2, now(), now(), 'completed'),
                ($3, $4, now(), now(), 'completed')
         ON CONFLICT DO NOTHING`,
        [ids.checkin1, ids.pat1, ids.checkin2, ids.pat2],
      );
      // Grant guardian VIEW_CARE_STATUS ONLY on pat1's note1 & checkin1 — NEVER on pat2
      await adminClient.query(
        `INSERT INTO consent_grants (id, patient_id, grantor_user_id, grantee_user_id, resource_type, resource_id, permission, purpose, status)
         VALUES ($1, $2, $3, $4, 'care_note', $5, 'VIEW_CARE_STATUS', 'family updates', 'active'),
                ($6, $2, $3, $4, 'daily_checkin', $7, 'VIEW_CARE_STATUS', 'daily wellbeing', 'active')
         ON CONFLICT (id) DO UPDATE SET status = 'active', revoked_at = NULL`,
        [
          ids.consentNote1,
          ids.pat1,
          ids.pat1User,
          ids.guardUser,
          ids.note1,
          ids.consentCheckin1,
          ids.checkin1,
        ],
      );
    });

    afterAll(async () => {
      await pool.end();
      await adminClient.end();
    });

    async function asGuardian<T>(fn: (c: pg.PoolClient) => Promise<T>) {
      const client = await pool.connect();
      try {
        await client.query('BEGIN');
        await client.query(`SELECT set_config('app.user_id', $1, true)`, [ids.guardUser]);
        await client.query(`SELECT set_config('app.user_roles', 'GUARDIAN', true)`);
        const res = await fn(client);
        await client.query('ROLLBACK');
        return res;
      } finally {
        client.release();
      }
    }

    it('permits multi-patient guardian to see ONLY consented pat1 care note & check-in, denying pat2', async () => {
      const notes = await asGuardian((c) =>
        c.query(`SELECT id FROM care_notes WHERE id IN ($1, $2)`, [ids.note1, ids.note2]),
      );
      expect(notes.rows.map((r) => r.id)).toEqual([ids.note1]);

      const checkins = await asGuardian((c) =>
        c.query(`SELECT id FROM daily_checkins WHERE id IN ($1, $2)`, [ids.checkin1, ids.checkin2]),
      );
      expect(checkins.rows.map((r) => r.id)).toEqual([ids.checkin1]);
    });

    it('immediately denies guardian care_note & daily_checkin access after consent revocation', async () => {
      await adminClient.query(
        `UPDATE consent_grants SET status = 'revoked', revoked_at = now() WHERE id IN ($1, $2)`,
        [ids.consentNote1, ids.consentCheckin1],
      );

      const notes = await asGuardian((c) =>
        c.query(`SELECT id FROM care_notes WHERE id = $1`, [ids.note1]),
      );
      const checkins = await asGuardian((c) =>
        c.query(`SELECT id FROM daily_checkins WHERE id = $1`, [ids.checkin1]),
      );
      expect(notes.rowCount).toBe(0);
      expect(checkins.rowCount).toBe(0);
    });
  },
);
