import pg from 'pg';

const MIGRATION_URL =
  process.env.TEST_DATABASE_MIGRATION_URL ?? process.env.MIGRATION_DATABASE_URL;
const RUNTIME_URL = process.env.TEST_DATABASE_RUNTIME_URL ?? process.env.DATABASE_URL;
const hasLiveDb = Boolean(MIGRATION_URL && RUNTIME_URL);

/**
 * Prompt 03.1 Live PostgreSQL Security Hardening Suite:
 * - RLS context isolation across pooled connections, rollbacks, and concurrency
 * - Guardian consent enforcement (including negative tests & cross-patient reuse)
 * - Audit fail-closed transaction atomicity
 *
 * Executes strictly against Neon development/test DB using the restricted
 * `ghealth_app` (NOBYPASSRLS) runtime role.
 */
(hasLiveDb ? describe : describe.skip)(
  'Prompt 03.1 Live Security Hardening (Neon ghealth_app)',
  () => {
    let adminClient: pg.Client;
    let pool: pg.Pool;

    const ids = {
      patAUser: '90010000-0000-4000-8000-000000000001',
      patBUser: '90020000-0000-4000-8000-000000000001',
      guardUser: '90030000-0000-4000-8000-000000000001',
      patA: '90010000-0000-4000-8000-000000000002',
      patB: '90020000-0000-4000-8000-000000000002',
      docA1: '90040000-0000-4000-8000-000000000001',
      docB1: '90040000-0000-4000-8000-000000000002',
      partnerA: '90050000-0000-4000-8000-00000000000a',
      stockA: '90060000-0000-4000-8000-00000000000a',
      consentA: '90070000-0000-4000-8000-000000000001',
    };

    beforeAll(async () => {
      if (process.env.NODE_ENV === 'production') {
        throw new Error('Refusing to run security hardening tests in production.');
      }
      adminClient = new pg.Client({ connectionString: MIGRATION_URL });
      pool = new pg.Pool({ connectionString: RUNTIME_URL, max: 2 });
      await adminClient.connect();

      await adminClient.query(`SELECT set_config('app.user_id', $1, false)`, [ids.patAUser]);
      await adminClient.query(`SELECT set_config('app.user_roles', 'ADMIN', false)`);

      await adminClient.query(
        `INSERT INTO users (id, firebase_uid, full_name, phone)
         VALUES ($1, 'sec-pat-a', 'Sec Patient A', '+919800000001'),
                ($2, 'sec-pat-b', 'Sec Patient B', '+919800000002'),
                ($3, 'sec-guard', 'Sec Guardian', '+919800000003')
         ON CONFLICT DO NOTHING`,
        [ids.patAUser, ids.patBUser, ids.guardUser],
      );
      await adminClient.query(
        `INSERT INTO patient_profiles (id, user_id) VALUES ($1, $2), ($3, $4) ON CONFLICT DO NOTHING`,
        [ids.patA, ids.patAUser, ids.patB, ids.patBUser],
      );
      await adminClient.query(
        `INSERT INTO guardian_links (patient_id, guardian_user_id, guardian_phone, relationship, status)
         VALUES ($1, $2, '+919800000003', 'daughter', 'active')
         ON CONFLICT DO NOTHING`,
        [ids.patA, ids.guardUser],
      );
      await adminClient.query(
        `INSERT INTO health_documents (id, patient_id, document_type, title, storage_key, mime_type, file_size, checksum_sha256, uploaded_by, source_type, upload_status)
         VALUES ($1, $2, 'prescription', 'Sec Doc A', 'sec/doc-a.pdf', 'application/pdf', 100, repeat('d', 64), $3, 'PROVIDER_ISSUED', 'verified'),
                ($4, $5, 'prescription', 'Sec Doc B', 'sec/doc-b.pdf', 'application/pdf', 100, repeat('e', 64), $6, 'PROVIDER_ISSUED', 'verified')
         ON CONFLICT DO NOTHING`,
        [ids.docA1, ids.patA, ids.patAUser, ids.docB1, ids.patB, ids.patBUser],
      );
      await adminClient.query(
        `INSERT INTO partners (id, name, partner_type, registration_number, verification_status)
         VALUES ($1, 'Sec Partner A', 'pharmacy', 'SEC-PH-A', 'verified')
         ON CONFLICT DO NOTHING`,
        [ids.partnerA],
      );
      await adminClient.query(
        `INSERT INTO stock_records (id, partner_id, medicine_name, strength, availability_status, updated_by)
         VALUES ($1, $2, 'Sec Med A', '100mg', 'in_stock', $3)
         ON CONFLICT DO NOTHING`,
        [ids.stockA, ids.partnerA, ids.patAUser],
      );
      // Reset any previous consent row for clean repeatable runs
      await adminClient.query(
        `INSERT INTO consent_grants (id, patient_id, grantor_user_id, grantee_user_id, resource_type, resource_id, permission, purpose, status)
         VALUES ($1, $2, $3, $4, 'health_document', $5, 'VIEW_DOCUMENTS', 'sec check', 'revoked')
         ON CONFLICT (id) DO UPDATE SET status = 'revoked', expires_at = NULL`,
        [ids.consentA, ids.patA, ids.patAUser, ids.guardUser, ids.docA1],
      );
    });

    afterAll(async () => {
      await pool.end();
      await adminClient.end();
    });

    it('clears transaction-local RLS identity on commit/rollback so pooled connection reuse cannot leak', async () => {
      const client = await pool.connect();
      try {
        // User A runs a protected query
        await client.query('BEGIN');
        await client.query(`SELECT set_config('app.user_id', $1, true)`, [ids.patAUser]);
        await client.query(`SELECT set_config('app.user_roles', 'PATIENT', true)`);
        const resA = await client.query(`SELECT id FROM health_documents WHERE id = $1`, [ids.docA1]);
        expect(resA.rowCount).toBe(1);
        await client.query('COMMIT');

        // Same physical connection immediately checks identity WITHOUT setting GUCs
        await client.query('BEGIN');
        const leakedSetting = await client.query(
          `SELECT current_setting('app.user_id', true) AS uid`,
        );
        expect(leakedSetting.rows[0]?.uid ?? '').toBe('');
        const deniedRes = await client.query(`SELECT id FROM health_documents WHERE id = $1`, [
          ids.docA1,
        ]);
        expect(deniedRes.rowCount).toBe(0);
        await client.query('ROLLBACK');

        // User B on the same physical connection sees ONLY docB1, NEVER docA1
        await client.query('BEGIN');
        await client.query(`SELECT set_config('app.user_id', $1, true)`, [ids.patBUser]);
        await client.query(`SELECT set_config('app.user_roles', 'PATIENT', true)`);
        const resB = await client.query(`SELECT id FROM health_documents WHERE id IN ($1, $2)`, [
          ids.docA1,
          ids.docB1,
        ]);
        expect(resB.rows.map((r) => r.id)).toEqual([ids.docB1]);
        await client.query('ROLLBACK');
      } finally {
        client.release();
      }
    });

    it('isolates concurrent pooled requests running as different users', async () => {
      const runAs = async (uid: string, targetDoc: string) => {
        const client = await pool.connect();
        try {
          await client.query('BEGIN');
          await client.query(`SELECT set_config('app.user_id', $1, true)`, [uid]);
          await client.query(`SELECT set_config('app.user_roles', 'PATIENT', true)`);
          const res = await client.query(`SELECT id FROM health_documents WHERE id = $1`, [
            targetDoc,
          ]);
          await client.query('ROLLBACK');
          return res.rows.map((r) => r.id);
        } finally {
          client.release();
        }
      };

      const [aOwn, aCross, bOwn, bCross] = await Promise.all([
        runAs(ids.patAUser, ids.docA1),
        runAs(ids.patAUser, ids.docB1),
        runAs(ids.patBUser, ids.docB1),
        runAs(ids.patBUser, ids.docA1),
      ]);

      expect(aOwn).toEqual([ids.docA1]);
      expect(aCross).toEqual([]);
      expect(bOwn).toEqual([ids.docB1]);
      expect(bCross).toEqual([]);
    });

    it('denies access to partner stock_records when user is not an active partner member', async () => {
      const client = await pool.connect();
      try {
        await client.query('BEGIN');
        await client.query(`SELECT set_config('app.user_id', $1, true)`, [ids.patBUser]);
        await client.query(`SELECT set_config('app.user_roles', 'PHARMACIST', true)`);
        // Even if app.partner_ids were tampered with, RLS checks partner_members table!
        await client.query(`SELECT set_config('app.partner_ids', $1, true)`, [ids.partnerA]);
        const res = await client.query(`SELECT id FROM stock_records WHERE partner_id = $1`, [
          ids.partnerA,
        ]);
        expect(res.rowCount).toBe(0);
        await client.query('ROLLBACK');
      } finally {
        client.release();
      }
    });

    it('prevents a guardian from granting consent on behalf of the patient', async () => {
      const client = await pool.connect();
      try {
        await client.query('BEGIN');
        await client.query(`SELECT set_config('app.user_id', $1, true)`, [ids.guardUser]);
        await client.query(`SELECT set_config('app.user_roles', 'GUARDIAN', true)`);
        await expect(
          client.query(
            `INSERT INTO consent_grants (patient_id, grantor_user_id, grantee_user_id, resource_type, resource_id, permission, purpose, status)
             VALUES ($1, $2, $2, 'health_document', $3, 'VIEW_DOCUMENTS', 'self-grant attempt', 'active')`,
            [ids.patA, ids.guardUser, ids.docA1],
          ),
        ).rejects.toThrow(/row-level security/);
        await client.query('ROLLBACK');
      } finally {
        client.release();
      }
    });

    it('denies cross-patient consent reuse (Patient A consent cannot unlock Patient B doc)', async () => {
      await adminClient.query(
        `UPDATE consent_grants SET status = 'active', expires_at = NULL WHERE id = $1`,
        [ids.consentA],
      );
      const client = await pool.connect();
      try {
        await client.query('BEGIN');
        await client.query(`SELECT set_config('app.user_id', $1, true)`, [ids.guardUser]);
        await client.query(`SELECT set_config('app.user_roles', 'GUARDIAN', true)`);
        const resA = await client.query(`SELECT id FROM health_documents WHERE id = $1`, [ids.docA1]);
        const resB = await client.query(`SELECT id FROM health_documents WHERE id = $1`, [ids.docB1]);
        expect(resA.rowCount).toBe(1);
        expect(resB.rowCount).toBe(0);
        await client.query('ROLLBACK');
      } finally {
        client.release();
        await adminClient.query(`UPDATE consent_grants SET status = 'revoked' WHERE id = $1`, [
          ids.consentA,
        ]);
      }
    });

    it('rolls back user/role/guardian mutations when required audit_events insert fails (fail-closed)', async () => {
      const tempUserId = '90090000-0000-4000-8000-000000000001';
      const client = await pool.connect();
      try {
        await client.query('BEGIN');
        await client.query(`SELECT set_config('app.user_id', $1, true)`, [tempUserId]);
        await client.query(`SELECT set_config('app.user_roles', 'PATIENT', true)`);

        await client.query(
          `INSERT INTO users (id, firebase_uid, full_name, phone)
           VALUES ($1, 'sec-rollback-user', 'Rollback Test', '+919800000099')`,
          [tempUserId],
        );
        // Intentionally trigger an audit insert failure (actor_id mismatch violates RLS WITH CHECK)
        await expect(
          client.query(
            `INSERT INTO audit_events (actor_id, action, resource_type)
             VALUES ($1, 'FORCED_FAIL', 'user')`,
            [ids.patAUser],
          ),
        ).rejects.toThrow(/row-level security/);
        await client.query('ROLLBACK');
      } finally {
        client.release();
      }

      const verifyGone = await adminClient.query(`SELECT id FROM users WHERE id = $1`, [
        tempUserId,
      ]);
      expect(verifyGone.rowCount).toBe(0);
    });
  },
);
