import { useEffect, useState } from 'react';
import { GHealthApiClient } from '@g-health/api-client';
import { getMessages } from '@g-health/localization';
import type {
  ApiHealthResponse,
  RefillRequestView,
  RefillStatus,
  StockAvailabilityStatus,
  StockRecordView,
} from '@g-health/shared-types';

type TabKey = 'overview' | 'refills' | 'inventory' | 'profile' | 'team' | 'auth';

const apiBaseUrl = import.meta.env.VITE_API_BASE_URL ?? 'http://localhost:3000/api/v1';

export function App() {
  const t = getMessages('en');
  const [tab, setTab] = useState<TabKey>('overview');
  const [dark, setDark] = useState(false);
  const [health, setHealth] = useState<ApiHealthResponse | null>(null);
  const [apiError, setApiError] = useState<string | null>(null);

  const [partnerId, setPartnerId] = useState('');
  const [token, setToken] = useState('');
  const [stock, setStock] = useState<StockRecordView[]>([]);
  const [refills, setRefills] = useState<RefillRequestView[]>([]);
  const [dataError, setDataError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  // Add stock form
  const [medName, setMedName] = useState('');
  const [strength, setStrength] = useState('');
  const [packSize, setPackSize] = useState('');
  const [availability, setAvailability] = useState<StockAvailabilityStatus>('in_stock');

  const client = new GHealthApiClient({
    baseUrl: apiBaseUrl,
    getAccessToken: () => (token.trim() ? token.trim() : null),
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

  const loadPartnerData = async () => {
    if (!partnerId.trim()) {
      setDataError('Enter your Partner UUID and a valid Firebase Bearer token.');
      return;
    }
    setLoading(true);
    setDataError(null);
    try {
      const [s, r] = await Promise.all([
        client.listPartnerStock(partnerId.trim()),
        client.listPartnerRefills(partnerId.trim()),
      ]);
      setStock(s);
      setRefills(r);
    } catch (err: unknown) {
      setStock([]);
      setRefills([]);
      setDataError(
        err instanceof Error
          ? err.message
          : 'Authorization required (401/403). Partner RLS is strictly enforced.',
      );
    } finally {
      setLoading(false);
    }
  };

  const handleAddStock = async () => {
    if (!partnerId.trim() || !medName.trim()) {
      setDataError('Enter Partner UUID and medicine name.');
      return;
    }
    try {
      await client.addPartnerStock(partnerId.trim(), {
        medicineName: medName.trim(),
        ...(strength.trim() ? { strength: strength.trim() } : {}),
        ...(packSize.trim() ? { packSize: packSize.trim() } : {}),
        availabilityStatus: availability,
      });
      setMedName('');
      setStrength('');
      setPackSize('');
      await loadPartnerData();
    } catch (err: unknown) {
      setDataError(err instanceof Error ? err.message : 'Unable to add stock record.');
    }
  };

  const handleRefillStatus = async (refillId: string, status: RefillStatus) => {
    try {
      await client.updatePartnerRefillStatus(partnerId.trim(), refillId, status);
      await loadPartnerData();
    } catch (err: unknown) {
      setDataError(err instanceof Error ? err.message : 'Status update rejected.');
    }
  };

  const navItems: Array<{ key: TabKey; label: string; icon: string }> = [
    { key: 'overview', label: 'Overview', icon: '▦' },
    { key: 'refills', label: 'Refill Requests', icon: '↻' },
    { key: 'inventory', label: 'Inventory & Stock', icon: '▣' },
    { key: 'profile', label: 'Store Profile', icon: '⌂' },
    { key: 'team', label: 'Team & Roles', icon: '◎' },
    { key: 'auth', label: 'Auth Session', icon: '⚿' },
  ];

  const bg = dark ? 'bg-[#0C0E12] text-[#F8FAFC]' : 'bg-[#F5F7FA] text-[#0F1115]';
  const surface = dark ? 'bg-[#161A22] border-[#2E3646]' : 'bg-white border-[#DFE3EA]';
  const mutedText = dark ? 'text-[#A0AEC0]' : 'text-[#475061]';

  const lowStockCount = stock.filter((s) => s.availabilityStatus === 'low_stock').length;
  const pendingRefills = refills.filter((r) => r.status === 'pending').length;

  return (
    <div className={`flex min-h-screen ${bg}`}>
      <aside className="flex w-64 shrink-0 flex-col border-r border-[#1B1F27] bg-[#0F1115] text-white">
        <div className="flex items-center gap-3 border-b border-white/10 px-5 py-5">
          <img
            src="/favicon.png"
            alt="Jiya One"
            className="h-10 w-10 rounded-xl bg-white p-1 object-contain"
          />
          <div>
            <div className="ghealth-wordmark text-lg text-white">JIYA ONE</div>
            <div className="mt-0.5 text-[11px] font-medium text-orange-400">Pharmacy Portal</div>
          </div>
        </div>
        <nav className="flex-1 space-y-1 px-3 py-4">
          {navItems.map((item) => (
            <button
              key={item.key}
              type="button"
              onClick={() => setTab(item.key)}
              className={`flex w-full items-center gap-3 rounded-xl px-3.5 py-2.5 text-left text-sm font-semibold transition ${
                tab === item.key
                  ? 'bg-pulse text-white shadow-sm'
                  : 'text-slate-300 hover:bg-white/10 hover:text-white'
              }`}
            >
              <span className="w-5 text-center">{item.icon}</span>
              {item.label}
            </button>
          ))}
        </nav>
        <div className="border-t border-white/10 p-4 text-xs text-slate-400">
          <div className="font-semibold text-white">{t.brand.tagline}</div>
          <div>No automatic substitution</div>
        </div>
      </aside>

      <div className="flex flex-1 flex-col">
        <header className={`flex items-center justify-between border-b px-8 py-4 ${surface}`}>
          <div>
            <h1 className="text-xl font-bold tracking-tight">
              {navItems.find((i) => i.key === tab)?.label}
            </h1>
            <p className={`text-xs ${mutedText}`}>Medical Store Operations · RLS Tenant Isolated</p>
          </div>
          <div className="flex items-center gap-3">
            <span
              className={`inline-flex items-center gap-2 rounded-full border px-3 py-1 text-xs font-semibold ${
                health
                  ? 'border-emerald-200 bg-emerald-50 text-emerald-700'
                  : 'border-amber-200 bg-amber-50 text-amber-800'
              }`}
            >
              <span className={`h-2 w-2 rounded-full ${health ? 'bg-emerald-500' : 'bg-amber-500'}`} />
              {health ? `API Connected (${health.status})` : apiError ? 'API Offline' : 'Checking…'}
            </span>
            <button
              type="button"
              onClick={() => setDark((d) => !d)}
              className={`rounded-xl border px-3 py-1.5 text-xs font-semibold ${surface}`}
            >
              {dark ? '☀ Light' : '☾ Dark'}
            </button>
          </div>
        </header>

        <main className="flex-1 overflow-y-auto p-8">
          {dataError && (
            <p className="mb-5 rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs font-medium text-amber-900">
              {dataError}
            </p>
          )}

          {tab === 'overview' && (
            <div className="space-y-6">
              <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
                {[
                  { label: 'Incoming Refills', value: String(refills.length), sub: `${pendingRefills} pending review` },
                  { label: 'Stock Records', value: String(stock.length), sub: 'Timestamped per store' },
                  { label: 'Low Stock Alerts', value: String(lowStockCount), sub: 'Marked low_stock' },
                  { label: 'Verification', value: 'Pending', sub: 'Admin approval required' },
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

              <div className="grid gap-6 lg:grid-cols-2">
                <section className={`rounded-2xl border p-6 shadow-sm ${surface}`}>
                  <h2 className="text-base font-bold">Stock Health Breakdown</h2>
                  <p className={`mt-1 text-xs ${mutedText}`}>
                    Live store-scoped inventory availability (cross-pharmacy data isolated by RLS).
                  </p>
                  <div className={`mt-4 flex h-3 w-full overflow-hidden rounded-full ${dark ? 'bg-white/10' : 'bg-slate-100'}`}>
                    <div
                      className="h-full bg-emerald-500 transition-all duration-500"
                      style={{
                        width: `${stock.length ? Math.round(((stock.filter((s) => s.availabilityStatus === 'in_stock').length) / stock.length) * 100) : 0}%`,
                      }}
                    />
                    <div
                      className="h-full bg-amber-400 transition-all duration-500"
                      style={{
                        width: `${stock.length ? Math.round((lowStockCount / stock.length) * 100) : 0}%`,
                      }}
                    />
                    <div
                      className="h-full bg-red-500 transition-all duration-500"
                      style={{
                        width: `${stock.length ? Math.round(((stock.filter((s) => s.availabilityStatus === 'out_of_stock').length) / stock.length) * 100) : 0}%`,
                      }}
                    />
                  </div>
                  <div className="mt-4 flex flex-wrap gap-4 text-xs font-medium">
                    <span className="inline-flex items-center gap-1.5">
                      <span className="h-2.5 w-2.5 rounded-full bg-emerald-500" />
                      In Stock ({stock.filter((s) => s.availabilityStatus === 'in_stock').length})
                    </span>
                    <span className="inline-flex items-center gap-1.5">
                      <span className="h-2.5 w-2.5 rounded-full bg-amber-400" />
                      Low Stock ({lowStockCount})
                    </span>
                    <span className="inline-flex items-center gap-1.5">
                      <span className="h-2.5 w-2.5 rounded-full bg-red-500" />
                      Out of Stock ({stock.filter((s) => s.availabilityStatus === 'out_of_stock').length})
                    </span>
                  </div>
                </section>

                <section className={`rounded-2xl border p-6 shadow-sm ${surface}`}>
                  <h2 className="text-base font-bold">Refill Pipeline</h2>
                  <p className={`mt-1 text-xs ${mutedText}`}>
                    Patient-authorized refill requests only. Substitution is never automated.
                  </p>
                  <div className="mt-4 space-y-3">
                    {[
                      { label: 'Pending Review', count: pendingRefills, color: 'bg-amber-400' },
                      { label: 'Available / Confirmed', count: refills.filter((r) => r.status === 'available' || r.status === 'confirmed').length, color: 'bg-emerald-500' },
                      { label: 'Completed', count: refills.filter((r) => r.status === 'completed').length, color: 'bg-sky-500' },
                    ].map((row) => (
                      <div key={row.label} className="space-y-1">
                        <div className="flex justify-between text-xs font-semibold">
                          <span>{row.label}</span>
                          <span>{row.count}</span>
                        </div>
                        <div className={`h-2 w-full overflow-hidden rounded-full ${dark ? 'bg-white/10' : 'bg-slate-100'}`}>
                          <div
                            className={`h-full rounded-full transition-all duration-500 ${row.color}`}
                            style={{ width: `${refills.length ? Math.round((row.count / refills.length) * 100) : 0}%` }}
                          />
                        </div>
                      </div>
                    ))}
                  </div>
                </section>
              </div>
            </div>
          )}

          {tab === 'refills' && (
            <div className={`overflow-hidden rounded-2xl border shadow-sm ${surface}`}>
              <table className="w-full text-left text-sm">
                <thead className={`border-b text-xs uppercase ${mutedText}`}>
                  <tr>
                    <th className="px-5 py-3.5">Status</th>
                    <th className="px-5 py-3.5">Requested</th>
                    <th className="px-5 py-3.5">Note</th>
                    <th className="px-5 py-3.5 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {refills.length === 0 ? (
                    <tr>
                      <td colSpan={4} className={`px-5 py-10 text-center ${mutedText}`}>
                        No authorized refill requests loaded. Authenticate in{' '}
                        <strong>Auth Session</strong>.
                      </td>
                    </tr>
                  ) : (
                    refills.map((r) => (
                      <tr key={r.id} className="border-t border-inherit">
                        <td className="px-5 py-3.5 font-bold capitalize">{r.status}</td>
                        <td className="px-5 py-3.5 text-xs">{r.requestedAt}</td>
                        <td className="px-5 py-3.5 text-xs">{r.patientNote ?? '—'}</td>
                        <td className="px-5 py-3.5 text-right space-x-2">
                          <button
                            type="button"
                            onClick={() => void handleRefillStatus(r.id, 'available')}
                            className="rounded-lg bg-emerald-600 px-3 py-1 text-xs font-semibold text-white"
                          >
                            Available
                          </button>
                          <button
                            type="button"
                            onClick={() => void handleRefillStatus(r.id, 'unavailable')}
                            className="rounded-lg bg-red-600 px-3 py-1 text-xs font-semibold text-white"
                          >
                            Unavailable
                          </button>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          )}

          {tab === 'inventory' && (
            <div className="space-y-5">
              <div className={`rounded-2xl border p-6 shadow-sm ${surface}`}>
                <h2 className="text-base font-bold">Add Stock Record</h2>
                <div className="mt-4 grid gap-3 sm:grid-cols-4">
                  <input
                    value={medName}
                    onChange={(e) => setMedName(e.target.value)}
                    placeholder="Medicine name"
                    className={`rounded-xl border px-3 py-2 text-sm ${surface}`}
                  />
                  <input
                    value={strength}
                    onChange={(e) => setStrength(e.target.value)}
                    placeholder="Strength (e.g. 500mg)"
                    className={`rounded-xl border px-3 py-2 text-sm ${surface}`}
                  />
                  <input
                    value={packSize}
                    onChange={(e) => setPackSize(e.target.value)}
                    placeholder="Pack size"
                    className={`rounded-xl border px-3 py-2 text-sm ${surface}`}
                  />
                  <select
                    value={availability}
                    onChange={(e) => setAvailability(e.target.value as StockAvailabilityStatus)}
                    className={`rounded-xl border px-3 py-2 text-sm ${surface}`}
                  >
                    <option value="in_stock">In stock</option>
                    <option value="low_stock">Low stock</option>
                    <option value="out_of_stock">Out of stock</option>
                    <option value="unknown">Unknown</option>
                  </select>
                </div>
                <button
                  type="button"
                  onClick={() => void handleAddStock()}
                  className="mt-4 rounded-xl bg-pulse px-5 py-2 text-sm font-bold text-white hover:bg-pulse-deep"
                >
                  Save Stock Record
                </button>
              </div>

              <div className={`overflow-hidden rounded-2xl border shadow-sm ${surface}`}>
                <table className="w-full text-left text-sm">
                  <thead className={`border-b text-xs uppercase ${mutedText}`}>
                    <tr>
                      <th className="px-5 py-3.5">Medicine</th>
                      <th className="px-5 py-3.5">Strength</th>
                      <th className="px-5 py-3.5">Availability</th>
                      <th className="px-5 py-3.5">Last Updated</th>
                    </tr>
                  </thead>
                  <tbody>
                    {stock.length === 0 ? (
                      <tr>
                        <td colSpan={4} className={`px-5 py-10 text-center ${mutedText}`}>
                          No stock records loaded yet.
                        </td>
                      </tr>
                    ) : (
                      stock.map((s) => (
                        <tr key={s.id} className="border-t border-inherit">
                          <td className="px-5 py-3.5 font-semibold">{s.medicineName}</td>
                          <td className="px-5 py-3.5">{s.strength ?? '—'}</td>
                          <td className="px-5 py-3.5 capitalize">{s.availabilityStatus}</td>
                          <td className="px-5 py-3.5 text-xs">{s.lastUpdatedAt}</td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {tab === 'profile' && (
            <section className={`rounded-2xl border p-6 shadow-sm ${surface}`}>
              <h2 className="text-base font-bold">Store Profile & Registration</h2>
              <p className={`mt-2 text-sm ${mutedText}`}>
                Connected to <code>POST /api/v1/partners/pharmacies</code>. All self-registrations
                start as <strong>pending</strong> until approved by a Jiya One administrator.
              </p>
            </section>
          )}

          {tab === 'team' && (
            <section className={`rounded-2xl border p-6 shadow-sm ${surface}`}>
              <h2 className="text-base font-bold">Team & Roles</h2>
              <p className={`mt-2 text-sm ${mutedText}`}>
                Supports <strong>owner</strong>, <strong>admin</strong>, and <strong>staff</strong>{' '}
                roles in <code>partner_members</code>. Cross-pharmacy access is denied by RLS.
              </p>
            </section>
          )}

          {tab === 'auth' && (
            <section className={`max-w-xl rounded-2xl border p-6 shadow-sm ${surface}`}>
              <h2 className="text-base font-bold">Authenticated Session Entry</h2>
              <p className={`mt-1 text-sm ${mutedText}`}>
                Production auth and PostgreSQL RLS remain strictly enforced.
              </p>
              <div className="mt-4 space-y-3">
                <input
                  value={partnerId}
                  onChange={(e) => setPartnerId(e.target.value)}
                  placeholder="Partner UUID"
                  className={`w-full rounded-xl border px-3.5 py-2 text-sm ${surface}`}
                />
                <input
                  type="password"
                  value={token}
                  onChange={(e) => setToken(e.target.value)}
                  placeholder="Access token"
                  className={`w-full rounded-xl border px-3.5 py-2 text-sm ${surface}`}
                />
                <button
                  type="button"
                  disabled={loading}
                  onClick={() => void loadPartnerData()}
                  className="rounded-xl bg-pulse px-5 py-2 text-sm font-bold text-white hover:bg-pulse-deep disabled:opacity-60"
                >
                  {loading ? 'Loading…' : 'Load Authorized Store Data'}
                </button>
              </div>
            </section>
          )}
        </main>
      </div>
    </div>
  );
}
