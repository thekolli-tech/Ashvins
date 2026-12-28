# JIYA ONE — Care, connected.

Modular Phase 1 MVP monorepo by **Genemax IT Solution Private Limited**.  
AI Layer: **Skydive** · Languages at launch: **English (`en`) & Kannada (`kn`)** · Platform: **Android-first**.

## Repository Layout

```text
g-health/
├── apps/
│   ├── mobile/        # Patient & Guardian Android app (React Native + Expo prebuild)
│   ├── admin/         # Admin Web Console (React + Vite + Tailwind CSS)
│   └── api/           # Authoritative backend API (NestJS + OpenAPI/Swagger)
├── packages/
│   ├── shared-types/  # Canonical TypeScript types across apps
│   ├── validation/    # Shared Zod schemas
│   ├── api-client/    # Typed REST API client
│   ├── design-tokens/ # Brand palette, light/dark themes, senior accessibility tokens
│   ├── localization/  # English (en) & Kannada (kn) dictionaries
│   └── permissions/   # Roles, consent permissions & pure policy helpers
├── database/          # Neon PostgreSQL + Drizzle schema/migrations (Prompt 02)
├── infrastructure/    # Docker, Cloudflare R2, Firebase & deployment configs
├── docs/              # Architecture, API, security, privacy & ADRs
├── scripts/           # Repo utilities
└── .github/workflows/ # CI pipeline
```

## Quick Start

```bash
pnpm install
pnpm typecheck
pnpm build
```

Run individual apps:

```bash
pnpm dev:api     # http://localhost:3000/api/v1  (Swagger: /api/v1/docs)
pnpm dev:admin   # http://localhost:5173
pnpm dev:mobile  # Expo dev client
```

## Implementation Sequence

- **Prompt 01 (Completed):** Monorepo foundation, shared packages, API/Admin/Mobile shells, CI & ADRs.
- **Prompt 02 (Next):** Database architecture, Drizzle schema, RLS, restricted roles & migrations.
- **Prompt 03 (Planned):** Firebase Authentication, roles, guardian invitations & consent ledger.

See [docs/decisions/0001-locked-decisions.md](docs/decisions/0001-locked-decisions.md) for locked architectural decisions and rules.
