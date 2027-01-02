import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { GHealthApiClient } from '@g-health/api-client';
import { getMessages } from '@g-health/localization';
import type {
  ApiHealthResponse,
  AuthUserSummary,
  RefillRequestView,
  RefillStatus,
  StockAvailabilityStatus,
  StockRecordView,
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

type TabKey = 'overview' | 'orders' | 'refills' | 'inventory' | 'profile' | 'pricing' | 'team' | 'auth';

const apiBaseUrl = import.meta.env.VITE_API_BASE_URL ?? 'https://jiya-one-api.onrender.com/api/v1';

export function App() {
  const t = getMessages('en');
  const [tab, setTab] = useState<TabKey>('overview');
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

  const [partnerId, setPartnerId] = useState('');
  const [stock, setStock] = useState<StockRecordView[]>([]);
  const [refills, setRefills] = useState<RefillRequestView[]>([]);
  const [orders, setOrders] = useState<
    Array<{
      id: string;
      medicineSummary: string;
      quantity: number;
      stockReserved: boolean;
      status: string;
      statusReason: string | null;
      createdAt: string;
    }>
  >([]);
  const [orderHistory, setOrderHistory] = useState<
    Record<string, Array<{ id: string; action: string; timestamp: string }>>
  >({});
  const [dataError, setDataError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  // Provider onboarding & verification state (M7)
  const [myProviders, setMyProviders] = useState<
    Array<{
      id: string;
      name: string;
      displayName: string | null;
      partnerType: string;
      registrationNumber: string;
      verificationStatus: string;
      lifecycleStatus: string;
      contactPhone: string | null;
      contactEmail: string | null;
      addressLine: string | null;
      city: string | null;
      state: string | null;
      postalCode: string | null;
      rejectionReason: string | null;
    }>
  >([]);
  const [provName, setProvName] = useState('');
  const [provType, setProvType] = useState<'pharmacy' | 'doctor' | 'clinic' | 'hospital' | 'lab'>('pharmacy');
  const [provRegNo, setProvRegNo] = useState('');
  const [provPhone, setProvPhone] = useState('');
  const [provEmail, setProvEmail] = useState('');
  const [provAddress, setProvAddress] = useState('');
  const [provCity, setProvCity] = useState('');
  const [provMsg, setProvMsg] = useState<string | null>(null);
  const [provDocs, setProvDocs] = useState<
    Record<
      string,
      Array<{
        id: string;
        documentCategory: string;
        uploadStatus: string;
        mimeType: string;
        licenseNumber?: string | null;
        issuingAuthority?: string | null;
        expiryDate?: string | null;
        isExpired?: boolean;
        isExpiringSoon?: boolean;
      }>
    >
  >({});
  const [licNumber, setLicNumber] = useState('');
  const [licAuthority, setLicAuthority] = useState('');
  const [licIssueDate, setLicIssueDate] = useState('');
  const [licExpiryDate, setLicExpiryDate] = useState('');
  const [pricingCat, setPricingCat] = useState<'pharmacy' | 'clinic' | 'lab' | 'hospital'>('pharmacy');
  const [pricingInterval, setPricingInterval] = useState<'monthly' | 'annual'>('monthly');

  // Add stock form
  const [medName, setMedName] = useState('');
  const [strength, setStrength] = useState('');
  const [packSize, setPackSize] = useState('');
  const [availability, setAvailability] = useState<StockAvailabilityStatus>('in_stock');

  const handleUnauthorized = useCallback(async () => {
    await signOutPortal().catch(() => undefined);
    setSessionUser(null);
    setStock([]);
    setRefills([]);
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
          if (!hasPortalRole(session.user.roles, 'PHARMACIST')) {
            await signOutPortal();
            if (active) {
              setSessionUser(null);
              setAuthError('Access denied. This portal requires the PHARMACIST role.');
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
            setAuthError(err instanceof Error ? err.message : 'Unable to verify Pharmacy session.');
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
      confirmationRef.current = await sendPhoneOtp(phone, 'pharmacy-recaptcha-container');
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
    setStock([]);
    setRefills([]);
    setDataError(null);
  };

  const loadPartnerData = async () => {
    if (!partnerId.trim()) {
      setDataError('Enter your Partner UUID to load your store data.');
      return;
    }
    setLoading(true);
    setDataError(null);
    try {
      const [s, r, o] = await Promise.all([
        client.listPartnerStock(partnerId.trim()),
        client.listPartnerRefills(partnerId.trim()),
        client.listPharmacyOrders(partnerId.trim()),
      ]);
      setStock(s);
      setRefills(r);
      setOrders(o);
    } catch (err: unknown) {
      setStock([]);
      setRefills([]);
      setOrders([]);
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

  const handleOrderStatus = async (orderId: string, nextStatus: string) => {
    setDataError(null);
    try {
      const reason =
        nextStatus === 'REJECTED' ? 'Unable to fulfil order from current stock.' : undefined;
      await client.transitionPharmacyOrderStatus(partnerId.trim(), orderId, nextStatus, reason);
      await loadPartnerData();
    } catch (err: unknown) {
      setDataError(err instanceof Error ? err.message : 'Order transition rejected.');
    }
  };

  const handleLoadOrderHistory = async (orderId: string) => {
    try {
      const events = await client.getPharmacyOrderHistory(partnerId.trim(), orderId);
      setOrderHistory((prev) => ({ ...prev, [orderId]: events }));
    } catch (err: unknown) {
      setDataError(err instanceof Error ? err.message : 'Unable to load order history.');
    }
  };

  const loadMyProviders = useCallback(async () => {
    setDataError(null);
    try {
      const list = await client.listMyProviders();
      setMyProviders(list);
    } catch (err: unknown) {
      setDataError(err instanceof Error ? err.message : 'Unable to load provider profiles.');
    }
  }, [client]);

  const handleRegisterProvider = async () => {
    if (!provName.trim() || !provRegNo.trim()) {
      setDataError('Provider name and registration number are required.');
      return;
    }
    setDataError(null);
    setProvMsg(null);
    try {
      await client.registerProvider({
        name: provName.trim(),
        partnerType: provType,
        registrationNumber: provRegNo.trim(),
        ...(provPhone.trim() ? { contactPhone: provPhone.trim() } : {}),
        ...(provEmail.trim() ? { contactEmail: provEmail.trim() } : {}),
        ...(provAddress.trim() ? { addressLine: provAddress.trim() } : {}),
        ...(provCity.trim() ? { city: provCity.trim() } : {}),
      });
      setProvName('');
      setProvRegNo('');
      setProvPhone('');
      setProvEmail('');
      setProvAddress('');
      setProvCity('');
      setProvMsg('Provider registered in DRAFT status. Upload verification docs and submit for review.');
      await loadMyProviders();
    } catch (err: unknown) {
      setDataError(err instanceof Error ? err.message : 'Provider registration failed.');
    }
  };

  const handleSubmitProvider = async (id: string) => {
    setDataError(null);
    setProvMsg(null);
    try {
      await client.submitProviderApplication(id);
      setProvMsg('Application submitted for ADMIN review.');
      await loadMyProviders();
    } catch (err: unknown) {
      setDataError(err instanceof Error ? err.message : 'Submission failed.');
    }
  };

  const handleLoadProviderDocs = async (id: string) => {
    try {
      const list = await client.listProviderDocuments(id);
      setProvDocs((prev) => ({ ...prev, [id]: list }));
    } catch (err: unknown) {
      setDataError(err instanceof Error ? err.message : 'Unable to load documents.');
    }
  };

  const handleUploadProviderDoc = async (id: string, file: File | null) => {
    if (!file) return;
    setDataError(null);
    setProvMsg(null);
    try {
      const buf = await file.arrayBuffer();
      const digest = await crypto.subtle.digest('SHA-256', buf);
      const checksumSha256 = Array.from(new Uint8Array(digest))
        .map((b) => b.toString(16).padStart(2, '0'))
        .join('');
      const init = await client.requestProviderDocumentUpload(id, {
        documentCategory: 'license',
        filename: file.name,
        mimeType: file.type || 'application/pdf',
        fileSize: file.size,
        checksumSha256,
        ...(licNumber.trim() ? { licenseNumber: licNumber.trim() } : {}),
        ...(licAuthority.trim() ? { issuingAuthority: licAuthority.trim() } : {}),
        ...(licIssueDate.trim() ? { issueDate: licIssueDate.trim() } : {}),
        ...(licExpiryDate.trim() ? { expiryDate: licExpiryDate.trim() } : {}),
        isMandatory: true,
      });
      const putRes = await fetch(init.uploadUrl, {
        method: 'PUT',
        headers: { 'Content-Type': file.type || 'application/pdf' },
        body: file,
      });
      if (!putRes.ok) {
        throw new Error(`Private R2 upload failed (${putRes.status}).`);
      }
      await client.completeProviderDocumentUpload(id, init.document.id);
      setProvMsg('Verification document uploaded securely to private R2 storage.');
      await handleLoadProviderDocs(id);
    } catch (err: unknown) {
      setDataError(err instanceof Error ? err.message : 'Document upload failed.');
    }
  };

  const navItems: Array<{ key: TabKey; label: string; icon: string }> = [
    { key: 'overview', label: 'Overview', icon: '▦' },
    { key: 'orders', label: 'Fulfilment Orders', icon: '▤' },
    { key: 'refills', label: 'Refill Requests', icon: '↻' },
    { key: 'inventory', label: 'Inventory & Stock', icon: '▣' },
    { key: 'profile', label: 'Provider Onboarding', icon: '⌂' },
    { key: 'pricing', label: 'Plans & Pricing', icon: '₹' },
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

          {tab === 'orders' && (
            <div className={`overflow-hidden rounded-2xl border shadow-sm ${surface}`}>
              <table className="w-full text-left text-sm">
                <thead className={`border-b text-xs uppercase ${mutedText}`}>
                  <tr>
                    <th className="px-5 py-3.5">Summary</th>
                    <th className="px-5 py-3.5">Qty</th>
                    <th className="px-5 py-3.5">Status</th>
                    <th className="px-5 py-3.5">Reserved</th>
                    <th className="px-5 py-3.5 text-right">Workflow Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {orders.length === 0 ? (
                    <tr>
                      <td colSpan={5} className={`px-5 py-10 text-center ${mutedText}`}>
                        No fulfilment orders loaded. Authenticate in <strong>Auth Session</strong> and enter your Partner UUID.
                      </td>
                    </tr>
                  ) : (
                    orders.map((o) => (
                      <tr key={o.id} className="border-t border-inherit">
                        <td className="px-5 py-3.5 font-semibold">
                          <div>{o.medicineSummary}</div>
                          {(orderHistory[o.id] ?? []).length > 0 && (
                            <div className={`mt-1 text-[11px] font-normal ${mutedText}`}>
                              {(orderHistory[o.id] ?? [])
                                .map((h) => `${h.action} (${h.timestamp.slice(0, 16)})`)
                                .join(' · ')}
                            </div>
                          )}
                        </td>
                        <td className="px-5 py-3.5">{o.quantity}</td>
                        <td className="px-5 py-3.5 font-bold">{o.status}</td>
                        <td className="px-5 py-3.5">{o.stockReserved ? 'Yes' : 'No'}</td>
                        <td className="px-5 py-3.5 text-right space-x-1.5">
                          <button
                            type="button"
                            onClick={() => void handleLoadOrderHistory(o.id)}
                            className="rounded-lg border border-slate-300 px-2.5 py-1 text-xs font-semibold"
                          >
                            History
                          </button>
                          {o.status === 'PENDING' && (
                            <>
                              <button
                                type="button"
                                onClick={() => void handleOrderStatus(o.id, 'ACCEPTED')}
                                className="rounded-lg bg-emerald-600 px-2.5 py-1 text-xs font-semibold text-white"
                              >
                                Accept
                              </button>
                              <button
                                type="button"
                                onClick={() => void handleOrderStatus(o.id, 'REJECTED')}
                                className="rounded-lg bg-red-600 px-2.5 py-1 text-xs font-semibold text-white"
                              >
                                Reject
                              </button>
                            </>
                          )}
                          {o.status === 'ACCEPTED' && (
                            <button
                              type="button"
                              onClick={() => void handleOrderStatus(o.id, 'PREPARING')}
                              className="rounded-lg bg-pulse px-2.5 py-1 text-xs font-semibold text-white"
                            >
                              Prepare
                            </button>
                          )}
                          {o.status === 'PREPARING' && (
                            <button
                              type="button"
                              onClick={() => void handleOrderStatus(o.id, 'READY')}
                              className="rounded-lg bg-sky-600 px-2.5 py-1 text-xs font-semibold text-white"
                            >
                              Ready
                            </button>
                          )}
                          {o.status === 'READY' && (
                            <button
                              type="button"
                              onClick={() => void handleOrderStatus(o.id, 'DISPATCHED')}
                              className="rounded-lg bg-indigo-600 px-2.5 py-1 text-xs font-semibold text-white"
                            >
                              Dispatch
                            </button>
                          )}
                          {o.status === 'DISPATCHED' && (
                            <button
                              type="button"
                              onClick={() => void handleOrderStatus(o.id, 'DELIVERED')}
                              className="rounded-lg bg-emerald-700 px-2.5 py-1 text-xs font-semibold text-white"
                            >
                              Delivered
                            </button>
                          )}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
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
            <div className="space-y-5">
              <section className={`rounded-2xl border p-6 shadow-sm space-y-4 ${surface}`}>
                <div className="flex items-center justify-between">
                  <div>
                    <h2 className="text-base font-bold">Provider Registration &amp; Onboarding (M7)</h2>
                    <p className={`text-xs ${mutedText}`}>
                      Connected to <code>POST /api/v1/providers</code>. Supports Pharmacy, Doctor, Clinic, Hospital &amp; Lab. All registrations start as <strong>DRAFT</strong> until Admin review.
                    </p>
                  </div>
                  <button
                    type="button"
                    disabled={!sessionUser}
                    onClick={() => void loadMyProviders()}
                    className="rounded-xl border border-slate-300 px-3 py-1.5 text-xs font-semibold disabled:opacity-50"
                  >
                    Load My Providers
                  </button>
                </div>
                {provMsg && (
                  <p className="rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-xs font-medium text-emerald-800">
                    {provMsg}
                  </p>
                )}
                <div className="grid gap-3 sm:grid-cols-3">
                  <input
                    value={provName}
                    onChange={(e) => setProvName(e.target.value)}
                    placeholder="Organization / Clinic Name"
                    className={`rounded-xl border px-3 py-2 text-xs ${surface}`}
                  />
                  <select
                    value={provType}
                    onChange={(e) =>
                      setProvType(e.target.value as 'pharmacy' | 'doctor' | 'clinic' | 'hospital' | 'lab')
                    }
                    className={`rounded-xl border px-3 py-2 text-xs ${surface}`}
                  >
                    <option value="pharmacy">Pharmacy</option>
                    <option value="doctor">Doctor</option>
                    <option value="clinic">Clinic</option>
                    <option value="hospital">Hospital</option>
                    <option value="lab">Diagnostic Lab</option>
                  </select>
                  <input
                    value={provRegNo}
                    onChange={(e) => setProvRegNo(e.target.value)}
                    placeholder="Registration / License #"
                    className={`rounded-xl border px-3 py-2 text-xs ${surface}`}
                  />
                  <input
                    value={provPhone}
                    onChange={(e) => setProvPhone(e.target.value)}
                    placeholder="Contact Phone"
                    className={`rounded-xl border px-3 py-2 text-xs ${surface}`}
                  />
                  <input
                    value={provEmail}
                    onChange={(e) => setProvEmail(e.target.value)}
                    placeholder="Contact Email"
                    className={`rounded-xl border px-3 py-2 text-xs ${surface}`}
                  />
                  <input
                    value={provCity}
                    onChange={(e) => setProvCity(e.target.value)}
                    placeholder="City"
                    className={`rounded-xl border px-3 py-2 text-xs ${surface}`}
                  />
                </div>
                <input
                  value={provAddress}
                  onChange={(e) => setProvAddress(e.target.value)}
                  placeholder="Street Address"
                  className={`w-full rounded-xl border px-3 py-2 text-xs ${surface}`}
                />
                <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-3 text-xs text-slate-700">
                  <strong>License Metadata (for document upload below):</strong> Enter license number, issuing authority, issue date, and expiry date before choosing your PDF/image file. Platform approval is an internal JIYA ONE onboarding check and does not replace government licenses.
                  <div className="mt-2 grid gap-2 sm:grid-cols-4">
                    <input value={licNumber} onChange={(e) => setLicNumber(e.target.value)} placeholder="License #" className={`rounded-lg border px-2.5 py-1.5 text-xs ${surface}`} />
                    <input value={licAuthority} onChange={(e) => setLicAuthority(e.target.value)} placeholder="Issuing Authority" className={`rounded-lg border px-2.5 py-1.5 text-xs ${surface}`} />
                    <input value={licIssueDate} onChange={(e) => setLicIssueDate(e.target.value)} placeholder="Issue (YYYY-MM-DD)" className={`rounded-lg border px-2.5 py-1.5 text-xs ${surface}`} />
                    <input value={licExpiryDate} onChange={(e) => setLicExpiryDate(e.target.value)} placeholder="Expiry (YYYY-MM-DD)" className={`rounded-lg border px-2.5 py-1.5 text-xs ${surface}`} />
                  </div>
                </div>
                <button
                  type="button"
                  disabled={!sessionUser}
                  onClick={() => void handleRegisterProvider()}
                  className="rounded-xl bg-pulse px-5 py-2 text-xs font-bold text-white hover:bg-pulse-deep disabled:opacity-50"
                >
                  Register Provider (DRAFT)
                </button>
              </section>

              <section className={`overflow-hidden rounded-2xl border shadow-sm ${surface}`}>
                <table className="w-full text-left text-xs">
                  <thead className={`border-b uppercase ${mutedText}`}>
                    <tr>
                      <th className="px-5 py-3">Provider</th>
                      <th className="px-5 py-3">Type</th>
                      <th className="px-5 py-3">Lifecycle</th>
                      <th className="px-5 py-3">Documents (Private R2)</th>
                      <th className="px-5 py-3 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {myProviders.length === 0 ? (
                      <tr>
                        <td colSpan={5} className={`px-5 py-8 text-center ${mutedText}`}>
                          {sessionUser ? 'Click "Load My Providers" or register one above.' : 'Sign in via Auth Session first.'}
                        </td>
                      </tr>
                    ) : (
                      myProviders.map((mp) => (
                        <tr key={mp.id} className="border-t border-inherit">
                          <td className="px-5 py-3 font-semibold">
                            <div>{mp.displayName ?? mp.name}</div>
                            <div className={`font-mono text-[11px] ${mutedText}`}>{mp.registrationNumber}</div>
                            {mp.rejectionReason && (
                              <div className="mt-1 text-[11px] font-medium text-red-600">
                                Rejected: {mp.rejectionReason}
                              </div>
                            )}
                          </td>
                          <td className="px-5 py-3 capitalize">{mp.partnerType}</td>
                          <td className="px-5 py-3 font-bold">{mp.lifecycleStatus}</td>
                          <td className="px-5 py-3">
                            <input
                              type="file"
                              accept=".pdf,image/png,image/jpeg,image/webp"
                              onChange={(e) => void handleUploadProviderDoc(mp.id, e.target.files?.[0] ?? null)}
                              className="text-[11px]"
                            />
                            {(provDocs[mp.id] ?? []).length > 0 && (
                              <div className={`mt-1 space-y-0.5 text-[11px] ${mutedText}`}>
                                {(provDocs[mp.id] ?? []).map((d) => (
                                  <div key={d.id}>
                                    {d.documentCategory}: <strong>{d.uploadStatus}</strong>
                                    {d.licenseNumber ? ` · #${d.licenseNumber}` : ''}
                                    {d.expiryDate ? ` · exp ${d.expiryDate}` : ''}
                                    {d.isExpired ? <span className="ml-1 font-bold text-red-600">EXPIRED</span> : d.isExpiringSoon ? <span className="ml-1 font-bold text-amber-600">EXPIRING SOON</span> : null}
                                  </div>
                                ))}
                              </div>
                            )}
                          </td>
                          <td className="px-5 py-3 text-right space-x-1.5">
                            <button
                              type="button"
                              onClick={() => void handleLoadProviderDocs(mp.id)}
                              className="rounded-lg border border-slate-300 px-2.5 py-1 text-xs font-semibold"
                            >
                              Docs
                            </button>
                            {(mp.lifecycleStatus === 'DRAFT' || mp.lifecycleStatus === 'REJECTED') && (
                              <button
                                type="button"
                                onClick={() => void handleSubmitProvider(mp.id)}
                                className="rounded-lg bg-pulse px-2.5 py-1 text-xs font-semibold text-white"
                              >
                                {mp.lifecycleStatus === 'REJECTED' ? 'Resubmit' : 'Submit'}
                              </button>
                            )}
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </section>
            </div>
          )}

          {tab === 'pricing' && (() => {
            const CATALOG = {
              pharmacy: {
                label: 'Medical Store / Pharmacy',
                monthly: 499,
                annual: 4999,
                savings: 989,
                features: [
                  'Inventory & stock status management',
                  'Incoming refill requests',
                  'Fulfilment order queue & tracking',
                  'Immutable order audit history',
                  'Role-isolated team access',
                ],
              },
              clinic: {
                label: 'Clinic',
                monthly: 999,
                annual: 9999,
                savings: 1989,
                features: [
                  'Verified clinic profile & listing',
                  'Private R2 verification documents',
                  'Appointment coordination',
                  'Authorized staff roles',
                  'Consent-scoped patient sharing',
                ],
              },
              lab: {
                label: 'Diagnostic Lab',
                monthly: 999,
                annual: 9999,
                savings: 1989,
                features: [
                  'Verified diagnostic lab profile',
                  'Private R2 verification documents',
                  'Report upload workflow',
                  'Authorized lab staff access',
                  'Consent-scoped patient sharing',
                ],
              },
              hospital: {
                label: 'Hospital',
                monthly: 999,
                annual: 9999,
                savings: 1989,
                features: [
                  'Verified hospital organization profile',
                  'Private R2 verification documents',
                  'Multi-staff role management',
                  'Consent-scoped Health Vault access',
                  'Priority operational support',
                ],
              },
            } as const;
            const current = CATALOG[pricingCat];
            const basePrice = pricingInterval === 'monthly' ? current.monthly : current.annual;
            const gstAmount = Math.round(basePrice * 18) / 100;
            const totalWithGst = basePrice + gstAmount;
            return (
              <div className="max-w-3xl space-y-6">
                <div className={`rounded-2xl border p-6 shadow-sm space-y-5 ${surface}`}>
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <h2 className="text-lg font-bold">Partner Plans &amp; Pricing</h2>
                      <p className={`text-xs ${mutedText}`}>
                        Every partner category includes a <strong>7-day free trial</strong>. No automatic charge after the trial ends.
                      </p>
                    </div>
                    <div className={`inline-flex rounded-xl border p-1 ${surface}`}>
                      <button
                        type="button"
                        onClick={() => setPricingInterval('monthly')}
                        className={`rounded-lg px-3.5 py-1.5 text-xs font-bold transition ${
                          pricingInterval === 'monthly' ? 'bg-pulse text-white' : mutedText
                        }`}
                      >
                        Monthly
                      </button>
                      <button
                        type="button"
                        onClick={() => setPricingInterval('annual')}
                        className={`rounded-lg px-3.5 py-1.5 text-xs font-bold transition ${
                          pricingInterval === 'annual' ? 'bg-pulse text-white' : mutedText
                        }`}
                      >
                        Annual (Save)
                      </button>
                    </div>
                  </div>

                  <div className="flex flex-wrap gap-2">
                    {(['pharmacy', 'clinic', 'lab', 'hospital'] as const).map((cat) => (
                      <button
                        key={cat}
                        type="button"
                        onClick={() => setPricingCat(cat)}
                        className={`rounded-xl border px-3.5 py-2 text-xs font-semibold transition ${
                          pricingCat === cat
                            ? 'border-pulse bg-pulse-tint text-pulse-deep'
                            : surface
                        }`}
                      >
                        {CATALOG[cat].label}
                      </button>
                    ))}
                  </div>

                  <div className={`rounded-2xl border p-6 space-y-4 ${dark ? 'border-[#2E3646] bg-[#101319]' : 'border-orange-200 bg-orange-50/40'}`}>
                    <div className="flex flex-wrap items-start justify-between gap-4">
                      <div>
                        <span className="inline-flex items-center rounded-full bg-emerald-100 px-3 py-1 text-[11px] font-bold text-emerald-800">
                          7-Day Free Trial
                        </span>
                        <h3 className="mt-2 text-xl font-extrabold">{current.label}</h3>
                        <p className={`text-xs ${mutedText}`}>
                          Plan code: <code>{pricingCat}-{pricingInterval}</code>
                        </p>
                      </div>
                      <div className="text-right">
                        <div className="text-3xl font-extrabold text-pulse">
                          ₹{basePrice.toLocaleString('en-IN')}
                          <span className={`text-sm font-medium ${mutedText}`}>
                            /{pricingInterval === 'monthly' ? 'mo' : 'yr'}
                          </span>
                        </div>
                        <div className={`mt-1 text-xs ${mutedText}`}>
                          + 18% GST (₹{gstAmount.toFixed(2)}) = ₹{totalWithGst.toFixed(2)} total
                        </div>
                        {pricingInterval === 'annual' && (
                          <div className="mt-1 inline-block rounded-full bg-emerald-100 px-2.5 py-0.5 text-[11px] font-bold text-emerald-800">
                            Save ₹{current.savings.toLocaleString('en-IN')}/year vs monthly
                          </div>
                        )}
                      </div>
                    </div>

                    <ul className="grid gap-2 sm:grid-cols-2 text-xs">
                      {current.features.map((feat) => (
                        <li key={feat} className="flex items-center gap-2">
                          <span className="font-bold text-emerald-600">✓</span>
                          <span>{feat}</span>
                        </li>
                      ))}
                    </ul>

                    <div className="rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs text-amber-900">
                      <strong>Payment Setup Pending:</strong> Plans are saved as inactive drafts (<code>is_active = false</code>). Live payment collection is not active yet. After a 7-day trial ends, paid-only entitlements pause safely without deleting your partner data or auto-charging your account.
                    </div>
                  </div>
                </div>
              </div>
            );
          })()}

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
              <h2 className="text-base font-bold">Pharmacy Sign In (Firebase Phone OTP)</h2>
              <p className={`mt-1 text-sm ${mutedText}`}>
                Sign in with your verified PHARMACIST mobile number. Token-paste login has been removed.
              </p>
              {!authReady ? (
                <p className={`mt-4 text-sm ${mutedText}`}>Verifying Firebase session…</p>
              ) : !sessionUser ? (
                <div className="mt-4 space-y-3">
                  {!isFirebaseConfigured() && (
                    <p className="rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs font-medium text-amber-900">
                      Firebase web config is missing in this build (VITE_FIREBASE_API_KEY / VITE_FIREBASE_AUTH_DOMAIN / VITE_FIREBASE_PROJECT_ID).
                    </p>
                  )}
                  {otpStep === 'phone' ? (
                    <>
                      <input
                        type="tel"
                        value={phone}
                        onChange={(e) => setPhone(e.target.value)}
                        placeholder="+91 98765 43210"
                        className={`w-full rounded-xl border px-3.5 py-2 text-sm ${surface}`}
                      />
                      <button
                        type="button"
                        disabled={authBusy || !phone.trim()}
                        onClick={() => void handleSendOtp()}
                        className="rounded-xl bg-pulse px-5 py-2 text-sm font-bold text-white hover:bg-pulse-deep disabled:opacity-60"
                      >
                        {authBusy ? 'Sending…' : 'Send OTP'}
                      </button>
                    </>
                  ) : (
                    <>
                      <input
                        type="text"
                        inputMode="numeric"
                        maxLength={6}
                        value={otp}
                        onChange={(e) => setOtp(e.target.value)}
                        placeholder="6-digit verification code"
                        className={`w-full rounded-xl border px-3.5 py-2 text-sm ${surface}`}
                      />
                      <div className="flex gap-2">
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
                    </>
                  )}
                  <div id="pharmacy-recaptcha-container" />
                  {authError && (
                    <p className="rounded-xl border border-red-200 bg-red-50 p-3 text-xs font-medium text-red-700">
                      {authError}
                    </p>
                  )}
                </div>
              ) : (
                <div className="mt-4 space-y-3">
                  <p className="rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-xs font-medium text-emerald-800">
                    Signed in as {sessionUser.phone} (PHARMACIST verified).
                  </p>
                  <input
                    value={partnerId}
                    onChange={(e) => setPartnerId(e.target.value)}
                    placeholder="Partner UUID"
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
              )}
            </section>
          )}
        </main>
      </div>
    </div>
  );
}
