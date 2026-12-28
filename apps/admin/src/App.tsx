import { useEffect, useState } from 'react';
import { GHealthApiClient } from '@g-health/api-client';
import { getMessages } from '@g-health/localization';
import type { ApiHealthResponse, PartnerVerificationStatus, PartnerView } from '@g-health/shared-types';

type AdminPage =
  | 'dashboard'
  | 'partners'
  | 'users'
  | 'tickets'
  | 'audit'
  | 'security'
  | 'settings';

const apiBaseUrl = import.meta.env.VITE_API_BASE_URL ?? 'http://localhost:3000/api/v1';

const statusStyles: Record<string, string> = {
  verified: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  pending: 'bg-amber-50 text-amber-800 border-amber-200',
  rejected: 'bg-red-50 text-red-700 border-red-200',
  suspended: 'bg-slate-100 text-slate-700 border-slate-300',
};

export function App() {
  const t = getMessages('en');
  const [page, setPage] = useState<AdminPage>('dashboard');
  const [dark, setDark] = useState(false);
  const [health, setHealth] = useState<ApiHealthResponse | null>(null);
  const [apiError, setApiError] = useState<string | null>(null);

  const [adminToken, setAdminToken] = useState('');
  const [partners, setPartners] = useState<PartnerView[]>([]);
  const [partnersLoading, setPartnersLoading] = useState(false);
  const [partnersError, setPartnersError] = useState<string | null>(null);
  const [search, setSearch] = useState('');
  const [actionMessage, setActionMessage] = useState<string | null>(null);

  const client = new GHealthApiClient({
    baseUrl: apiBaseUrl,
    getAccessToken: () => (adminToken.trim() ? adminToken.trim() : null),
  });

  useEffect(() => {
    let active = true;
    client
      .getHealth()
      .then((res) => {
        if (active) setHealth(res);
      })
      .catch((err: unknown) => {
        if (active) setApiError(err instanceof Error ? err.message : 'API unreachable');
      });
    return () => {
      active = false;
    };
  }, []);

  const loadPartners = async () => {
    setPartnersLoading(true);
    setPartnersError(null);
    setActionMessage(null);
    try {
      const list = await client.listAdminPartners();
      setPartners(list);
    } catch (err: unknown) {
      setPartners([]);
      setPartnersError(
        err instanceof Error
          ? err.message
          : 'ADMIN Bearer token required. RBAC & RLS are strictly enforced.',
      );
    } finally {
      setPartnersLoading(false);
    }
  };

  const handleVerify = async (id: string, status: PartnerVerificationStatus) => {
    setActionMessage(null);
    try {
      await client.verifyAdminPartner(id, status, `Updated via Admin Console to ${status}`);
      setActionMessage(`Partner updated to "${status}" (audit event recorded).`);
      await loadPartners();
    } catch (err: unknown) {
      setPartnersError(err instanceof Error ? err.message : 'Verification update failed.');
    }
  };

  const navItems: Array<{ key: AdminPage; label: string; icon: string }> = [
    { key: 'dashboard', label: 'Dashboard', icon: '▦' },
    { key: 'partners', label: 'Partner Verification', icon: '✚' },
    { key: 'users', label: 'Users & Roles', icon: '◎' },
    { key: 'tickets', label: 'Support Tickets', icon: '✉' },
    { key: 'audit', label: 'Audit Logs', icon: '◷' },
    { key: 'security', label: 'Security & RLS', icon: '⛨' },
    { key: 'settings', label: 'Settings', icon: '⚙' },
  ];

  const bg = dark ? 'bg-[#0C0E12] text-[#F8FAFC]' : 'bg-[#F5F7FA] text-[#0F1115]';
  const surface = dark ? 'bg-[#161A22] border-[#2E3646]' : 'bg-white border-[#DFE3EA]';
  const mutedText = dark ? 'text-[#A0AEC0]' : 'text-[#475061]';
  const sidebarBg = dark ? 'bg-[#0F1218] border-[#2E3646]' : 'bg-[#0F1115] border-[#1B1F27]';

  const filteredPartners = partners.filter(
    (p) =>
      p.name.toLowerCase().includes(search.toLowerCase()) ||
      p.registrationNumber.toLowerCase().includes(search.toLowerCase()),
  );

  return (
    <div className={`flex min-h-screen ${bg}`}>
      {/* Sidebar */}
      <aside className={`flex w-64 shrink-0 flex-col border-r text-white ${sidebarBg}`}>
        <div className="flex items-center gap-3 border-b border-white/10 px-5 py-5">
          <img
            src="/favicon.png"
            alt="Jiya One"
            className="h-10 w-10 rounded-xl bg-white p-1 object-contain"
          />
          <div>
            <div className="ghealth-wordmark text-lg text-white">JIYA ONE</div>
            <div className="mt-0.5 text-[11px] font-medium text-orange-400">Admin Console</div>
          </div>
        </div>

        <nav className="flex-1 space-y-1 px-3 py-4">
          {navItems.map((item) => {
            const active = page === item.key;
            return (
              <button
                key={item.key}
                type="button"
                onClick={() => setPage(item.key)}
                className={`flex w-full items-center gap-3 rounded-xl px-3.5 py-2.5 text-left text-sm font-semibold transition ${
                  active
                    ? 'bg-pulse text-white shadow-sm'
                    : 'text-slate-300 hover:bg-white/10 hover:text-white'
                }`}
              >
                <span className="w-5 text-center text-base">{item.icon}</span>
                {item.label}
              </button>
            );
          })}
        </nav>

        <div className="border-t border-white/10 p-4 text-xs text-slate-400">
          <div className="font-semibold text-white">{t.brand.tagline}</div>
          <div className="mt-0.5">{t.brand.poweredBy}</div>
          <div className="mt-3 flex items-center gap-2">
            <span
              className={`h-2 w-2 rounded-full ${health ? 'bg-emerald-400' : 'bg-amber-400'}`}
            />
            <span>{health ? `API ${health.status}` : 'API offline'}</span>
          </div>
        </div>
      </aside>

      {/* Main Content */}
      <div className="flex flex-1 flex-col">
        {/* Top Bar */}
        <header className={`flex items-center justify-between border-b px-8 py-4 ${surface}`}>
          <div>
            <h1 className="text-xl font-bold tracking-tight">
              {navItems.find((i) => i.key === page)?.label}
            </h1>
            <p className={`text-xs ${mutedText}`}>
              Genemax IT Solution Private Limited
            </p>
          </div>
          <div className="flex items-center gap-3">
            <span
              className={`inline-flex items-center gap-2 rounded-full border px-3 py-1 text-xs font-semibold ${
                health
                  ? 'border-emerald-200 bg-emerald-50 text-emerald-700'
                  : 'border-amber-200 bg-amber-50 text-amber-800'
              }`}
            >
              <span
                className={`h-2 w-2 rounded-full ${health ? 'bg-emerald-500' : 'bg-amber-500'}`}
              />
              {health ? `Connected · v${health.version}` : apiError ? 'API Offline' : 'Checking…'}
            </span>
            <button
              type="button"
              onClick={() => setDark((d) => !d)}
              className={`rounded-xl border px-3 py-1.5 text-xs font-semibold transition ${surface}`}
            >
              {dark ? '☀ Light' : '☾ Dark'}
            </button>
          </div>
        </header>

        <main className="flex-1 overflow-y-auto p-8">
          {page === 'dashboard' && (
            <div className="space-y-6">
              {/* KPI Row */}
              <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
                {[
                  { label: 'Database Tables', value: '21', sub: 'Neon PostgreSQL 18' },
                  { label: 'RLS Protected Tables', value: '17', sub: 'ENABLE + FORCE RLS' },
                  { label: 'Active RLS Policies', value: '36', sub: 'Default-deny enforced' },
                  { label: 'OpenAPI Endpoints', value: '38', sub: 'Swagger at /api/v1/docs' },
                ].map((kpi) => (
                  <div
                    key={kpi.label}
                    className={`rounded-2xl border p-5 shadow-sm transition hover:-translate-y-0.5 hover:shadow-md ${surface}`}
                  >
                    <div className={`text-xs font-semibold uppercase tracking-wider ${mutedText}`}>
                      {kpi.label}
                    </div>
                    <div className="mt-2 text-3xl font-extrabold text-pulse">{kpi.value}</div>
                    <div className={`mt-1 text-xs ${mutedText}`}>{kpi.sub}</div>
                  </div>
                ))}
              </div>

              {/* Architecture & Readiness Bars */}
              <div className="grid gap-6 lg:grid-cols-3">
                <section className={`rounded-2xl border p-6 shadow-sm lg:col-span-2 ${surface}`}>
                  <div className="flex items-center justify-between">
                    <div>
                      <h2 className="text-base font-bold">Phase 1 Platform Readiness</h2>
                      <p className={`mt-1 text-xs ${mutedText}`}>
                        Live overview of Jiya One modules, security boundaries, and readiness.
                      </p>
                    </div>
                    <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 px-2.5 py-1 text-[11px] font-bold text-emerald-700">
                      <span className="h-2 w-2 rounded-full bg-emerald-500 animate-pulse" />
                      Operational
                    </span>
                  </div>
                  <div className="mt-5 space-y-3.5">
                    {[
                      { name: 'Platform Core & NestJS API', pct: 100, state: 'Active' },
                      { name: 'Neon PostgreSQL & Force RLS (17/21)', pct: 100, state: 'Verified' },
                      { name: 'Patient & Senior Care UI + Jiva AI', pct: 95, state: 'Active' },
                      { name: 'Family & Guardian Care Timeline', pct: 90, state: 'Active' },
                      { name: 'Pharmacy Portal & Tenant Isolation', pct: 85, state: 'Active' },
                      { name: 'External Auth (Firebase) & Storage (R2)', pct: 35, state: 'Pending Keys' },
                    ].map((mod) => (
                      <div key={mod.name} className="space-y-1.5">
                        <div className="flex items-center justify-between text-xs">
                          <span className="font-semibold">{mod.name}</span>
                          <span className={`font-semibold ${mod.pct >= 85 ? 'text-emerald-600' : 'text-amber-600'}`}>
                            {mod.pct}% · {mod.state}
                          </span>
                        </div>
                        <div className={`h-2 w-full overflow-hidden rounded-full ${dark ? 'bg-white/10' : 'bg-slate-100'}`}>
                          <div
                            className={`h-full rounded-full transition-all duration-500 ${
                              mod.pct >= 85 ? 'bg-pulse' : 'bg-amber-400'
                            }`}
                            style={{ width: `${mod.pct}%` }}
                          />
                        </div>
                      </div>
                    ))}
                  </div>
                </section>

                <section className={`rounded-2xl border p-6 shadow-sm ${surface}`}>
                  <h2 className="text-base font-bold">Connected Portals</h2>
                  <div className="mt-4 space-y-2.5 text-sm">
                    <a
                      href="http://localhost:5174/"
                      target="_blank"
                      rel="noreferrer"
                      className="flex items-center justify-between rounded-xl border border-pulse/30 bg-pulse-tint px-4 py-3 font-semibold text-pulse-deep hover:bg-orange-100"
                    >
                      <span>Pharmacy Portal</span>
                      <span>:5174 ↗</span>
                    </a>
                    <a
                      href="http://localhost:8081/"
                      target="_blank"
                      rel="noreferrer"
                      className={`flex items-center justify-between rounded-xl border px-4 py-3 font-semibold hover:opacity-90 ${surface}`}
                    >
                      <span>Patient & Guardian App</span>
                      <span>:8081 ↗</span>
                    </a>
                    <a
                      href="http://localhost:3000/api/v1/docs/"
                      target="_blank"
                      rel="noreferrer"
                      className={`flex items-center justify-between rounded-xl border px-4 py-3 font-semibold hover:opacity-90 ${surface}`}
                    >
                      <span>Swagger / OpenAPI</span>
                      <span>:3000 ↗</span>
                    </a>
                  </div>
                </section>
              </div>
            </div>
          )}

          {page === 'partners' && (
            <div className="space-y-5">
              <div className={`rounded-2xl border p-6 shadow-sm ${surface}`}>
                <div className="flex flex-wrap items-end gap-3">
                  <div className="flex-1 min-w-[240px]">
                    <label className={`block text-xs font-semibold ${mutedText}`}>
                      Admin Firebase Bearer Token
                    </label>
                    <input
                      type="password"
                      value={adminToken}
                      onChange={(e) => setAdminToken(e.target.value)}
                      placeholder="Paste verified ADMIN ID token (never committed)"
                      className={`mt-1 w-full rounded-xl border px-3.5 py-2 text-sm ${surface}`}
                    />
                  </div>
                  <div className="min-w-[200px]">
                    <label className={`block text-xs font-semibold ${mutedText}`}>Search</label>
                    <input
                      value={search}
                      onChange={(e) => setSearch(e.target.value)}
                      placeholder="Store name or reg #"
                      className={`mt-1 w-full rounded-xl border px-3.5 py-2 text-sm ${surface}`}
                    />
                  </div>
                  <button
                    type="button"
                    disabled={partnersLoading}
                    onClick={() => void loadPartners()}
                    className="rounded-xl bg-pulse px-5 py-2 text-sm font-bold text-white hover:bg-pulse-deep disabled:opacity-60"
                  >
                    {partnersLoading ? 'Loading…' : 'Load Partners'}
                  </button>
                </div>

                {partnersError && (
                  <p className="mt-4 rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs font-medium text-amber-900">
                    {partnersError}
                  </p>
                )}
                {actionMessage && (
                  <p className="mt-4 rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-xs font-medium text-emerald-800">
                    {actionMessage}
                  </p>
                )}
              </div>

              <div className={`overflow-hidden rounded-2xl border shadow-sm ${surface}`}>
                <table className="w-full text-left text-sm">
                  <thead className={`border-b text-xs uppercase ${mutedText}`}>
                    <tr>
                      <th className="px-5 py-3.5">Partner Name</th>
                      <th className="px-5 py-3.5">Type</th>
                      <th className="px-5 py-3.5">Registration #</th>
                      <th className="px-5 py-3.5">Status</th>
                      <th className="px-5 py-3.5 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {filteredPartners.length === 0 ? (
                      <tr>
                        <td colSpan={5} className={`px-5 py-10 text-center text-sm ${mutedText}`}>
                          No partners loaded. Enter an authorized ADMIN Bearer token to query{' '}
                          <code>GET /api/v1/admin/partners</code>.
                        </td>
                      </tr>
                    ) : (
                      filteredPartners.map((p) => (
                        <tr key={p.id} className="border-t border-inherit">
                          <td className="px-5 py-3.5 font-semibold">{p.name}</td>
                          <td className="px-5 py-3.5 capitalize">{p.partnerType}</td>
                          <td className="px-5 py-3.5 font-mono text-xs">{p.registrationNumber}</td>
                          <td className="px-5 py-3.5">
                            <span
                              className={`rounded-full border px-2.5 py-0.5 text-xs font-semibold ${
                                statusStyles[p.verificationStatus] ?? ''
                              }`}
                            >
                              {p.verificationStatus}
                            </span>
                          </td>
                          <td className="px-5 py-3.5 text-right space-x-2">
                            <button
                              type="button"
                              onClick={() => void handleVerify(p.id, 'verified')}
                              className="rounded-lg bg-emerald-600 px-3 py-1 text-xs font-semibold text-white"
                            >
                              Approve
                            </button>
                            <button
                              type="button"
                              onClick={() => void handleVerify(p.id, 'rejected')}
                              className="rounded-lg bg-red-600 px-3 py-1 text-xs font-semibold text-white"
                            >
                              Reject
                            </button>
                            <button
                              type="button"
                              onClick={() => void handleVerify(p.id, 'suspended')}
                              className="rounded-lg bg-slate-600 px-3 py-1 text-xs font-semibold text-white"
                            >
                              Suspend
                            </button>
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {page === 'users' && (
            <section className={`rounded-2xl border p-6 shadow-sm ${surface}`}>
              <h2 className="text-base font-bold">Server-Controlled Role Management</h2>
              <p className={`mt-2 text-sm ${mutedText}`}>
                Connected to <code>POST /api/v1/admin/users/:userId/roles</code>. Users can never
                self-assign <strong>ADMIN</strong>, <strong>SUPPORT_AGENT</strong>, or partner
                roles. Every role change is transactional and immutably audited.
              </p>
            </section>
          )}

          {page === 'tickets' && (
            <section className={`rounded-2xl border p-6 shadow-sm ${surface}`}>
              <h2 className="text-base font-bold">Support Ticket Queue</h2>
              <p className={`mt-2 text-sm ${mutedText}`}>
                Support agents are restricted by PostgreSQL RLS strictly to{' '}
                <code>support_tickets</code>. They do <strong>not</strong> receive automatic access
                to patient health records, documents, or medicine plans.
              </p>
            </section>
          )}

          {page === 'audit' && (
            <section className={`rounded-2xl border p-6 shadow-sm ${surface}`}>
              <h2 className="text-base font-bold">Append-Only Audit & Consent Ledger</h2>
              <p className={`mt-2 text-sm ${mutedText}`}>
                Protected by three independent layers: revoked UPDATE/DELETE grants on{' '}
                <code>ghealth_app</code>, Forced RLS with no mutation policies, and{' '}
                <code>prevent_audit_modification()</code> triggers on both{' '}
                <code>audit_events</code> and <code>consent_events</code>.
              </p>
            </section>
          )}

          {page === 'security' && (
            <div className="grid gap-5 md:grid-cols-2">
              {[
                { title: 'Runtime DB Role', value: 'ghealth_app (NOBYPASSRLS, owns 0 tables)' },
                { title: 'Migration Role', value: 'ghealth_migrator (schema migrations only)' },
                { title: 'Health Vault Storage', value: 'Cloudflare R2 private bucket + 300s SigV4' },
                { title: 'Lock-Screen Privacy', value: 'Zero medical details on notifications' },
              ].map((item) => (
                <div key={item.title} className={`rounded-2xl border p-5 shadow-sm ${surface}`}>
                  <div className={`text-xs font-semibold uppercase tracking-wider ${mutedText}`}>
                    {item.title}
                  </div>
                  <div className="mt-2 text-base font-bold">{item.value}</div>
                </div>
              ))}
            </div>
          )}

          {page === 'settings' && (
            <section className={`rounded-2xl border p-6 shadow-sm ${surface}`}>
              <h2 className="text-base font-bold">Environment & External Services</h2>
              <ul className={`mt-3 space-y-2 text-sm ${mutedText}`}>
                <li>• API Base URL: <code>{apiBaseUrl}</code></li>
                <li>• Neon Project: <code>g-health-dev</code> (Singapore · Postgres 18)</li>
                <li>• Firebase Phone Auth: Pending Console setup (<code>google-services.json</code>)</li>
                <li>• Cloudflare R2 &amp; OpenAI: Ready adapters, awaiting credentials</li>
              </ul>
            </section>
          )}
        </main>
      </div>
    </div>
  );
}
