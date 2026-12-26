import pg from 'pg';

const MIGRATION_URL =
  process.env.TEST_DATABASE_MIGRATION_URL ?? process.env.MIGRATION_DATABASE_URL;
const RUNTIME_URL = process.env.TEST_DATABASE_RUNTIME_URL ?? process.env.DATABASE_URL;
const hasLiveDb = Boolean(MIGRATION_URL && RUNTIME_URL);

/**
 * Prompt 06 Live PostgreSQL Pharmacy Tenant Isolation & Refill Privacy Suite
 * Executes strictly as `ghealth_app` (NOBYPASSRLS) against Neon `g-health-dev`.
 */
(hasLiveDb ? describe : describe.skip)(
  'Prompt 06 Pharmacy Portal Isolation & Refill RLS (Neon ghealth_app)',
  () => {
    let adminClient: pg.Client;
    let pool: pg.Pool;

    const ids = {
      patUser: 'a1010000-0000-4000-8000-000000000001',
      pharmAUser: 'a1020000-0000-4000-8000-000000000001',
      pharmBUser: 'a1030000-0000-4000-8000-000000000001',
      patProfile: 'a1010000-0000-4000-8000-000000000002',
      partnerA: 'a1040000-0000-4000-8000-00000000000a',
      partnerB: 'a1040000-0000-4000-8000-00000000000b',
      stockA: 'a1050000-0000-4000-8000-00000000000a',
      stockB: 'a1050000-0000-4000-8000-00000000000b',
      medPlan: 'a1060000-0000-4000-8000-000000000001',
      refillA: 'a1070000-0000-4000-8000-00000000000a',
      refillB: 'a1070000-0000-4000-8000-00000000000b',
      docPrivate: 'a1080000-0000-4000-8000-000000000001',
    };

    beforeAll(async () => {
      adminClient = new pg.Client({ connectionString: MIGRATION_URL });
      pool = new pg.Pool({ connectionString: RUNTIME_URL, max: 2 });
      await adminClient.connect();
      await adminClient.query(`SELECT set_config('app.user_id', $1, false)`, [ids.patUser]);
      await adminClient.query(`SELECT set_config('app.user_roles', 'ADMIN', false)`);

      await adminClient.query(
        `INSERT INTO users (id, firebase_uid, full_name, phone)
         VALUES ($1, 'p6-pat', 'P6 Patient', '+919500000001'),
                ($2, 'p6-pharm-a', 'P6 Pharm A', '+919500000002'),
                ($3, 'p6-pharm-b', 'P6 Pharm B', '+919500000003')
         ON CONFLICT DO NOTHING`,
        [ids.patUser, ids.pharmAUser, ids.pharmBUser],
      );
      await adminClient.query(
        `INSERT INTO patient_profiles (id, user_id) VALUES ($1, $2) ON CONFLICT DO NOTHING`,
        [ids.patProfile, ids.patUser],
      );
      await adminClient.query(
        `INSERT INTO partners (id, name, partner_type, registration_number, verification_status)
         VALUES ($1, 'P6 Store A', 'pharmacy', 'P6-KA-A', 'verified'),
                ($2, 'P6 Store B', 'pharmacy', 'P6-KA-B', 'verified')
         ON CONFLICT DO NOTHING`,
        [ids.partnerA, ids.partnerB],
      );
      await adminClient.query(
        `INSERT INTO partner_members (partner_id, user_id, partner_role, status)
         VALUES ($1, $2, 'owner', 'active'),
                ($3, $4, 'owner', 'active')
         ON CONFLICT DO NOTHING`,
        [ids.partnerA, ids.pharmAUser, ids.partnerB, ids.pharmBUser],
      );
      await adminClient.query(
        `INSERT INTO stock_records (id, partner_id, medicine_name, strength, availability_status, updated_by)
         VALUES ($1, $2, 'P6 Med A', '500mg', 'in_stock', $3),
                ($4, $5, 'P6 Med B', '250mg', 'low_stock', $6)
         ON CONFLICT DO NOTHING`,
        [ids.stockA, ids.partnerA, ids.pharmAUser, ids.stockB, ids.partnerB, ids.pharmBUser],
      );
      await adminClient.query(
        `INSERT INTO medicine_plans (id, patient_id, medicine_name, schedule, source_type, start_date, timezone, created_by)
         VALUES ($1, $2, 'P6 Plan', '{"frequency":"daily","times":["08:00"],"days":[1,2,3,4,5,6,7]}'::jsonb, 'PATIENT_ENTERED', '2026-12-26', 'Asia/Kolkata', $3)
         ON CONFLICT DO NOTHING`,
        [ids.medPlan, ids.patProfile, ids.patUser],
      );
      await adminClient.query(
        `INSERT INTO refill_requests (id, patient_id, medicine_plan_id, pharmacy_partner_id, status)
         VALUES ($1, $2, $3, $4, 'pending'),
                ($5, $2, $3, $6, 'pending')
         ON CONFLICT DO NOTHING`,
        [ids.refillA, ids.patProfile, ids.medPlan, ids.partnerA, ids.refillB, ids.partnerB],
      );
      await adminClient.query(
        `INSERT INTO health_documents (id, patient_id, document_type, title, storage_key, mime_type, file_size, checksum_sha256, uploaded_by, source_type, upload_status)
         VALUES ($1, $2, 'lab_report', 'P6 Private Lab', 'p6/private-lab.pdf', 'application/pdf', 1200, repeat('9', 64), $3, 'PROVIDER_ISSUED', 'verified')
         ON CONFLICT DO NOTHING`,
        [ids.docPrivate, ids.patProfile, ids.patUser],
      );
    });

    afterAll(async () => {
      await pool.end();
      await adminClient.end();
    });

    async function asPartner<T>(userId: string, fn: (c: pg.PoolClient) => Promise<T>) {
      const client = await pool.connect();
      try {
        await client.query('BEGIN');
        await client.query(`SELECT set_config('app.user_id', $1, true)`, [userId]);
        await client.query(`SELECT set_config('app.user_roles', 'PHARMACIST', true)`);
        const res = await fn(client);
        await client.query('ROLLBACK');
        return res;
      } finally {
        client.release();
      }
    }

    it('isolates pharmacy A stock records and refill requests from pharmacy B', async () => {
      const stock = await asPartner(ids.pharmAUser, (c) =>
        c.query(`SELECT id FROM stock_records WHERE id IN ($1, $2)`, [ids.stockA, ids.stockB]),
      );
      expect(stock.rows.map((r) => r.id)).toEqual([ids.stockA]);

      const refills = await asPartner(ids.pharmAUser, (c) =>
        c.query(`SELECT id FROM refill_requests WHERE id IN ($1, $2)`, [ids.refillA, ids.refillB]),
      );
      expect(refills.rows.map((r) => r.id)).toEqual([ids.refillA]);
    });

    it('prevents pharmacy staff from browsing unrelated patient health documents', async () => {
      const docs = await asPartner(ids.pharmAUser, (c) =>
        c.query(`SELECT id FROM health_documents WHERE id = $1`, [ids.docPrivate]),
      );
      expect(docs.rowCount).toBe(0);
    });
  },
);
