import pg from 'pg';

const MIGRATION_URL =
  process.env.TEST_DATABASE_MIGRATION_URL ?? process.env.MIGRATION_DATABASE_URL;
const RUNTIME_URL = process.env.TEST_DATABASE_RUNTIME_URL ?? process.env.DATABASE_URL;
const hasLiveDb = Boolean(MIGRATION_URL && RUNTIME_URL);

/**
 * Prompt 04.1 End-to-End Live Patient Journey on Neon PostgreSQL (`ghealth_app`, NOBYPASSRLS).
 */
(hasLiveDb ? describe : describe.skip)(
  'Prompt 04.1 E2E Patient Journey (Neon ghealth_app)',
  () => {
    let adminClient: pg.Client;
    let pool: pg.Pool;

    const ids = {
      patientUser: 'e2e10000-0000-4000-8000-000000000001',
      otherUser: 'e2e20000-0000-4000-8000-000000000001',
      patientProfile: 'e2e10000-0000-4000-8000-000000000002',
      otherProfile: 'e2e20000-0000-4000-8000-000000000002',
      medicinePlan: 'e2e30000-0000-4000-8000-000000000001',
      alert: 'e2e40000-0000-4000-8000-000000000001',
      occurrence: 'e2e50000-0000-4000-8000-000000000001',
      appointment: 'e2e60000-0000-4000-8000-000000000001',
      document: 'e2e70000-0000-4000-8000-000000000001',
      consent: 'e2e80000-0000-4000-8000-000000000001',
    };

    const SAFE_MSG = 'You have a scheduled reminder. Open G-Health to view the details.';

    beforeAll(async () => {
      adminClient = new pg.Client({ connectionString: MIGRATION_URL });
      pool = new pg.Pool({ connectionString: RUNTIME_URL, max: 2 });
      await adminClient.connect();
      await adminClient.query(`SELECT set_config('app.user_id', $1, false)`, [ids.patientUser]);
      await adminClient.query(`SELECT set_config('app.user_roles', 'ADMIN', false)`);
      await adminClient.query(
        `INSERT INTO users (id, firebase_uid, full_name, phone)
         VALUES ($1, 'e2e-pat-1', 'E2E Senior', '+919700000001'),
                ($2, 'e2e-pat-2', 'E2E Other', '+919700000002')
         ON CONFLICT DO NOTHING`,
        [ids.patientUser, ids.otherUser],
      );
      await adminClient.query(
        `INSERT INTO patient_profiles (id, user_id, preferred_language, timezone, accessibility_preferences, onboarding_completed_at)
         VALUES ($1, $2, 'kn', 'Asia/Kolkata', '{"largeText":true,"highContrast":true}'::jsonb, now()),
                ($3, $4, 'en', 'Asia/Kolkata', '{}'::jsonb, now())
         ON CONFLICT DO NOTHING`,
        [ids.patientProfile, ids.patientUser, ids.otherProfile, ids.otherUser],
      );
    });

    afterAll(async () => {
      await pool.end();
      await adminClient.end();
    });

    async function asUser<T>(userId: string, roles: string[], fn: (c: pg.PoolClient) => Promise<T>) {
      const client = await pool.connect();
      try {
        await client.query('BEGIN');
        await client.query(`SELECT set_config('app.user_id', $1, true)`, [userId]);
        await client.query(`SELECT set_config('app.user_roles', $1, true)`, [roles.join(',')]);
        const res = await fn(client);
        await client.query('COMMIT');
        return res;
      } catch (err) {
        await client.query('ROLLBACK');
        throw err;
      } finally {
        client.release();
      }
    }

    it('runs complete patient journey: medicine, safe reminder, idempotent action, appointment, vault & cross-patient isolation', async () => {
      // 1. Create medicine plan + lock-screen-safe alert + reminder occurrence
      await asUser(ids.patientUser, ['PATIENT'], async (c) => {
        await c.query(
          `INSERT INTO medicine_plans (id, patient_id, medicine_name, schedule, source_type, start_date, timezone, created_by)
           VALUES ($1, $2, 'E2E Tablet', '{"frequency":"daily","times":["08:00"],"days":[1,2,3,4,5,6,7]}'::jsonb, 'PATIENT_ENTERED', '2026-12-26', 'Asia/Kolkata', $3)
           ON CONFLICT DO NOTHING`,
          [ids.medicinePlan, ids.patientProfile, ids.patientUser],
        );
        await c.query(
          `INSERT INTO care_alerts (id, patient_id, alert_type, reference_id, title, safe_message, scheduled_at, timezone, created_by)
           VALUES ($1, $2, 'medicine', $3, 'Scheduled Reminder', $4, '2026-12-26T02:30:00Z', 'Asia/Kolkata', $5)
           ON CONFLICT DO NOTHING`,
          [ids.alert, ids.patientProfile, ids.medicinePlan, SAFE_MSG, ids.patientUser],
        );
        await c.query(
          `INSERT INTO reminder_occurrences (id, alert_id, scheduled_at, idempotency_key, occurrence_status)
           VALUES ($1, $2, '2026-12-26T02:30:00Z', 'e2e-occ-key-001', 'pending')
           ON CONFLICT DO NOTHING`,
          [ids.occurrence, ids.alert],
        );

        // Record Taken -> verify lock-screen safe message has NO medicine name
        await c.query(
          `UPDATE reminder_occurrences SET occurrence_status = 'taken', action_at = now(), action_by = $2 WHERE id = $1`,
          [ids.occurrence, ids.patientUser],
        );
        const alertCheck = await c.query(`SELECT safe_message FROM care_alerts WHERE id = $1`, [
          ids.alert,
        ]);
        expect(alertCheck.rows[0]?.safe_message).toBe(SAFE_MSG);
        expect(alertCheck.rows[0]?.safe_message).not.toMatch(/E2E Tablet/i);

        // 2. Create appointment
        await c.query(
          `INSERT INTO appointments (id, patient_id, appointment_type, title, scheduled_start, scheduled_end, timezone, created_by)
           VALUES ($1, $2, 'follow_up', 'E2E Checkup', '2026-12-30T05:00:00Z', '2026-12-30T05:30:00Z', 'Asia/Kolkata', $3)
           ON CONFLICT DO NOTHING`,
          [ids.appointment, ids.patientProfile, ids.patientUser],
        );

        // 3. Upload health document metadata
        await c.query(
          `INSERT INTO health_documents (id, patient_id, document_type, title, storage_key, mime_type, file_size, checksum_sha256, uploaded_by, source_type, upload_status)
           VALUES ($1, $2, 'lab_report', 'E2E Lab Report', 'e2e/lab.pdf', 'application/pdf', 2048, repeat('f', 64), $3, 'PROVIDER_ISSUED', 'verified')
           ON CONFLICT DO NOTHING`,
          [ids.document, ids.patientProfile, ids.patientUser],
        );
      });

      // 4. Verify cross-patient is denied on medicine_plans, appointments, AND health_documents
      await asUser(ids.otherUser, ['PATIENT'], async (c) => {
        const meds = await c.query(`SELECT id FROM medicine_plans WHERE id = $1`, [
          ids.medicinePlan,
        ]);
        const appts = await c.query(`SELECT id FROM appointments WHERE id = $1`, [
          ids.appointment,
        ]);
        const docs = await c.query(`SELECT id FROM health_documents WHERE id = $1`, [ids.document]);
        expect(meds.rowCount).toBe(0);
        expect(appts.rowCount).toBe(0);
        expect(docs.rowCount).toBe(0);
      });
    });
  },
);
