"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Image from "next/image";
import { KioskBackground } from "@/components/kiosk-background";
import { Icon } from "@/components/icon";
import { LoginScreen } from "@/components/login-screen";
import { Alert, Button, Card, EmptyState, ErrorState, Field, LoadingState, Modal, Select, Textarea, TicketBadge, cx } from "@/components/ui";
import { api, clearAccessToken, getAccessToken, setAccessToken, setStoredUser } from "@/lib/api";
import { elapsedMinutes, errorMessage, formatTime } from "@/lib/format";
import type { Counter, CounterDashboard, CrmTicketStatus, Service, Ticket, TicketActionResult, User } from "@/lib/types";
import { useQueueSocket } from "@/lib/ws";

type PanelAction = "call-next" | "recall" | "skip" | "start" | "finish" | "cancel-service" | "pause";

export default function LoketPage() {
  const [session, setSession] = useState<User | null>(null);
  const [token, setToken] = useState<string | null>(null);
  const [checking, setChecking] = useState(true);

  useEffect(() => {
    const storedToken = getAccessToken();
    if (!storedToken) {
      setChecking(false);
      return;
    }
    setToken(storedToken);
    api.me().then((user) => {
      if (!user.active) throw new Error("Akun Anda tidak aktif. Hubungi administrator.");
      setSession(user);
      setStoredUser(user);
    }).catch(() => clearAccessToken()).finally(() => setChecking(false));
  }, []);

  const logout = useCallback(() => {
    clearAccessToken();
    setSession(null);
    setToken(null);
  }, []);

  useEffect(() => {
    const onExpired = () => logout();
    window.addEventListener("antrian:auth-expired", onExpired);
    return () => window.removeEventListener("antrian:auth-expired", onExpired);
  }, [logout]);

  if (checking) return <div className="dark-grid flex min-h-dvh items-center justify-center px-4"><LoadingState label="Memeriksa sesi petugas..." /></div>;
  if (!session || !token) return <StaffLogin onSuccess={(accessToken, user) => { setAccessToken(accessToken); setStoredUser(user); setToken(accessToken); setSession(user); }} />;
  return <CounterPanel session={session} onLogout={logout} />;
}

function StaffLogin({ onSuccess }: { onSuccess: (token: string, user: User) => void }) {
  const [username, setUsername] = useState("");
  const [pin, setPin] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!username.trim() || !pin) {
      setError("Masukkan username dan PIN Monitoring CS.");
      return;
    }
    setSubmitting(true);
    setError(null);
    try {
      const result = await api.staffLogin(username.trim(), pin);
      if (!result.user.active) throw new Error("Akun Anda tidak aktif. Hubungi administrator.");
      onSuccess(result.access_token, result.user);
    } catch (loginError) {
      setError(errorMessage(loginError));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <LoginScreen
      mode="counter"
      authMethod="monitor_cs"
      email={username}
      password={pin}
      error={error}
      submitting={submitting}
      onEmailChange={setUsername}
      onPasswordChange={setPin}
      onSubmit={submit}
    />
  );
}

function formatSentenceCase(value: string): string {
  const trimmed = value.trim();
  if (!trimmed) return trimmed;
  const lower = trimmed.toLocaleLowerCase("id-ID");
  return lower.charAt(0).toLocaleUpperCase("id-ID") + lower.slice(1);
}

function formatLocationEnDash(value?: string | null): string {
  return (value || "Lokasi cabang")
    .replace(/^Raja Emas Indonesia\s*[-\u2013]\s*/i, "")
    .replace(/\s*-\s*/g, " \u2013 ");
}

function formatRunningTimer(startIso: string, nowMs: number): string {
  const elapsedSec = Math.max(0, Math.floor((nowMs - new Date(startIso).getTime()) / 1000));
  const mins = Math.floor(elapsedSec / 60);
  const secs = elapsedSec % 60;
  return `${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;
}

function CounterPanel({ session, onLogout }: { session: User; onLogout: () => void }) {
  const [counterId, setCounterId] = useState<string>(session.counter_id == null ? "" : String(session.counter_id));
  const [serviceFilter, setServiceFilter] = useState<string>("");
  const [counters, setCounters] = useState<Counter[]>([]);
  const [dashboard, setDashboard] = useState<CounterDashboard | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<unknown>(null);
  const [apiConnectionStatus, setApiConnectionStatus] = useState<"connecting" | "connected" | "offline">("connecting");
  const [actionLoading, setActionLoading] = useState<PanelAction | null>(null);
  const [actionMessage, setActionMessage] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [skipOpen, setSkipOpen] = useState(false);
  const [skipReason, setSkipReason] = useState("");
  const [skipReasonError, setSkipReasonError] = useState<string | null>(null);
  const [finishOpen, setFinishOpen] = useState(false);
  const [cancelInquiryOpen, setCancelInquiryOpen] = useState(false);
  const [cancelReason, setCancelReason] = useState("");
  const [cancelReasonError, setCancelReasonError] = useState<string | null>(null);
  const [services, setServices] = useState<Service[]>([]);
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    if (session.role !== "admin") return;
    api.adminCounters().then((items) => {
      setCounters(items.filter((counter) => counter.active));
      setCounterId((current) => current || String(items.find((counter) => counter.active)?.id ?? ""));
    }).catch(() => setCounters([]));
  }, [session.role]);

  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, []);

  useEffect(() => {
    api.display(session.branch?.code).then((display) => {
      const activeServices = display.services.filter((service) => service.active);
      setServices(activeServices);
    }).catch(() => setServices([]));
  }, [session.branch?.code]);

  const loadDashboard = useCallback(async (background = false) => {
    if (!session) return;
    if (background) setRefreshing(true);
    else setLoading(true);
    setError(null);
    try {
      const result = await api.counterMine(session.role === "admin" && counterId ? counterId : undefined, serviceFilter || undefined, !serviceFilter);
      setDashboard(result);
      setApiConnectionStatus("connected");
      if (session.role === "admin") setCounterId(String(result.counter.id));
    } catch (loadError) {
      setError(loadError);
      setApiConnectionStatus("offline");
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [session, counterId, serviceFilter]);

  useEffect(() => {
    if (session.role !== "admin" || counterId) void loadDashboard();
  }, [loadDashboard, session.role, counterId]);

  const socketStatus = useQueueSocket(
    dashboard ? `counter.${dashboard.counter.id}` : null,
    (message) => { if (!["connected", "pong"].includes(message.event)) void loadDashboard(true); },
    {
      getToken: () => dashboard ? api.realtimeTicket(`counter.${dashboard.counter.id}`).then((result) => result.ticket) : Promise.resolve(null),
      pollInterval: 8000,
      fallback: () => loadDashboard(true),
    },
  );
  const connectionStatus =
    socketStatus === "connected"
      ? "realtime"
      : apiConnectionStatus === "connected"
        ? "polling"
        : apiConnectionStatus === "offline"
          ? "offline"
          : "connecting";

  const runAction = async (action: PanelAction, ticketId?: Ticket["id"], body?: Record<string, unknown>) => {
    if (!dashboard || action === "pause") return;
    setActionLoading(action);
    setActionError(null);
    setActionMessage(null);
    try {
      let result: TicketActionResult;
      if (action === "call-next") result = await api.callNext(dashboard.counter.id, serviceFilter || undefined, !serviceFilter);
      else if (ticketId != null) result = await api.ticketAction(ticketId, action, body);
      else return;
      if ((action === "call-next" || action === "recall") && result.ticket?.ticket_code) {
        setActionMessage(`Nomor ${result.ticket.ticket_code} dipanggil ke ${dashboard.counter.name}`);
      } else {
        setActionMessage(result.message ?? "Status antrian berhasil diperbarui.");
      }
      setSkipOpen(false);
      setFinishOpen(false);
      setCancelInquiryOpen(false);
      setCancelReason("");
      setCancelReasonError(null);
      await loadDashboard(true);
    } catch (failure) {
      setActionError(errorMessage(failure));
    } finally {
      setActionLoading(null);
    }
  };

  const togglePause = async () => {
    if (!dashboard) return;
    const nextPaused = !dashboard.paused;
    setActionLoading("pause");
    setActionError(null);
    setActionMessage(null);
    try {
      const result = await api.pauseCounter(dashboard.counter.id, nextPaused);
      setActionMessage(result.message);
      await loadDashboard(true);
    } catch (failure) {
      setActionError(errorMessage(failure));
    } finally {
      setActionLoading(null);
    }
  };

  const active = dashboard?.active_ticket ?? null;
  const activeStatus = active?.status;
  const isPriceInquiry = Boolean(active?.service?.name?.toLowerCase().includes("tanya harga"));
  const [crmStatus, setCrmStatus] = useState<CrmTicketStatus | null>(null);
  const [crmChecking, setCrmChecking] = useState(false);

  const checkCrmStatus = useCallback(async (ticketId: Ticket["id"], manual = false) => {
    if (manual) setCrmChecking(true);
    try {
      const res = await api.counterTicketCrmStatus(ticketId, manual);
      setCrmStatus(res);
      if (manual) {
        await loadDashboard(true);
      }
    } catch {
      if (manual) {
        await loadDashboard(true);
      }
    } finally {
      if (manual) setCrmChecking(false);
    }
  }, [loadDashboard]);

  useEffect(() => {
    if (activeStatus !== "serving" || !active?.id) {
      setCrmStatus(null);
      return;
    }
    void checkCrmStatus(active.id);
    const timer = setInterval(() => {
      void checkCrmStatus(active.id);
    }, 8000);
    return () => clearInterval(timer);
  }, [activeStatus, active?.id, checkCrmStatus]);

  return (
    <main className="relative min-h-dvh overflow-x-hidden bg-[#f6f6ff] text-[#0f052c]">
      <KioskBackground />
      <header className="relative z-10 border-b border-purple-100/70 bg-white/90 backdrop-blur-xl">
        <div className="mx-auto flex min-h-[72px] max-w-[1440px] flex-wrap items-center justify-between gap-4 px-4 py-3 sm:px-6 lg:px-8">
          <div className="flex items-center gap-3">
            <Image src="/logo-rei-2.webp" alt="Logo Raja Emas Indonesia" width={40} height={40} className="h-10 w-10 shrink-0 object-contain" priority />
            <span className="font-sans text-sm font-bold uppercase tracking-normal text-[#8f670c] sm:text-base">Raja Emas Indonesia</span>
          </div>
          <div className="flex items-center gap-3 sm:gap-4">
            <span className={cx(
              "inline-flex h-8 items-center gap-1.5 rounded-full border px-3 text-xs font-medium",
              connectionStatus === "realtime"
                ? "border-[#bbf7d0] bg-[#f0fdf4] text-[#166534]"
                : connectionStatus === "polling" || connectionStatus === "connecting"
                  ? "border-amber-200 bg-amber-50 text-amber-800"
                  : "border-line bg-white text-muted",
            )}>
              <span className={cx("h-2 w-2 rounded-full", connectionStatus === "realtime" ? "bg-[#16a34a]" : connectionStatus === "polling" || connectionStatus === "connecting" ? "bg-amber-500" : "bg-slate-400")} />
              {connectionStatus === "realtime"
                ? "Terhubung"
                : connectionStatus === "polling"
                  ? "Terhubung (Polling)"
                  : connectionStatus === "connecting"
                    ? "Menghubungkan"
                    : "Offline"}
            </span>
            <span aria-hidden="true" className="hidden h-6 w-px bg-line sm:block" />
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-brand/25 bg-transparent text-brand">
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><circle cx="12" cy="8" r="4" /><path d="M5 20a7 7 0 0 1 14 0" /></svg>
            </span>
            <div className="hidden min-w-0 sm:block">
              <p className="truncate text-sm font-normal text-ink">{session.name}</p>
              <p className="text-[10px] font-normal text-muted">{session.role === "admin" ? "Administrator" : "Customer service"}</p>
            </div>
            <button
              type="button"
              onClick={onLogout}
              className="inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-sm font-normal text-brand transition hover:bg-brand-soft"
            >
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M14 8v-2a2 2 0 0 0 -2 -2h-7a2 2 0 0 0 -2 2v12a2 2 0 0 0 2 2h7a2 2 0 0 0 2 -2v-2" /><path d="M9 12h12l-3 -3" /><path d="M18 15l3 -3" /></svg>
              <span>Keluar</span>
            </button>
          </div>
        </div>
      </header>
      <div className="relative z-[1] mx-auto max-w-[1440px] px-4 py-6 sm:px-6 sm:py-8 lg:px-8">
        <div className="mb-6 flex flex-col justify-between gap-5 lg:flex-row lg:items-end">
          <div>
            <div className="flex flex-wrap items-center gap-2.5">
              <h1 className="text-2xl font-semibold tracking-tight text-brand-dark sm:text-3xl">{dashboard?.counter.name ?? "Counter Anda"}</h1>
              {dashboard?.paused ? (
                <span className="inline-flex items-center gap-1.5 rounded-full border border-amber-300 bg-amber-50 px-3 py-1 text-xs font-medium text-amber-800">
                  Sedang Jeda
                </span>
              ) : null}
            </div>
            <div className="mt-1.5 flex flex-wrap items-center gap-x-4 gap-y-1 text-sm font-normal text-muted">
              <p className="flex items-center gap-2">
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" className="shrink-0 text-gold-dark" aria-hidden="true"><path d="M12 21s-6-5.686-6-10a6 6 0 1 1 12 0c0 4.314-6 10-6 10z" /><circle cx="12" cy="11" r="2.5" /></svg>
                {formatLocationEnDash(session.branch?.name)}
              </p>
              {dashboard?.monitor_cs_staff_name ? (
                <p className="inline-flex items-center gap-1.5 text-xs font-medium text-brand-dark">
                  <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" aria-hidden="true" />
                  CS Monitor: {dashboard.monitor_cs_staff_name}
                </p>
              ) : null}
            </div>
          </div>
          <div className="grid items-end gap-3 sm:grid-cols-2 lg:flex lg:flex-wrap">
            {session.role === "admin" ? (
              <Field label="Counter" htmlFor="counter-select">
                <Select
                  id="counter-select"
                  aria-label="Pilih counter untuk administrator"
                  value={counterId}
                  onChange={(event) => { setCounterId(event.target.value); setDashboard(null); }}
                  className="min-w-[140px]"
                >
                  <option value="">Pilih counter</option>
                  {counters.map((counter) => <option key={counter.id} value={counter.id}>{counter.name}</option>)}
                </Select>
              </Field>
            ) : (
              <div className="min-w-[140px]">
                <p className="mb-1.5 text-xs font-bold text-muted">Counter</p>
                <p className="flex min-h-11 items-center rounded-xl border border-line bg-white px-3 text-sm font-extrabold text-ink">{dashboard?.counter.name ?? "Counter Anda"}</p>
              </div>
            )}
            <Field label="Layanan" htmlFor="service-select">
              <Select
                id="service-select"
                aria-label="Pilih layanan antrian"
                value={serviceFilter}
                onChange={(event) => { setServiceFilter(event.target.value); setDashboard(null); }}
                className="min-w-[180px]"
              >
                <option value="">Semua layanan</option>
                {services.map((service) => <option key={service.id} value={service.id}>{service.code} - {formatSentenceCase(service.name)}</option>)}
              </Select>
            </Field>
            <Button
              variant="outline"
              size="md"
              icon="refresh"
              loading={refreshing}
              onClick={() => void loadDashboard(true)}
              className="rounded-full border-brand/30 text-brand-dark"
            >
              Segarkan
            </Button>
            {dashboard ? (
              <Button
                variant={dashboard.paused ? "primary" : "outline"}
                size="md"
                loading={actionLoading === "pause"}
                onClick={() => void togglePause()}
                className={cx(
                  "rounded-full",
                  dashboard.paused
                    ? "bg-amber-600 text-white hover:bg-amber-700"
                    : "border-amber-300 text-amber-800 hover:bg-amber-50",
                )}
              >
                {dashboard.paused ? "Lanjutkan" : "Jeda"}
              </Button>
            ) : null}
          </div>
        </div>
        {actionMessage ? <Alert tone="success" className="mb-4" title="Berhasil">{actionMessage}</Alert> : null}{actionError ? <Alert tone="danger" className="mb-4">{actionError}</Alert> : null}
        {session.role === "admin" && !counterId ? <Card className="p-6"><EmptyState icon="desktop" title="Pilih counter terlebih dahulu" description="Administrator dapat memilih counter aktif untuk membuka meja layanan." /></Card> : loading ? <Card><LoadingState label="Memuat data counter..." /></Card> : error ? <Card className="p-6"><ErrorState error={error} onRetry={() => void loadDashboard()} /></Card> : dashboard ? (
          <div className="grid items-stretch gap-5 xl:grid-cols-[minmax(0,1fr)_375px]">
            <Card className="min-h-[550px] overflow-hidden">
              <div className="flex items-center justify-between gap-3 border-b border-line bg-white px-5 py-4 sm:px-6">
                <h2 className="text-base font-medium text-ink sm:text-lg">Tiket aktif</h2>
                <div className="flex items-center gap-2">
                  {active ? (
                    activeStatus === "called" ? (
                      <span className="inline-flex items-center gap-1.5 rounded-full border border-amber-300 bg-amber-50 px-3 py-1 text-xs font-medium text-amber-800">
                        <Icon name="bell" /> Dipanggil
                      </span>
                    ) : activeStatus === "serving" ? (
                      <span className="inline-flex items-center gap-1.5 rounded-full border border-brand bg-white px-3 py-1 text-xs font-medium text-brand">
                        <Icon name="play" /> Sedang dilayani
                      </span>
                    ) : (
                      <TicketBadge status={active.status} />
                    )
                  ) : (
                    <span className="inline-flex items-center gap-1.5 rounded-full border border-line bg-transparent px-3 py-1 text-xs font-medium text-muted">
                      <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="9" /><path d="M12 7v5l3 3" /></svg>
                      Standby
                    </span>
                  )}
                </div>
              </div>
              {active ? (
                <>
                  <div className="bg-transparent px-6 py-8 text-center sm:py-10">
                    <p className="text-xs font-medium normal-case tracking-normal text-muted">Nomor antrian</p>
                    <p className="mt-1 text-7xl font-black tracking-tight text-brand sm:text-8xl">{active.ticket_code}</p>
                    <span className="mt-3 inline-flex items-center gap-1.5 rounded-full border border-amber-200 bg-amber-50 px-3 py-1 text-xs font-medium text-amber-900">
                      <Icon name="ticket" />
                      {formatSentenceCase(active.service.name)}
                    </span>
                  </div>
                  <div className="mx-5 grid divide-y divide-line border-y border-line bg-white sm:mx-6 sm:grid-cols-3 sm:divide-x sm:divide-y-0">
                    {[
                      { label: "Nama pelanggan", value: active.customer_name || "Umum" },
                      { label: "Waktu ambil antrian", value: formatTime(active.queued_at) },
                      { label: activeStatus === "serving" ? "Durasi layanan" : "Total panggilan", value: activeStatus === "serving" ? formatRunningTimer(active.started_at ?? active.queued_at, now) : `${active.call_count} kali` },
                    ].map((item) => (
                      <div key={item.label} className="px-4 py-4 text-center">
                        <p className="text-[11px] font-medium text-muted">{item.label}</p>
                        <p className="mt-1 truncate text-sm font-normal text-ink tabular-nums" title={item.value}>{item.value}</p>
                      </div>
                    ))}
                  </div>
                  <div className="p-5 sm:p-6">
                    {activeStatus === "called" ? (
                      <>
                        <div className="grid gap-2.5 sm:grid-cols-2">
                          <Button variant="outline" size="lg" icon="bell" loading={actionLoading === "recall"} disabled={actionLoading !== null} onClick={() => void runAction("recall", active.id)} className="rounded-full border-brand bg-white text-brand hover:bg-brand-soft">Panggil ulang</Button>
                          <Button variant="primary" size="lg" icon="play" loading={actionLoading === "start"} disabled={actionLoading !== null} onClick={() => void runAction("start", active.id)} className="rounded-full">Mulai layanan</Button>
                        </div>
                        <button
                          type="button"
                          disabled={actionLoading !== null}
                          onClick={() => { setSkipReason(""); setSkipReasonError(null); setSkipOpen(true); }}
                          className="mt-3 inline-flex w-full items-center justify-center gap-1.5 rounded-full py-2 text-sm font-medium text-red-600 transition hover:bg-red-50 disabled:opacity-50"
                        >
                          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M7 7l5 5l-5 5" /><path d="M13 7l5 5l-5 5" /></svg>
                          <span>Lewati nomor ini</span>
                        </button>
                      </>
                    ) : isPriceInquiry ? (
                      <div className="grid gap-2.5 sm:grid-cols-2">
                        <Button variant="outline" size="lg" icon="refresh" loading={crmChecking} disabled={actionLoading !== null} onClick={() => void checkCrmStatus(active.id, true)} className="w-full rounded-full">Cek status CS/XRF</Button>
                        <Button
                          type="button"
                          variant="primary"
                          size="lg"
                          icon="circleCheck"
                          loading={actionLoading === "finish"}
                          disabled={actionLoading !== null}
                          onClick={() => void runAction("finish", active.id, { transaction_outcome: "no_transaction" })}
                          className="w-full rounded-full"
                        >
                          Hanya tanya harga
                        </Button>
                      </div>
                    ) : (
                      <div className="grid gap-2.5">
                        <Button variant="primary" size="lg" icon="refresh" loading={crmChecking} disabled={actionLoading !== null} onClick={() => void checkCrmStatus(active.id, true)} className="w-full rounded-full">Cek status CS/XRF</Button>
                      </div>
                    )}
                    {activeStatus === "serving" ? (
                      <>
                        <button
                          type="button"
                          disabled={actionLoading !== null}
                          onClick={() => {
                            setCancelReason("");
                            setCancelReasonError(null);
                            setCancelInquiryOpen(true);
                          }}
                          className="mt-3 inline-flex w-full items-center justify-center gap-1.5 rounded-full border border-red-200 bg-red-50/70 py-2.5 text-sm font-semibold text-red-700 transition hover:bg-red-100 disabled:opacity-50"
                        >
                          <Icon name="xmark" />
                          <span>Customer tidak jadi / Batalkan</span>
                        </button>
                        <Alert tone="info" className="mt-3" title="Menunggu proses CS / XRF selesai">
                          {crmStatus?.message || "Antrian akan selesai otomatis setelah CS menekan 'Tutup & pelanggan berikutnya' di monitor-cs."}
                        </Alert>
                      </>
                    ) : null}
                  </div>
                </>
              ) : (
                <div className="flex min-h-[490px] flex-col items-center justify-center px-6 py-12 text-center">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src="/loket-ticket.webp"
                    alt=""
                    aria-hidden="true"
                    className="mb-8 h-24 w-auto object-contain drop-shadow-[0_10px_20px_rgba(150,110,14,0.22)]"
                  />
                  <h3 className="text-lg font-semibold text-ink sm:text-xl">
                    {dashboard.waiting.length ? "Siap memanggil antrian" : "Belum ada antrian"}
                  </h3>
                  <p className="mt-1 text-sm text-muted">
                    {dashboard.waiting.length
                      ? `Panggil nomor berikutnya ke ${dashboard.counter.name}.`
                      : "Panggilan dapat dilakukan setelah ada tiket aktif."}
                  </p>
                  <Button
                    variant="primary"
                    size="lg"
                    icon="megaphone"
                    loading={actionLoading === "call-next"}
                    disabled={dashboard.waiting.length === 0 || actionLoading !== null}
                    onClick={() => void runAction("call-next")}
                    className="mt-6 min-w-64 rounded-full"
                  >
                    Panggil berikutnya
                  </Button>
                </div>
              )}
            </Card>
            <Card className="overflow-hidden">
              <div className="flex items-center justify-between border-b border-line bg-white px-5 py-4">
                <h2 className="font-medium text-ink">Daftar tunggu</h2>
                <span className="rounded-full bg-brand-soft px-3 py-1.5 text-xs font-semibold text-brand">{dashboard.waiting.length} tiket</span>
              </div>
              {dashboard.waiting.length ? (
                <ol className="max-h-[620px] divide-y divide-line overflow-y-auto">
                  {dashboard.waiting.map((ticket, index) => (
                    <li key={ticket.id} className={`flex items-center gap-3 px-4 py-4 sm:px-5 ${index === 0 ? "bg-brand-soft/70" : "bg-white"}`}>
                      <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-white text-xs font-bold text-muted shadow-sm">{index + 1}</span>
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-2">
                          <p className="font-black text-ink">{ticket.ticket_code}</p>
                          {index === 0 ? <span className="rounded-full bg-brand px-2.5 py-0.5 text-[10px] font-medium text-white">Berikutnya</span> : null}
                          {ticket.call_count > 0 ? <Icon name="rotateLeft" className="text-amber-500" title="Telah dipanggil sebelumnya" /> : null}
                        </div>
                        <p className="truncate text-xs font-normal text-muted">{ticket.customer_name || "Pelanggan umum"} · {formatSentenceCase(ticket.service.name)}</p>
                      </div>
                      <div className="shrink-0 text-right">
                        <p className="text-xs font-semibold text-ink">{formatTime(ticket.queued_at)}</p>
                        <p className="mt-0.5 text-[10px] text-muted">{elapsedMinutes(ticket.queued_at)} menit lalu</p>
                      </div>
                    </li>
                  ))}
                </ol>
              ) : (
                <EmptyState icon="users" title="Semua pelanggan sudah terlayani" description="Saat ini tidak ada antrian yang menunggu." />
              )}
            </Card>
          </div>
        ) : null}

        <p className="mt-6 text-center text-[11px] font-semibold text-muted">Daftar antrean diperbarui secara otomatis.</p>
      </div>
      <Modal
        open={skipOpen}
        onClose={() => { if (!actionLoading) setSkipOpen(false); }}
        title={`Lewati nomor ${active?.ticket_code ?? ""}?`}
        description="Masukkan keterangan alasan melewati nomor. Tiket yang dilewati tidak akan dipanggil ulang secara otomatis."
        size="sm"
        hideCloseButton
        hideHeaderDivider
      >
        <div className="space-y-4">
          <div className="flex items-center gap-2 text-red-600">
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M12 9v4" /><path d="M10.363 3.591l-8.106 13.534a1.914 1.914 0 0 0 1.636 2.871h16.214a1.914 1.914 0 0 0 1.636 -2.87l-8.106 -13.536a1.914 1.914 0 0 0 -3.274 0z" /><path d="M12 16h.01" /></svg>
            <span className="text-xs font-medium">Tindakan ini akan melewati nomor aktif</span>
          </div>
          <Field label="Keterangan" htmlFor="skip-reason" required>
            <Textarea
              id="skip-reason"
              value={skipReason}
              onChange={(event) => {
                setSkipReason(event.target.value);
                if (skipReasonError) setSkipReasonError(null);
              }}
              maxLength={500}
              placeholder="Contoh: Customer tidak ada di tempat setelah dipanggil"
            />
          </Field>
          {skipReasonError ? <Alert tone="danger">{skipReasonError}</Alert> : null}
          <div className="grid grid-cols-2 gap-2.5">
            <Button
              type="button"
              variant="outline"
              loading={actionLoading === "skip"}
              disabled={actionLoading !== null}
              className="w-full rounded-full border-red-500 text-red-600 hover:bg-red-50"
              onClick={() => {
                const reason = skipReason.trim();
                if (!reason) {
                  setSkipReasonError("Keterangan wajib diisi sebelum melewati tiket.");
                  return;
                }
                if (active) void runAction("skip", active.id, { reason });
              }}
            >
              Lewati nomor
            </Button>
            <Button type="button" variant="primary" className="w-full rounded-full" onClick={() => setSkipOpen(false)} disabled={actionLoading !== null}>
              Batalkan
            </Button>
          </div>
        </div>
      </Modal>
      <Modal
        open={finishOpen}
        onClose={() => { if (!actionLoading) setFinishOpen(false); }}
        title={`Selesaikan layanan ${active?.ticket_code ?? ""}?`}
        description={`Pelayanan untuk nomor ${active?.ticket_code ?? ""} akan dicatat selesai dan pelanggan masih dapat melihat ringkasan status selama beberapa menit.`}
        size="sm"
        hideCloseButton
        hideHeaderDivider
      >
        <div className="grid grid-cols-2 gap-2.5">
          <Button
            type="button"
            variant="outline"
            disabled={actionLoading !== null}
            onClick={() => setFinishOpen(false)}
            className="w-full rounded-full"
          >
            Batalkan
          </Button>
          <Button
            type="button"
            variant="primary"
            icon="circleCheck"
            loading={actionLoading === "finish"}
            disabled={actionLoading !== null}
            onClick={() => active && void runAction("finish", active.id)}
            className="w-full rounded-full"
          >
            Selesaikan layanan
          </Button>
        </div>
      </Modal>
      <Modal
        open={cancelInquiryOpen}
        onClose={() => {
          if (!actionLoading) {
            setCancelInquiryOpen(false);
            setCancelReasonError(null);
          }
        }}
        title={`Customer tidak jadi (${active?.ticket_code ?? ""})?`}
        description="Catat alasan atau keterangan kenapa customer tidak jadi bertransaksi. Antrian akan dibatalkan, dihapus dari Monitor CS, dan tetap tercatat di Admin & Superadmin."
        size="sm"
      >
        <div className="space-y-4">
          <Field label="Alasan / keterangan tidak jadi" htmlFor="loket-cancel-reason" required>
            <Textarea
              id="loket-cancel-reason"
              rows={3}
              value={cancelReason}
              onChange={(event) => {
                setCancelReason(event.target.value);
                if (cancelReasonError) setCancelReasonError(null);
              }}
              maxLength={500}
              placeholder="Contoh: Harga belum cocok, hanya tanya harga, atau customer batal transaksi"
            />
          </Field>
          {cancelReasonError ? <Alert tone="danger">{cancelReasonError}</Alert> : null}
          <div className="grid grid-cols-2 gap-2.5">
            <Button
              type="button"
              variant="outline"
              disabled={actionLoading !== null}
              className="w-full rounded-full"
              onClick={() => setCancelInquiryOpen(false)}
            >
              Kembali
            </Button>
            <Button
              type="button"
              variant="danger"
              icon="xmark"
              loading={actionLoading === "cancel-service"}
              disabled={actionLoading !== null}
              className="w-full rounded-full"
              onClick={() => {
                const reason = cancelReason.trim();
                if (!reason) {
                  setCancelReasonError("Alasan atau keterangan tidak jadi wajib diisi.");
                  return;
                }
                if (active) void runAction("cancel-service", active.id, { reason });
              }}
            >
              Ya, Batalkan
            </Button>
          </div>
        </div>
      </Modal>
    </main>
  );
}
