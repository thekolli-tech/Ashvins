import { assertRestrictedRuntimeRole } from './database.service';

describe('assertRestrictedRuntimeRole', () => {
  it('allows restricted ghealth_app role', () => {
    expect(() =>
      assertRestrictedRuntimeRole('postgresql://ghealth_app:secret@ep.neon.tech/ghealth?sslmode=require'),
    ).not.toThrow();
  });

  it('rejects owner, migrator, postgres, and neondb_owner roles in production', () => {
    expect(() =>
      assertRestrictedRuntimeRole('postgresql://ghealth_owner:secret@ep.neon.tech/ghealth'),
    ).toThrow(/restricted NOBYPASSRLS/);
    expect(() =>
      assertRestrictedRuntimeRole('postgresql://ghealth_migrator:secret@ep.neon.tech/ghealth'),
    ).toThrow(/restricted NOBYPASSRLS/);
    expect(() =>
      assertRestrictedRuntimeRole('postgresql://neondb_owner:secret@ep.neon.tech/ghealth'),
    ).toThrow(/restricted NOBYPASSRLS/);
    expect(() =>
      assertRestrictedRuntimeRole('postgresql://postgres:secret@ep.neon.tech/ghealth'),
    ).toThrow(/restricted NOBYPASSRLS/);
  });
});
