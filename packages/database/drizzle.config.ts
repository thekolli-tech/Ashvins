import { defineConfig } from 'drizzle-kit';

export default defineConfig({
  schema: './src/schema/index.ts',
  out: './migrations',
  dialect: 'postgresql',
  strict: true,
  verbose: true,
  dbCredentials: {
    // Migration owner role ONLY — never use the runtime app role for migrations.
    url: process.env.MIGRATION_DATABASE_URL ?? 'postgresql://localhost:5432/ghealth_dev',
  },
});
