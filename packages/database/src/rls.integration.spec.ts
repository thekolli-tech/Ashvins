import pg from 'pg';

const MIGRATION_URL =
  process.env.TEST_DATABASE_MIGRATION_URL ?? process.env.MIGRATION_DATABASE_URL;
const RUNTIME_URL = process.env.TEST_DATABASE_RUNTIME_URL ?? process.env.DATABASE_URL;
const AUDIT_URL = process.env.TEST_DATABASE_AUDIT_URL ?? process.env.AUDIT_DATABASE_URL;
const hasLiveDb = Boolean(MIGRATION_URL && RUNTIME_URL);

/**
 * Live PostgreSQL RLS, Constraints, Least-Privilege & Audit Immutability Suite.
 *
 * Executes ONLY when isolated development/test PostgreSQL URLs are provided:
 * - TEST_DATABASE_MIGRATION_URL (or DATABASE_MIGRATION_URL) -> ghealth_migrator (schema owner)
 * - TEST_DATABASE_RUNTIME_URL   (or DATABASE_URL)           -> ghealth_app (NOBYPASSRLS runtime)
 * - TEST_DATABASE_AUDIT_URL     (or AUDIT_DATABASE_URL)     -> ghealth_audit_reader (optional)
 *
 * NEVER run against production.
 */
(hasLiveDb ? describe : describe.skip)(
  'PostgreSQL Live RLS, Constraints & Audit Immutability',
  () => {
    let adminClient: pg.Client;
    let appClient: pg.Client;
    let auditClient: pg.Client | null = null;

    const ids = {
      patientAUser: 'aaaa0000-0000-4000-8000-000000000001',
      patientBUser: 'bbbb0000-0000-4000-8000-000000000001',
      guardianUser: 'cccc0000-0000-4000-8000-000000000001',
      unconsentedGuardianUser: 'cccc0000-0000-4000-8000-000000000002',
      partnerAUser: 'dddd0000-0000-4000-8000-0000000000a1',
      partnerBUser: 'dddd0000-0000-4000-8000-0000000000b1',
      supportUser: 'eeee0000-0000-4000-8000-000000000001',
      patientA: 'aaaa0000-0000-4000-8000-000000000002',
      patientB: 'bbbb0000-0000-4000-8000-000000000002',
      partnerA: '33330000-0000-4000-8000-00000000000a',
      partnerB: '33330000-0000-4000-8000-00000000000b',
      docShared: '44440000-0000-4000-8000-000000000001',
      docUnshared: '44440000-0000-4000-8000-000000000002',
      docExpired: '44440000-0000-4000-8000-000000000003',
      alertA: '55550000-0000-4000-8000-000000000001',
      stockA: '66660000-0000-4000-8000-00000000000a',
      stockB: '66660000-0000-4000-8000-00000000000b',
      ticketA: '77770000-0000-4000-8000-000000000001',
      consentShared: '88880000-0000-4000-8000-000000000001',
      consentExpired: '88880000-0000-4000-8000-000000000002',
    };

    beforeAll(async () => {
      if (process.env.NODE_ENV === 'production') {
        throw new Error('Refusing to execute live RLS integration tests in production.');
      }

      adminClient = new pg.Client({ connectionString: MIGRATION_URL });
      appClient = new pg.Client({ connectionString: RUNTIME_URL });
      await adminClient.connect();
      await appClient.connect();

      if (AUDIT_URL) {
        auditClient = new pg.Client({ connectionString: AUDIT_URL });
        await auditClient.connect();
      }

      // FORCE ROW LEVEL SECURITY applies even to ghealth_migrator — set explicit ADMIN fixture context
      await adminClient.query(`SELECT set_config('app.user_id', $1, false)`, [ids.patientAUser]);
      await adminClient.query(`SELECT set_config('app.user_roles', 'ADMIN', false)`);

      await adminClient.query(
        `INSERT INTO users (id, firebase_uid, full_name, phone)
         VALUES ($1, 't-pat-a', 'Test Patient A', '+919900000001'),
                ($2, 't-pat-b', 'Test Patient B', '+919900000002'),
                ($3, 't-guard', 'Test Guardian', '+919900000003'),
                ($4, 't-guard-noconsent', 'Test Unconsented Guardian', '+919900000004'),
                ($5, 't-partner-a', 'Test Partner A Staff', '+919900000005'),
                ($6, 't-partner-b', 'Test Partner B Staff', '+919900000006'),
                ($7, 't-support', 'Test Support Agent', '+919900000007')
         ON CONFLICT DO NOTHING`,
        [
          ids.patientAUser,
          ids.patientBUser,
          ids.guardianUser,
          ids.unconsentedGuardianUser,
          ids.partnerAUser,
          ids.partnerBUser,
          ids.supportUser,
        ],
      );

      await adminClient.query(
        `INSERT INTO patient_profiles (id, user_id) VALUES ($1, $2), ($3, $4) ON CONFLICT DO NOTHING`,
        [ids.patientA, ids.patientAUser, ids.patientB, ids.patientBUser],
      );

      await adminClient.query(
        `INSERT INTO guardian_links (patient_id, guardian_user_id, relationship, status)
         VALUES ($1, $2, 'daughter', 'active'),
                ($1, $3, 'son', 'active')
         ON CONFLICT DO NOTHING`,
        [ids.patientA, ids.guardianUser, ids.unconsentedGuardianUser],
      );

      await adminClient.query(
        `INSERT INTO partners (id, name, partner_type, registration_number, verification_status)
         VALUES ($1, 'Test Pharmacy A', 'pharmacy', 'TEST-PH-A', 'verified'),
                ($2, 'Test Pharmacy B', 'pharmacy', 'TEST-PH-B', 'verified')
         ON CONFLICT DO NOTHING`,
        [ids.partnerA, ids.partnerB],
      );

      await adminClient.query(
        `INSERT INTO partner_members (partner_id, user_id, partner_role, status)
         VALUES ($1, $2, 'pharmacist', 'active'),
                ($3, $4, 'pharmacist', 'active')
         ON CONFLICT DO NOTHING`,
        [ids.partnerA, ids.partnerAUser, ids.partnerB, ids.partnerBUser],
      );

      await adminClient.query(
        `INSERT INTO stock_records (id, partner_id, medicine_name, strength, availability_status, updated_by)
         VALUES ($1, $2, 'Test Med A', '500mg', 'in_stock', $3),
                ($4, $5, 'Test Med B', '250mg', 'low_stock', $6)
         ON CONFLICT DO NOTHING`,
        [ids.stockA, ids.partnerA, ids.partnerAUser, ids.stockB, ids.partnerB, ids.partnerBUser],
      );

      await adminClient.query(
        `INSERT INTO health_documents (id, patient_id, document_type, title, storage_key, mime_type, file_size, checksum_sha256, uploaded_by, source_type, upload_status)
         VALUES ($1, $2, 'prescription', 'Shared Rx', 'test/shared-rx.pdf', 'application/pdf', 100, repeat('a', 64), $3, 'PROVIDER_ISSUED', 'verified'),
                ($4, $2, 'lab_report', 'Unshared Lab', 'test/unshared-lab.pdf', 'application/pdf', 200, repeat('b', 64), $3, 'PROVIDER_ISSUED', 'verified'),
                ($5, $2, 'scan_report', 'Expired Consent Scan', 'test/expired-scan.pdf', 'application/pdf', 300, repeat('c', 64), $3, 'PROVIDER_ISSUED', 'verified')
         ON CONFLICT DO NOTHING`,
        [ids.docShared, ids.patientA, ids.patientAUser, ids.docUnshared, ids.docExpired],
      );

      // Ensure consent grants are in expected starting state on repeated runs
      await adminClient.query(
        `INSERT INTO consent_grants (id, patient_id, grantor_user_id, grantee_user_id, resource_type, resource_id, permission, purpose, status, granted_at, expires_at)
         VALUES ($1, $2, $3, $4, 'health_document', $5, 'VIEW_DOCUMENTS', 'refill', 'active', now() - interval '2 hours', NULL),
                ($6, $2, $3, $4, 'health_document', $7, 'VIEW_DOCUMENTS', 'past review', 'active', now() - interval '2 hours', now() - interval '1 hour')
         ON CONFLICT (id) DO UPDATE SET status = 'active', revoked_at = NULL`,
        [
          ids.consentShared,
          ids.patientA,
          ids.patientAUser,
          ids.guardianUser,
          ids.docShared,
          ids.consentExpired,
          ids.docExpired,
        ],
      );

      await adminClient.query(
        `INSERT INTO care_alerts (id, patient_id, alert_type, title, safe_message, scheduled_at, created_by)
         VALUES ($1, $2, 'medicine', 'Morning', 'Open G-Health', now(), $3)
         ON CONFLICT DO NOTHING`,
        [ids.alertA, ids.patientA, ids.patientAUser],
      );

      await adminClient.query(
        `INSERT INTO support_tickets (id, created_by, patient_id, category, description, status)
         VALUES ($1, $2, $3, 'app_help', 'Need help with reminder tone', 'open')
         ON CONFLICT DO NOTHING`,
        [ids.ticketA, ids.patientAUser, ids.patientA],
      );
    });

    afterAll(async () => {
      if (auditClient) await auditClient.end();
      await appClient.end();
      await adminClient.end();
    });

    async function withUser<T>(
      userId: string,
      roles: string[],
      fn: (client: pg.Client) => Promise<T>,
    ): Promise<T> {
      await appClient.query('BEGIN');
      try {
        await appClient.query(`SELECT set_config('app.user_id', $1, true)`, [userId]);
        await appClient.query(`SELECT set_config('app.user_roles', $1, true)`, [roles.join(',')]);
        return await fn(appClient);
      } finally {
        await appClient.query('ROLLBACK');
      }
    }

    it('runs runtime queries as a NOBYPASSRLS role that does not own protected tables', async () => {
      const roleRes = await appClient.query(
        `SELECT current_user, rolsuper, rolbypassrls FROM pg_roles WHERE rolname = current_user`,
      );
      expect(roleRes.rows[0]?.rolsuper).toBe(false);
      expect(roleRes.rows[0]?.rolbypassrls).toBe(false);

      const ownerRes = await appClient.query(
        `SELECT tablename FROM pg_tables WHERE schemaname = 'public' AND tableowner = current_user`,
      );
      expect(ownerRes.rowCount).toBe(0);
    });

    it('prevents duplicate active guardian relationships', async () => {
      await expect(
        adminClient.query(
          `INSERT INTO guardian_links (patient_id, guardian_user_id, relationship, status)
           VALUES ($1, $2, 'daughter', 'active')`,
          [ids.patientA, ids.guardianUser],
        ),
      ).rejects.toThrow();
    });

    it('prevents invalid appointment date ranges', async () => {
      await expect(
        adminClient.query(
          `INSERT INTO appointments (patient_id, appointment_type, title, scheduled_start, scheduled_end, created_by)
           VALUES ($1, 'follow_up', 'Invalid', '2026-12-28T10:00:00Z', '2026-12-28T09:00:00Z', $2)`,
          [ids.patientA, ids.patientAUser],
        ),
      ).rejects.toThrow();
    });

    it('prevents invalid medicine-plan date ranges', async () => {
      await expect(
        adminClient.query(
          `INSERT INTO medicine_plans (patient_id, medicine_name, schedule, source_type, start_date, end_date, created_by)
           VALUES ($1, 'InvalidMed', '{"frequency":"daily","times":["08:00"],"days":[1]}'::jsonb, 'PATIENT_ENTERED', '2026-12-10', '2026-12-01', $2)`,
          [ids.patientA, ids.patientAUser],
        ),
      ).rejects.toThrow();
    });

    it('prevents duplicate reminder actions via idempotency_key', async () => {
      const key = 'test-idemp-key-001';
      await adminClient.query(
        `INSERT INTO reminder_occurrences (alert_id, scheduled_at, idempotency_key)
         VALUES ($1, now(), $2) ON CONFLICT DO NOTHING`,
        [ids.alertA, key],
      );
      await expect(
        adminClient.query(
          `INSERT INTO reminder_occurrences (alert_id, scheduled_at, idempotency_key)
           VALUES ($1, now(), $2)`,
          [ids.alertA, key],
        ),
      ).rejects.toThrow();
    });

    it('allows patient A to view their own health documents', async () => {
      const res = await withUser(ids.patientAUser, ['PATIENT'], (c) =>
        c.query(`SELECT id FROM health_documents WHERE patient_id = $1 ORDER BY id`, [
          ids.patientA,
        ]),
      );
      expect(res.rows.map((r) => r.id)).toEqual([ids.docShared, ids.docUnshared, ids.docExpired]);
    });

    it('isolates patient B from patient A health documents via RLS', async () => {
      const res = await withUser(ids.patientBUser, ['PATIENT'], (c) =>
        c.query(`SELECT id FROM health_documents WHERE patient_id = $1`, [ids.patientA]),
      );
      expect(res.rowCount).toBe(0);
    });

    it('allows guardian to view ONLY consented unexpired document and denies unshared/expired', async () => {
      const res = await withUser(ids.guardianUser, ['GUARDIAN'], (c) =>
        c.query(`SELECT id FROM health_documents WHERE patient_id = $1`, [ids.patientA]),
      );
      expect(res.rows.map((r) => r.id)).toEqual([ids.docShared]);
    });

    it('denies guardian with active guardian_link when NO consent grant exists', async () => {
      const res = await withUser(ids.unconsentedGuardianUser, ['GUARDIAN'], (c) =>
        c.query(`SELECT id FROM health_documents WHERE patient_id = $1`, [ids.patientA]),
      );
      expect(res.rowCount).toBe(0);
    });

    it('denies guardian after consent revocation', async () => {
      await adminClient.query(
        `UPDATE consent_grants SET status = 'revoked', revoked_at = now() WHERE id = $1`,
        [ids.consentShared],
      );
      const res = await withUser(ids.guardianUser, ['GUARDIAN'], (c) =>
        c.query(`SELECT id FROM health_documents WHERE patient_id = $1`, [ids.patientA]),
      );
      expect(res.rowCount).toBe(0);
    });

    it('isolates partner A stock records from partner B members', async () => {
      const ownRes = await withUser(ids.partnerAUser, ['PHARMACIST'], (c) =>
        c.query(`SELECT id FROM stock_records`),
      );
      expect(ownRes.rows.map((r) => r.id)).toEqual([ids.stockA]);

      const crossRes = await withUser(ids.partnerAUser, ['PHARMACIST'], (c) =>
        c.query(`SELECT id FROM stock_records WHERE partner_id = $1`, [ids.partnerB]),
      );
      expect(crossRes.rowCount).toBe(0);
    });

    it('confines SUPPORT_AGENT to support_tickets and denies health_documents & patient_profiles', async () => {
      const ticketRes = await withUser(ids.supportUser, ['SUPPORT_AGENT'], (c) =>
        c.query(`SELECT id FROM support_tickets WHERE id = $1`, [ids.ticketA]),
      );
      expect(ticketRes.rowCount).toBe(1);

      const docRes = await withUser(ids.supportUser, ['SUPPORT_AGENT'], (c) =>
        c.query(`SELECT id FROM health_documents WHERE patient_id = $1`, [ids.patientA]),
      );
      expect(docRes.rowCount).toBe(0);

      const profileRes = await withUser(ids.supportUser, ['SUPPORT_AGENT'], (c) =>
        c.query(`SELECT id FROM patient_profiles WHERE id = $1`, [ids.patientA]),
      );
      expect(profileRes.rowCount).toBe(0);
    });

    it('enforces default-deny when RLS session context is empty', async () => {
      await appClient.query('BEGIN');
      const res = await appClient.query(`SELECT id FROM health_documents`);
      await appClient.query('ROLLBACK');
      expect(res.rowCount).toBe(0);
    });

    it('rejects UPDATE and DELETE on audit_events and consent_events for both runtime and owner roles', async () => {
      const inserted = await withUser(ids.patientAUser, ['PATIENT'], async (c) => {
        const r = await c.query(
          `INSERT INTO audit_events (actor_id, patient_id, action, resource_type)
           VALUES ($1, $2, 'TEST_EVENT', 'health_document') RETURNING id`,
          [ids.patientAUser, ids.patientA],
        );
        return r.rows[0].id as string;
      });

      // Use adminClient to commit an event we can test UPDATE/DELETE against
      const auditRow = await adminClient.query(
        `INSERT INTO audit_events (actor_id, patient_id, action, resource_type)
         VALUES ($1, $2, 'IMMUTABLE_CHECK', 'health_document') RETURNING id`,
        [ids.patientAUser, ids.patientA],
      );
      const eventId = auditRow.rows[0].id as string;
      expect(typeof inserted).toBe('string');

      await expect(
        appClient.query(`UPDATE audit_events SET action = 'TAMPERED' WHERE id = $1`, [eventId]),
      ).rejects.toThrow(/permission denied/);
      await expect(
        appClient.query(`DELETE FROM audit_events WHERE id = $1`, [eventId]),
      ).rejects.toThrow(/permission denied/);

      // FORCE ROW LEVEL SECURITY has NO UPDATE/DELETE policy on audit_events, so even the
      // table owner (ghealth_migrator, NOBYPASSRLS) affects 0 rows; the BEFORE UPDATE/DELETE
      // trigger also rejects any BYPASSRLS modification.
      const ownerUpd = await adminClient.query(
        `UPDATE audit_events SET action = 'TAMPERED' WHERE id = $1`,
        [eventId],
      );
      expect(ownerUpd.rowCount).toBe(0);
      const ownerDel = await adminClient.query(`DELETE FROM audit_events WHERE id = $1`, [eventId]);
      expect(ownerDel.rowCount).toBe(0);
      const stillIntact = await adminClient.query(
        `SELECT action FROM audit_events WHERE id = $1`,
        [eventId],
      );
      expect(stillIntact.rows[0]?.action).toBe('IMMUTABLE_CHECK');

      const consentEventRow = await adminClient.query(
        `INSERT INTO consent_events (consent_id, actor_id, action)
         VALUES ($1, $2, 'granted') RETURNING id`,
        [ids.consentShared, ids.patientAUser],
      );
      const consentEventId = consentEventRow.rows[0].id as string;

      await expect(
        appClient.query(`UPDATE consent_events SET action = 'revoked' WHERE id = $1`, [
          consentEventId,
        ]),
      ).rejects.toThrow(/permission denied/);
      const ownerConsentDel = await adminClient.query(
        `DELETE FROM consent_events WHERE id = $1`,
        [consentEventId],
      );
      expect(ownerConsentDel.rowCount).toBe(0);
      const consentStillIntact = await adminClient.query(
        `SELECT action FROM consent_events WHERE id = $1`,
        [consentEventId],
      );
      expect(consentStillIntact.rows[0]?.action).toBe('granted');
    });

    it('restricts ghealth_audit_reader to read-only access on audit tables when configured', async () => {
      if (!auditClient) return;
      await auditClient.query('BEGIN');
      await auditClient.query(`SELECT set_config('app.user_roles', 'AUDIT_READER', true)`);
      const readRes = await auditClient.query(`SELECT count(*)::int AS cnt FROM audit_events`);
      expect(readRes.rows[0]?.cnt).toBeGreaterThanOrEqual(0);
      await auditClient.query('ROLLBACK');

      await expect(
        auditClient.query(
          `INSERT INTO audit_events (actor_id, action, resource_type) VALUES ($1, 'BAD', 'test')`,
          [ids.patientAUser],
        ),
      ).rejects.toThrow();

      await expect(auditClient.query(`SELECT id FROM health_documents`)).rejects.toThrow();
    });
  },
);
