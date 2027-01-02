import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { GHealthApiClient } from '@g-health/api-client';
import { getMessages } from '@g-health/localization';
import type {
  ApiHealthResponse,
  AuthUserSummary,
  PartnerView,
} from '@g-health/shared-types';
import type { ConfirmationResult } from 'firebase/auth';
import {
  clearRecaptcha,
  getFreshIdToken,
  hasPortalRole,
  isFirebaseConfigured,
  sendPhoneOtp,
  signOutPortal,
  subscribeFirebaseUser,
} from './firebase-auth';

type AdminPage =
  | 'dashboard'
  | 'partners'
  | 'users'
  | 'tickets'
  | 'audit'
  | 'security'
  | 'settings';

const apiBaseUrl = import.meta.env.VITE_API_BASE_URL ?? 'https://jiya-one-api.onrender.com/api/v1';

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

  const [authReady, setAuthReady] = useState(false);
  const [sessionUser, setSessionUser] = useState<AuthUserSummary | null>(null);
  const [authError, setAuthError] = useState<string | null>(null);
  const [authBusy, setAuthBusy] = useState(false);
  const [phone, setPhone] = useState('');
  const [otp, setOtp] = useState('');
  const [otpStep, setOtpStep] = useState<'phone' | 'otp'>('phone');
  const confirmationRef = useRef<ConfirmationResult | null>(null);

  const [partners, setPartners] = useState<PartnerView[]>([]);
  const [partnersLoading, setPartnersLoading] = useState(false);
  const [partnersError, setPartnersError] = useState<string | null>(null);
  const [search, setSearch] = useState('');
  const [actionMessage, setActionMessage] = useState<string | null>(null);

  // Live M6 Admin ops state
  const [analytics, setAnalytics] = useState<{
    timestamp: string;
    totalUsers: number;
    verifiedPartners: number;
    pendingPartners: number;
    openSupportTickets: number;
    totalMedicinePlans: number;
    totalAppointments: number;
    totalHealthDocuments: number;
    totalAuditEvents: number;
    activeDevices: number;
  } | null>(null);
  const [usersList, setUsersList] = useState<
    Array<{ id: string; fullName: string | null; phone: string; status: string; roles: string[]; createdAt: string }>
  >([]);
  const [usersTotal, setUsersTotal] = useState(0);
  const [usersLoading, setUsersLoading] = useState(false);
  const [usersSearch, setUsersSearch] = useState('');
  const [usersError, setUsersError] = useState<string | null>(null);

  const [ticketsList, setTicketsList] = useState<
    Array<{ id: string; category: string; description: string; status: string; createdAt: string }>
  >([]);
  const [ticketsLoading, setTicketsLoading] = useState(false);
  const [ticketsError, setTicketsError] = useState<string | null>(null);

  const [auditList, setAuditList] = useState<
    Array<{ id: string; actorId: string | null; action: string; resourceType: string; resourceId: string | null; timestamp: string }>
  >([]);
  const [auditLoading, setAuditLoading] = useState(false);
  const [auditError, setAuditError] = useState<string | null>(null);

  const [providerDocs, setProviderDocs] = useState<
    Record<
      string,
      Array<{
        id: string;
        documentCategory: string;
        mimeType: string;
        fileSize: number;
        uploadStatus: string;
        licenseNumber?: string | null;
        issuingAuthority?: string | null;
        expiryDate?: string | null;
        isExpired?: boolean;
        isExpiringSoon?: boolean;
      }>
    >
  >({});

  const handleUnauthorized = useCallback(async () => {
    await signOutPortal().catch(() => undefined);
    setSessionUser(null);
    setPartners([]);
    setAuthError('Your session expired or was revoked. Please sign in again.');
  }, []);

  const client = useMemo(
    () =>
      new GHealthApiClient({
        baseUrl: apiBaseUrl,
        getAccessToken: () => getFreshIdToken(false),
        onUnauthorized: () => {
          void handleUnauthorized();
        },
      }),
    [handleUnauthorized],
  );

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
  }, [client]);

  useEffect(() => {
    let active = true;
    const unsub = subscribeFirebaseUser((fbUser) => {
      if (!active) return;
      if (!fbUser) {
        setSessionUser(null);
        setAuthReady(true);
        return;
      }
      void (async () => {
        try {
          const session = await client.createSession();
          if (!hasPortalRole(session.user.roles, 'ADMIN')) {
            await signOutPortal();
            if (active) {
              setSessionUser(null);
              setAuthError('Access denied. This portal requires the ADMIN role.');
            }
            return;
          }
          if (active) {
            setSessionUser(session.user);
            setAuthError(null);
          }
        } catch (err: unknown) {
          await signOutPortal().catch(() => undefined);
          if (active) {
            setSessionUser(null);
            setAuthError(err instanceof Error ? err.message : 'Unable to verify Admin session.');
          }
        } finally {
          if (active) setAuthReady(true);
        }
      })();
    });
    return () => {
      active = false;
      unsub();
    };
  }, [client]);

  const handleSendOtp = async () => {
    setAuthError(null);
    setAuthBusy(true);
    try {
      confirmationRef.current = await sendPhoneOtp(phone, 'admin-recaptcha-container');
      setOtpStep('otp');
    } catch (err: unknown) {
      clearRecaptcha();
      setAuthError(err instanceof Error ? err.message : 'Failed to send verification code.');
    } finally {
      setAuthBusy(false);
    }
  };

  const handleVerifyOtp = async () => {
    if (!confirmationRef.current) return;
    setAuthError(null);
    setAuthBusy(true);
    try {
      await confirmationRef.current.confirm(otp.trim());
      confirmationRef.current = null;
      setOtp('');
      setOtpStep('phone');
    } catch (err: unknown) {
      setAuthError(err instanceof Error ? err.message : 'Invalid verification code.');
    } finally {
      setAuthBusy(false);
    }
  };

  const handleSignOut = async () => {
    await signOutPortal();
    setSessionUser(null);
    setPartners([]);
    setActionMessage(null);
    setPartnersError(null);
  };

  const loadPartners = useCallback(async () => {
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
          : 'ADMIN authorization required. RBAC & RLS are strictly enforced.',
      );
    } finally {
      setPartnersLoading(false);
    }
  }, [client]);

  const loadAnalytics = useCallback(async () => {
    try {
      const data = await client.getAdminAnalyticsOverview();
      setAnalytics(data);
    } catch {
      // Analytics loads once signed in with ADMIN role
    }
  }, [client]);

  const loadUsers = useCallback(async () => {
    setUsersLoading(true);
    setUsersError(null);
    try {
      const res = await client.listAdminUsers({
        limit: 25,
        ...(usersSearch.trim() ? { search: usersSearch.trim() } : {}),
      });
      setUsersList(res.items);
      setUsersTotal(res.total);
    } catch (err: unknown) {
      setUsersError(err instanceof Error ? err.message : 'Unable to load users.');
    } finally {
      setUsersLoading(false);
    }
  }, [client, usersSearch]);

  const loadTickets = useCallback(async () => {
    setTicketsLoading(true);
    setTicketsError(null);
    try {
      const res = await client.listAdminSupportTickets({ limit: 25 });
      setTicketsList(res.items);
    } catch (err: unknown) {
      setTicketsError(err instanceof Error ? err.message : 'Unable to load support tickets.');
    } finally {
      setTicketsLoading(false);
    }
  }, [client]);

  const handleTicketStatus = async (
    ticketId: string,
    status: 'open' | 'in_progress' | 'waiting_user' | 'resolved' | 'closed',
  ) => {
    try {
      await client.updateAdminSupportTicket(ticketId, { status });
      await loadTickets();
    } catch (err: unknown) {
      setTicketsError(err instanceof Error ? err.message : 'Ticket update failed.');
    }
  };

  const loadAudit = useCallback(async () => {
    setAuditLoading(true);
    setAuditError(null);
    try {
      const res = await client.listAdminAuditEvents({ limit: 25 });
      setAuditList(res.items);
    } catch (err: unknown) {
      setAuditError(err instanceof Error ? err.message : 'Unable to load audit ledger.');
    } finally {
      setAuditLoading(false);
    }
  }, [client]);

  const loadProviderDocs = async (partnerId: string) => {
    try {
      const docs = await client.listProviderDocuments(partnerId);
      setProviderDocs((prev) => ({ ...prev, [partnerId]: docs }));
    } catch (err: unknown) {
      setPartnersError(err instanceof Error ? err.message : 'Unable to load provider documents.');
    }
  };

  const handleSuperAdminReview = async (
    id: string,
    targetStatus: 'APPROVED' | 'REJECTED' | 'ADDITIONAL_INFORMATION_REQUIRED' | 'SUSPENDED' | 'UNDER_REVIEW',
  ) => {
    setActionMessage(null);
    setPartnersError(null);
    try {
      const reason =
        targetStatus === 'REJECTED'
          ? 'Submitted license or details could not be verified. Please resubmit with valid documents.'
          : undefined;
      const additionalInfoNote =
        targetStatus === 'ADDITIONAL_INFORMATION_REQUIRED'
          ? 'Please upload clear, unexpired copies of all mandatory establishment and operating licenses.'
          : undefined;
      await client.reviewAdminProvider(id, targetStatus, reason, additionalInfoNote);
      setActionMessage(`Super Admin decision saved: "${targetStatus}" (audit event recorded).`);
      await loadPartners();
    } catch (err: unknown) {
      setPartnersError(
        err instanceof Error
          ? err.message
          : 'Platform SUPER_ADMIN authorization is required for provider decisions.',
      );
    }
  };

  const handleOpenDoc = async (partnerId: string, docId: string) => {
    try {
      const signed = await client.getProviderDocumentDownloadUrl(partnerId, docId);
      window.open(signed.url, '_blank', 'noopener,noreferrer');
    } catch (err: unknown) {
      setPartnersError(err instanceof Error ? err.message : 'Unable to open signed document URL.');
    }
  };

  useEffect(() => {
    if (!sessionUser) return;
    if (page === 'dashboard') void loadAnalytics();
    if (page === 'users') void loadUsers();
    if (page === 'tickets') void loadTickets();
    if (page === 'audit') void loadAudit();
  }, [sessionUser, page, loadAnalytics, loadUsers, loadTickets, loadAudit]);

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
            {sessionUser && (
              <button
                type="button"
                onClick={() => void handleSignOut()}
                className="rounded-xl border border-red-200 bg-red-50 px-3 py-1.5 text-xs font-semibold text-red-700 hover:bg-red-100"
              >
                Sign out ({sessionUser.phone})
              </button>
            )}
          </div>
        </header>

        <main className="flex-1 overflow-y-auto p-8">
          {page === 'dashboard' && (
            <div className="space-y-6">
              {/* KPI Row */}
              <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
                {[
                  {
                    label: 'Registered Users',
                    value: analytics ? String(analytics.totalUsers) : '—',
                    sub: sessionUser ? 'Live aggregate (no PHI)' : 'Sign in for live KPIs',
                  },
                  {
                    label: 'Verified Partners',
                    value: analytics ? String(analytics.verifiedPartners) : '—',
                    sub: analytics ? `${analytics.pendingPartners} pending review` : 'Admin approval required',
                  },
                  {
                    label: 'Open Support Tickets',
                    value: analytics ? String(analytics.openSupportTickets) : '—',
                    sub: analytics ? `${analytics.activeDevices} active devices` : 'RLS queue',
                  },
                  {
                    label: 'Audit Events',
                    value: analytics ? String(analytics.totalAuditEvents) : '—',
                    sub: analytics ? `${analytics.totalHealthDocuments} vault docs` : 'Immutable ledger',
                  },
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
                {!authReady ? (
                  <p className={`text-sm ${mutedText}`}>Verifying Firebase Admin session…</p>
                ) : !sessionUser ? (
                  <div className="space-y-4">
                    <div>
                      <h2 className="text-base font-bold">Admin Sign In (Firebase Phone OTP)</h2>
                      <p className={`mt-1 text-xs ${mutedText}`}>
                        Sign in with your verified ADMIN mobile number. Token-paste login has been removed.
                      </p>
                    </div>
                    {!isFirebaseConfigured() && (
                      <p className="rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs font-medium text-amber-900">
                        Firebase web config is missing in this build (VITE_FIREBASE_API_KEY / VITE_FIREBASE_AUTH_DOMAIN / VITE_FIREBASE_PROJECT_ID).
                      </p>
                    )}
                    {otpStep === 'phone' ? (
                      <div className="flex flex-wrap items-end gap-3">
                        <div className="flex-1 min-w-[240px]">
                          <label className={`block text-xs font-semibold ${mutedText}`}>
                            Admin Mobile Number
                          </label>
                          <input
                            type="tel"
                            value={phone}
                            onChange={(e) => setPhone(e.target.value)}
                            placeholder="+91 98765 43210"
                            className={`mt-1 w-full rounded-xl border px-3.5 py-2 text-sm ${surface}`}
                          />
                        </div>
                        <button
                          type="button"
                          disabled={authBusy || !phone.trim()}
                          onClick={() => void handleSendOtp()}
                          className="rounded-xl bg-pulse px-5 py-2 text-sm font-bold text-white hover:bg-pulse-deep disabled:opacity-60"
                        >
                          {authBusy ? 'Sending…' : 'Send OTP'}
                        </button>
                      </div>
                    ) : (
                      <div className="flex flex-wrap items-end gap-3">
                        <div className="flex-1 min-w-[200px]">
                          <label className={`block text-xs font-semibold ${mutedText}`}>
                            6-Digit Verification Code
                          </label>
                          <input
                            type="text"
                            inputMode="numeric"
                            maxLength={6}
                            value={otp}
                            onChange={(e) => setOtp(e.target.value)}
                            placeholder="123456"
                            className={`mt-1 w-full rounded-xl border px-3.5 py-2 text-sm ${surface}`}
                          />
                        </div>
                        <button
                          type="button"
                          disabled={authBusy || otp.trim().length < 6}
                          onClick={() => void handleVerifyOtp()}
                          className="rounded-xl bg-pulse px-5 py-2 text-sm font-bold text-white hover:bg-pulse-deep disabled:opacity-60"
                        >
                          {authBusy ? 'Verifying…' : 'Verify & Sign In'}
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            clearRecaptcha();
                            setOtpStep('phone');
                            setOtp('');
                          }}
                          className={`rounded-xl border px-4 py-2 text-sm font-semibold ${surface}`}
                        >
                          Change number
                        </button>
                      </div>
                    )}
                    <div id="admin-recaptcha-container" />
                    {authError && (
                      <p className="rounded-xl border border-red-200 bg-red-50 p-3 text-xs font-medium text-red-700">
                        {authError}
                      </p>
                    )}
                  </div>
                ) : (
                  <div className="flex flex-wrap items-end gap-3">
                    <div className="min-w-[220px] flex-1">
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
                )}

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
                          {sessionUser
                            ? 'Click "Load Partners" to query GET /api/v1/admin/partners.'
                            : 'Sign in with an authorized ADMIN mobile number above to load partners.'}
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
                              onClick={() => void loadProviderDocs(p.id)}
                              className="rounded-lg border border-slate-300 px-3 py-1 text-xs font-semibold"
                            >
                              Docs
                            </button>
                            <button
                              type="button"
                              onClick={() => void handleSuperAdminReview(p.id, 'APPROVED')}
                              className="rounded-lg bg-emerald-600 px-3 py-1 text-xs font-semibold text-white"
                            >
                              Approve
                            </button>
                            <button
                              type="button"
                              onClick={() => void handleSuperAdminReview(p.id, 'ADDITIONAL_INFORMATION_REQUIRED')}
                              className="rounded-lg bg-amber-600 px-3 py-1 text-xs font-semibold text-white"
                            >
                              Request Info
                            </button>
                            <button
                              type="button"
                              onClick={() => void handleSuperAdminReview(p.id, 'REJECTED')}
                              className="rounded-lg bg-red-600 px-3 py-1 text-xs font-semibold text-white"
                            >
                              Reject
                            </button>
                            <button
                              type="button"
                              onClick={() => void handleSuperAdminReview(p.id, 'SUSPENDED')}
                              className="rounded-lg bg-slate-600 px-3 py-1 text-xs font-semibold text-white"
                            >
                              Suspend
                            </button>
                            {(providerDocs[p.id] ?? []).length > 0 && (
                              <div className="mt-2 flex flex-wrap justify-end gap-1.5">
                                {(providerDocs[p.id] ?? []).map((doc) => (
                                  <button
                                    key={doc.id}
                                    type="button"
                                    onClick={() => void handleOpenDoc(p.id, doc.id)}
                                    className="rounded bg-pulse-tint px-2 py-0.5 text-[11px] font-semibold text-pulse-deep underline"
                                  >
                                    {doc.documentCategory} ({doc.uploadStatus})
                                  </button>
                                ))}
                              </div>
                            )}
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
            <section className={`rounded-2xl border p-6 shadow-sm space-y-4 ${surface}`}>
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h2 className="text-base font-bold">Users &amp; Roles ({usersTotal})</h2>
                  <p className={`text-xs ${mutedText}`}>
                    Live from <code>GET /api/v1/admin/users</code> (ADMIN-only, paginated, zero PHI).
                  </p>
                </div>
                <div className="flex gap-2">
                  <input
                    value={usersSearch}
                    onChange={(e) => setUsersSearch(e.target.value)}
                    placeholder="Search name or phone"
                    className={`rounded-xl border px-3 py-1.5 text-xs ${surface}`}
                  />
                  <button
                    type="button"
                    disabled={!sessionUser || usersLoading}
                    onClick={() => void loadUsers()}
                    className="rounded-xl bg-pulse px-4 py-1.5 text-xs font-bold text-white disabled:opacity-50"
                  >
                    {usersLoading ? 'Loading…' : 'Refresh'}
                  </button>
                </div>
              </div>
              {usersError && (
                <p className="rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs text-amber-900">
                  {usersError}
                </p>
              )}
              <table className="w-full text-left text-xs">
                <thead className={`border-b uppercase ${mutedText}`}>
                  <tr>
                    <th className="py-2 pr-3">Name</th>
                    <th className="py-2 pr-3">Phone</th>
                    <th className="py-2 pr-3">Roles</th>
                    <th className="py-2 pr-3">Status</th>
                    <th className="py-2">Created</th>
                  </tr>
                </thead>
                <tbody>
                  {!sessionUser ? (
                    <tr>
                      <td colSpan={5} className={`py-8 text-center ${mutedText}`}>
                        Sign in via Partner Verification tab to query live users.
                      </td>
                    </tr>
                  ) : usersList.length === 0 ? (
                    <tr>
                      <td colSpan={5} className={`py-8 text-center ${mutedText}`}>
                        {usersLoading ? 'Loading users…' : 'No matching users found.'}
                      </td>
                    </tr>
                  ) : (
                    usersList.map((u) => (
                      <tr key={u.id} className="border-t border-inherit">
                        <td className="py-2.5 pr-3 font-semibold">{u.fullName ?? '—'}</td>
                        <td className="py-2.5 pr-3 font-mono">{u.phone}</td>
                        <td className="py-2.5 pr-3">{u.roles.join(', ') || '—'}</td>
                        <td className="py-2.5 pr-3 capitalize">{u.status}</td>
                        <td className="py-2.5">{u.createdAt.slice(0, 10)}</td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </section>
          )}

          {page === 'tickets' && (
            <section className={`rounded-2xl border p-6 shadow-sm space-y-4 ${surface}`}>
              <div className="flex items-center justify-between">
                <div>
                  <h2 className="text-base font-bold">Support Ticket Queue</h2>
                  <p className={`text-xs ${mutedText}`}>
                    Live from <code>GET /api/v1/admin/support-tickets</code> with audited status updates.
                  </p>
                </div>
                <button
                  type="button"
                  disabled={!sessionUser || ticketsLoading}
                  onClick={() => void loadTickets()}
                  className="rounded-xl bg-pulse px-4 py-1.5 text-xs font-bold text-white disabled:opacity-50"
                >
                  {ticketsLoading ? 'Loading…' : 'Refresh'}
                </button>
              </div>
              {ticketsError && (
                <p className="rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs text-amber-900">
                  {ticketsError}
                </p>
              )}
              <table className="w-full text-left text-xs">
                <thead className={`border-b uppercase ${mutedText}`}>
                  <tr>
                    <th className="py-2 pr-3">Category</th>
                    <th className="py-2 pr-3">Description</th>
                    <th className="py-2 pr-3">Status</th>
                    <th className="py-2">Update</th>
                  </tr>
                </thead>
                <tbody>
                  {!sessionUser ? (
                    <tr>
                      <td colSpan={4} className={`py-8 text-center ${mutedText}`}>
                        Sign in via Partner Verification tab to manage support tickets.
                      </td>
                    </tr>
                  ) : ticketsList.length === 0 ? (
                    <tr>
                      <td colSpan={4} className={`py-8 text-center ${mutedText}`}>
                        {ticketsLoading ? 'Loading tickets…' : 'No support tickets in queue.'}
                      </td>
                    </tr>
                  ) : (
                    ticketsList.map((tk) => (
                      <tr key={tk.id} className="border-t border-inherit">
                        <td className="py-2.5 pr-3 font-semibold">{tk.category}</td>
                        <td className="py-2.5 pr-3">{tk.description}</td>
                        <td className="py-2.5 pr-3 capitalize">{tk.status}</td>
                        <td className="py-2.5">
                          <select
                            value={tk.status}
                            onChange={(e) =>
                              void handleTicketStatus(
                                tk.id,
                                e.target.value as 'open' | 'in_progress' | 'waiting_user' | 'resolved' | 'closed',
                              )
                            }
                            className={`rounded-lg border px-2 py-1 text-xs ${surface}`}
                          >
                            <option value="open">Open</option>
                            <option value="in_progress">In Progress</option>
                            <option value="waiting_user">Waiting User</option>
                            <option value="resolved">Resolved</option>
                            <option value="closed">Closed</option>
                          </select>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </section>
          )}

          {page === 'audit' && (
            <section className={`rounded-2xl border p-6 shadow-sm space-y-4 ${surface}`}>
              <div className="flex items-center justify-between">
                <div>
                  <h2 className="text-base font-bold">Append-Only Audit Ledger</h2>
                  <p className={`text-xs ${mutedText}`}>
                    Live from <code>GET /api/v1/admin/audit-events</code> (secrets redacted automatically).
                  </p>
                </div>
                <button
                  type="button"
                  disabled={!sessionUser || auditLoading}
                  onClick={() => void loadAudit()}
                  className="rounded-xl bg-pulse px-4 py-1.5 text-xs font-bold text-white disabled:opacity-50"
                >
                  {auditLoading ? 'Loading…' : 'Refresh'}
                </button>
              </div>
              {auditError && (
                <p className="rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs text-amber-900">
                  {auditError}
                </p>
              )}
              <table className="w-full text-left text-xs">
                <thead className={`border-b uppercase ${mutedText}`}>
                  <tr>
                    <th className="py-2 pr-3">Timestamp</th>
                    <th className="py-2 pr-3">Action</th>
                    <th className="py-2 pr-3">Resource</th>
                    <th className="py-2">Actor</th>
                  </tr>
                </thead>
                <tbody>
                  {!sessionUser ? (
                    <tr>
                      <td colSpan={4} className={`py-8 text-center ${mutedText}`}>
                        Sign in via Partner Verification tab to view audit events.
                      </td>
                    </tr>
                  ) : auditList.length === 0 ? (
                    <tr>
                      <td colSpan={4} className={`py-8 text-center ${mutedText}`}>
                        {auditLoading ? 'Loading audit events…' : 'No audit events recorded.'}
                      </td>
                    </tr>
                  ) : (
                    auditList.map((ev) => (
                      <tr key={ev.id} className="border-t border-inherit">
                        <td className="py-2.5 pr-3 font-mono">{ev.timestamp.slice(0, 19).replace('T', ' ')}</td>
                        <td className="py-2.5 pr-3 font-semibold">{ev.action}</td>
                        <td className="py-2.5 pr-3">{ev.resourceType}</td>
                        <td className="py-2.5 font-mono">{ev.actorId ? ev.actorId.slice(0, 8) : 'system'}</td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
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
