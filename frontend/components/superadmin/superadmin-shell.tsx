"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
  type FormEvent,
  type ReactNode,
} from "react";
import { KioskBackground } from "@/components/kiosk-background";
import { LoginScreen } from "@/components/login-screen";
import { BrandMark } from "@/components/public-shell";
import { Icon, type IconName } from "@/components/icon";
import { Alert, Badge, Button, LoadingState, cx } from "@/components/ui";
import { api, clearAccessToken, getAccessToken, setAccessToken, setStoredUser } from "@/lib/api";
import { errorMessage, formatAccountSubtitle, formatDateTime } from "@/lib/format";
import type { ActivityLog, StandardServiceCode, TicketStatus, User } from "@/lib/types";

export type SuperadminSection =
  | "ringkasan"
  | "harga"
  | "cabang"
  | "counter"
  | "layanan"
  | "pengguna"
  | "antrian"
  | "aktivitas"
  | "webhooks"
  | "pelanggan"
  | "crm_customers"
  | "api_customer"
  | "pengaturan";

export type Notice = { tone: "success" | "danger"; message: string };

export const SUPERADMIN_ROUTES: Record<SuperadminSection, string> = {
  ringkasan: "/superadmin",
  harga: "/superadmin/harga",
  cabang: "/superadmin/cabang",
  counter: "/superadmin/counter",
  layanan: "/superadmin/layanan",
  pengguna: "/superadmin/pengguna",
  antrian: "/superadmin/antrian",
  aktivitas: "/superadmin/aktivitas",
  webhooks: "/superadmin/webhooks",
  pelanggan: "/superadmin/pelanggan",
  crm_customers: "/superadmin/crm-customers",
  api_customer: "/superadmin/api",
  pengaturan: "/superadmin/pengaturan",
};

export const SUPERADMIN_NAVIGATION: Array<{ id: SuperadminSection; href: string; label: string; icon: IconName }> = [
  { id: "ringkasan", href: SUPERADMIN_ROUTES.ringkasan, label: "Ringkasan", icon: "chart" },
  { id: "harga", href: SUPERADMIN_ROUTES.harga, label: "Harga Emas", icon: "goldBar" },
  { id: "cabang", href: SUPERADMIN_ROUTES.cabang, label: "Cabang", icon: "building" },
  { id: "counter", href: SUPERADMIN_ROUTES.counter, label: "Counter", icon: "desktop" },
  { id: "layanan", href: SUPERADMIN_ROUTES.layanan, label: "Layanan", icon: "route" },
  { id: "pengguna", href: SUPERADMIN_ROUTES.pengguna, label: "Pengguna", icon: "users" },
  { id: "antrian", href: SUPERADMIN_ROUTES.antrian, label: "Antrian", icon: "ticket" },
  { id: "aktivitas", href: SUPERADMIN_ROUTES.aktivitas, label: "Log Aktivitas", icon: "clockRotate" },
  { id: "webhooks", href: SUPERADMIN_ROUTES.webhooks, label: "Status Kirim WA", icon: "clockRotate" },
  { id: "pelanggan", href: SUPERADMIN_ROUTES.pelanggan, label: "Pelanggan Kiosk", icon: "users" },
  { id: "crm_customers", href: SUPERADMIN_ROUTES.crm_customers, label: "Customer CRM", icon: "users" },
  { id: "api_customer", href: SUPERADMIN_ROUTES.api_customer, label: "Integrasi Data", icon: "lock" },
  { id: "pengaturan", href: SUPERADMIN_ROUTES.pengaturan, label: "Pengaturan", icon: "gear" },
];

export const WA_TEMPLATE_FIELDS = [
  {
    key: "ticket",
    label: "Tiket diterbitkan",
    description: "Berisi nomor antrian, nama customer, no HP, jenis transaksi, dan link live tracking.",
    variables: ["nomor_antrian", "nama", "hp", "layanan", "link"],
  },
  {
    key: "called",
    label: "Nomor dipanggil",
    description: "Menginformasikan nomor antrian dan counter tujuan.",
    variables: ["nomor_antrian", "loket"],
  },
] as const;

export const GOLD_REGIONS = [
  { value: "jawa", label: "Jawa" },
  { value: "bali-sumatera-lombok-bangka", label: "Bali, Sumatera, Lombok, Bangka" },
  { value: "kalimantan-sulawesi-indonesia-timur", label: "Kalimantan, Sulawesi, Indonesia Timur" },
  { value: "batam", label: "Batam" },
];

export const BUYBACK_REGIONS = [
  { value: "jawa", label: "Jawa" },
  { value: "sumatera-bali", label: "Sumatera, Bali" },
  { value: "kalimantan-sulawesi-lombok", label: "Kalimantan, Sulawesi, Lombok" },
  { value: "batam", label: "Batam" },
];

export const LIST_PAGE_SIZE = 50;

export const TICKET_STATUS_OPTIONS: Array<{ value: TicketStatus; label: string }> = [
  { value: "waiting", label: "Menunggu" },
  { value: "called", label: "Dipanggil" },
  { value: "serving", label: "Dilayani" },
  { value: "completed", label: "Selesai" },
  { value: "skipped", label: "Dilewati" },
  { value: "cancelled", label: "Dibatalkan" },
];

export const STANDARD_SERVICE_OPTIONS: Array<{ value: StandardServiceCode; label: string }> = [
  { value: "A", label: "A — JUAL" },
  { value: "B", label: "B — CEK BARANG" },
  { value: "C", label: "C — BELI" },
  { value: "D", label: "D — TANYA HARGA" },
];

export const TABLE_HEAD = "px-4 py-3 text-left text-[10px] font-extrabold uppercase tracking-[0.12em] text-muted";
export const TABLE_CELL = "px-4 py-4 align-middle text-sm text-ink";

export function useRemoteData<T>(load: () => Promise<T>, dependencies: unknown[]) {
  const loadRef = useRef(load);
  loadRef.current = load;
  const requestRef = useRef(0);
  const dataRef = useRef<T | null>(null);
  const [data, setData] = useState<T | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<unknown>(null);

  const reload = useCallback(async (background = false) => {
    const requestId = ++requestRef.current;
    setError(null);
    if (background && dataRef.current !== null) setRefreshing(true);
    else setLoading(true);
    try {
      const result = await loadRef.current();
      if (requestId !== requestRef.current) return;
      dataRef.current = result;
      setData(result);
    } catch (loadError) {
      if (requestId === requestRef.current) setError(loadError);
    } finally {
      if (requestId === requestRef.current) {
        setLoading(false);
        setRefreshing(false);
      }
    }
  }, []);

  useEffect(() => {
    void reload();
    return () => {
      requestRef.current += 1;
    };
  }, [...dependencies, reload]);

  return { data, loading, refreshing, error, reload };
}

export function NoticeAlert({ notice, onDismiss }: { notice: Notice; onDismiss: () => void }) {
  return (
    <Alert tone={notice.tone} title={notice.tone === "success" ? "Berhasil" : "Tindakan gagal"} className="mb-4">
      <div className="flex items-start justify-between gap-4">
        <p>{notice.message}</p>
        <Button type="button" variant="ghost" size="sm" icon="xmark" onClick={onDismiss} aria-label="Tutup pemberitahuan" className="-mr-2 -mt-2 shrink-0" />
      </div>
    </Alert>
  );
}

export function RefreshButton({ loading, onClick }: { loading: boolean; onClick: () => void }) {
  return <Button type="button" variant="outline" icon="refresh" loading={loading} onClick={onClick}>Segarkan</Button>;
}

export function ActiveBadge({ active }: { active: boolean }) {
  return <Badge tone={active ? "success" : "neutral"}>{active ? "Aktif" : "Nonaktif"}</Badge>;
}

export function RoleBadge({ role }: { role: User["role"] | null }) {
  if (role === "superadmin") return <Badge tone="gold"><Icon name="shield" />SUPERADMIN</Badge>;
  if (role === "admin") return <Badge tone="info"><Icon name="userShield" />Admin cabang</Badge>;
  if (!role) return <Badge><Icon name="server" />Sistem / pelanggan</Badge>;
  return <Badge><Icon name="user" />Staff</Badge>;
}

export function RegionLabel(value: string, options: typeof GOLD_REGIONS): string {
  return options.find((option) => option.value === value)?.label ?? value;
}

export function Detail({ label, value }: { label: string; value: string }) {
  return <div className="flex items-start justify-between gap-5 py-3 first:pt-0 last:pb-0"><dt className="shrink-0 text-muted">{label}</dt><dd className="text-right font-extrabold text-ink">{value}</dd></div>;
}

export function ListPagination({ offset, total, limit, loading, onOffsetChange, label, noun }: { offset: number; total: number; limit: number; loading: boolean; onOffsetChange: (offset: number) => void; label: string; noun: string }) {
  if (total === 0) return null;
  const pageCount = Math.max(1, Math.ceil(total / limit));
  const page = Math.floor(offset / limit) + 1;
  const first = offset + 1;
  const last = Math.min(offset + limit, total);

  return (
    <nav aria-label={label} className="flex flex-col gap-3 border-t border-line px-4 py-4 sm:flex-row sm:items-center sm:justify-between">
      <p className="text-xs font-bold text-muted" role="status" aria-live="polite">Menampilkan {first}–{last} dari {total} {noun}</p>
      <div className="flex items-center gap-2">
        <Button type="button" variant="outline" size="sm" icon="arrowLeft" disabled={loading || offset === 0} onClick={() => onOffsetChange(Math.max(0, offset - limit))}>Sebelumnya</Button>
        <span className="min-w-28 text-center text-xs font-extrabold text-muted" aria-label={`Halaman ${page} dari ${pageCount}`}>Halaman {page} / {pageCount}</span>
        <Button type="button" variant="outline" size="sm" disabled={loading || offset + limit >= total} onClick={() => onOffsetChange(offset + limit)}>Berikutnya</Button>
      </div>
    </nav>
  );
}

export function ActivityTimelineItem({ activity }: { activity: ActivityLog }) {
  return (
    <li className="relative pb-5 last:pb-0">
      <span className="absolute -left-[29px] top-0 flex h-5 w-5 items-center justify-center rounded-full border-2 border-white bg-brand text-[8px] text-white"><Icon name="check" /></span>
      <div className="rounded-xl border border-line bg-slate-50/70 p-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <Badge className="font-mono tracking-tight">{activity.action}</Badge>
          <time dateTime={activity.created_at} className="text-[11px] font-bold text-muted">{formatDateTime(activity.created_at)}</time>
        </div>
        <p className="mt-3 text-sm font-bold leading-relaxed text-ink">{activity.summary}</p>
        <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-2 text-[11px] font-semibold text-muted">
          <span className="inline-flex items-center gap-1.5"><Icon name="user" />{activity.actor_name || "-"}</span>
          {activity.actor_email ? <span className="inline-flex items-center gap-1.5"><Icon name="email" />{activity.actor_email}</span> : null}
          <span className="inline-flex items-center gap-1.5"><Icon name="building" />{activity.branch?.name ?? "Kantor Pusat"}</span>
          <RoleBadge role={activity.actor_role} />
        </div>
      </div>
    </li>
  );
}

interface SuperadminSessionValue {
  session: User;
  logout: () => void;
}

const SuperadminSessionContext = createContext<SuperadminSessionValue | null>(null);

export function useSuperadminSession(): SuperadminSessionValue {
  const ctx = useContext(SuperadminSessionContext);
  if (!ctx) {
    throw new Error("useSuperadminSession harus dipanggil di dalam SuperadminLayout");
  }
  return ctx;
}

function isNavActive(pathname: string, href: string): boolean {
  if (href === "/superadmin") return pathname === "/superadmin";
  return pathname === href || pathname.startsWith(`${href}/`);
}

export function SuperadminShellLayout({ children }: { children: ReactNode }) {
  const router = useRouter();
  const pathname = usePathname() || "/superadmin";
  const [session, setSession] = useState<User | null>(null);
  const [checking, setChecking] = useState(true);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [loginError, setLoginError] = useState<string | null>(null);

  useEffect(() => {
    const token = getAccessToken();
    if (!token) {
      setChecking(false);
      return;
    }
    let active = true;
    api.me()
      .then((user) => {
        if (!active) return;
        if (!user.active) throw new Error("Akun tidak aktif");
        if (user.role !== "superadmin") {
          void router.replace("/admin");
          return;
        }
        setSession(user);
        setStoredUser(user);
      })
      .catch(() => {
        if (!active) return;
        clearAccessToken();
      })
      .finally(() => {
        if (active) setChecking(false);
      });
    return () => {
      active = false;
    };
  }, [router]);

  useEffect(() => {
    const onExpired = () => {
      clearAccessToken();
      setSession(null);
    };
    window.addEventListener("antrian:auth-expired", onExpired);
    return () => window.removeEventListener("antrian:auth-expired", onExpired);
  }, []);

  const logout = useCallback(() => {
    clearAccessToken();
    setSession(null);
    setPassword("");
    setLoginError(null);
  }, []);

  const submitLogin = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!email.trim() || !password) {
      setLoginError("Masukkan email dan kata sandi Superadmin.");
      return;
    }
    setSubmitting(true);
    setLoginError(null);
    try {
      const result = await api.login(email.trim(), password);
      if (!result.user.active) throw new Error("Akun Anda tidak aktif. Hubungi administrator.");
      if (result.user.role !== "superadmin") {
        throw new Error("Akses khusus SUPERADMIN. Untuk admin cabang atau petugas, silakan login di halaman utama (/).");
      }
      setAccessToken(result.access_token);
      setStoredUser(result.user);
      setPassword("");
      setSession(result.user);
    } catch (err) {
      setLoginError(errorMessage(err));
    } finally {
      setSubmitting(false);
    }
  };

  if (checking) {
    return (
      <main className="relative flex min-h-dvh items-center justify-center overflow-hidden bg-[#f6f6ff] px-4 text-[#0f052c]">
        <KioskBackground />
        <div className="relative z-[1] rounded-3xl border border-[#eceafe] bg-white/85 px-8 py-6 shadow-[0_18px_45px_-24px_rgba(55,31,118,0.28)] backdrop-blur-xl">
          <LoadingState label="Memeriksa akses SUPERADMIN..." />
        </div>
      </main>
    );
  }

  if (!session) {
    return (
      <LoginScreen
        mode="superadmin"
        authMethod="local"
        email={email}
        password={password}
        error={loginError}
        submitting={submitting}
        onEmailChange={setEmail}
        onPasswordChange={setPassword}
        onSubmit={submitLogin}
      />
    );
  }

  const current = SUPERADMIN_NAVIGATION.find((item) => isNavActive(pathname, item.href)) ?? SUPERADMIN_NAVIGATION[0];

  return (
    <SuperadminSessionContext.Provider value={{ session, logout }}>
      <div className="relative min-h-dvh overflow-x-hidden bg-[#f6f6ff] text-[#0f052c]">
        <KioskBackground />
        <a href="#superadmin-content" className="skip-link">Lewati ke konten</a>
        <aside className="fixed inset-y-0 left-0 z-50 hidden w-72 flex-col border-r border-[#eceafe] bg-white/80 text-[#0f052c] shadow-[0_12px_36px_-18px_rgba(55,31,118,0.18)] backdrop-blur-xl lg:flex">
          <div className="relative border-b border-[#eceafe] px-6 py-6">
            <div className="relative flex items-center gap-3">
              <BrandMark className="h-11 w-11 rounded-2xl shadow-sm" priority />
              <div>
                <p className="text-xl font-black tracking-tight text-[#371f76]">Antrian REI</p>
                <p className="text-[10px] font-extrabold uppercase tracking-[0.2em] text-[#966e0e]">Superadmin</p>
              </div>
            </div>
          </div>
          <div className="px-4 pt-5">
            <div className="rounded-2xl border border-[#ead48e]/70 bg-[#fbf7ec]/90 p-4">
              <p className="text-[10px] font-extrabold uppercase tracking-[0.16em] text-[#966e0e]">Pusat kendali</p>
              <p className="mt-2 text-sm font-extrabold text-[#371f76]">Satu jaringan, data terpisah.</p>
              <p className="mt-1 text-[11px] leading-relaxed text-[#525252]">Kelola cabang dan akses tanpa mencampur antrian pelanggan.</p>
            </div>
          </div>
          <nav aria-label="Navigasi SUPERADMIN" className="flex-1 space-y-1 overflow-y-auto px-4 py-6">
            {SUPERADMIN_NAVIGATION.map((item) => {
              const active = isNavActive(pathname, item.href);
              return (
                <Link
                  key={item.id}
                  href={item.href}
                  aria-current={active ? "page" : undefined}
                  className={cx(
                    "flex w-full items-center gap-3 rounded-xl px-4 py-3 text-left text-sm font-extrabold transition focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-brand/30",
                    active
                      ? "bg-[#371f76] text-white shadow-[0_10px_22px_-12px_rgba(55,31,118,0.75)]"
                      : "text-[#525252] hover:bg-[#f6f6ff] hover:text-[#371f76]",
                  )}
                >
                  <Icon name={item.icon} className={cx("w-5", active ? "text-[#f5bd24]" : "text-[#737373]")} />
                  {item.label}
                  {active ? <Icon name="chevronRight" className="ml-auto text-white/70" /> : null}
                </Link>
              );
            })}
          </nav>
          <div className="border-t border-[#eceafe] p-4">
            <div className="flex items-center gap-3 rounded-2xl border border-[#eceafe] bg-[#f6f6ff]/80 p-3">
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#371f76]/10 text-[#371f76]"><Icon name="userShield" size="lg" /></span>
              <div className="min-w-0 flex-1"><p className="truncate text-sm font-extrabold text-[#0f052c]">{session.name}</p><p className="truncate text-[11px] font-semibold text-[#525252]">{formatAccountSubtitle(session.email)}</p></div>
              <Button type="button" variant="ghost" size="icon" icon="logout" onClick={logout} aria-label="Keluar dari akun" className="shrink-0 text-[#371f76] hover:bg-[#eceafe]/70" />
            </div>
          </div>
        </aside>

        <header className="sticky top-0 z-40 border-b border-[#eceafe] bg-white/80 backdrop-blur-xl lg:hidden">
          <div className="flex items-center justify-between gap-3 px-4 py-3 sm:px-6">
            <div className="flex min-w-0 items-center gap-3">
              <BrandMark className="h-10 w-10 rounded-xl" priority />
              <div className="min-w-0"><p className="truncate text-sm font-black text-[#371f76]">Pusat kendali</p><p className="truncate text-[11px] font-bold text-[#525252]">{current.label}</p></div>
            </div>
            <div className="flex items-center gap-1">
              <Button type="button" variant="ghost" size="icon" icon="logout" onClick={logout} aria-label="Keluar dari akun" className="text-[#371f76]" />
              <Button type="button" variant="outline" size="icon" icon={mobileOpen ? "xmark" : "bars"} onClick={() => setMobileOpen((open) => !open)} aria-label={mobileOpen ? "Tutup navigasi" : "Buka navigasi"} aria-expanded={mobileOpen} aria-controls="superadmin-mobile-nav" />
            </div>
          </div>
          {mobileOpen ? (
            <nav id="superadmin-mobile-nav" aria-label="Navigasi SUPERADMIN seluler" className="grid grid-cols-2 gap-2 border-t border-[#eceafe] bg-white/95 p-4 sm:grid-cols-5">
              {SUPERADMIN_NAVIGATION.map((item) => {
                const active = isNavActive(pathname, item.href);
                return (
                  <Link
                    key={item.id}
                    href={item.href}
                    onClick={() => setMobileOpen(false)}
                    aria-current={active ? "page" : undefined}
                    className={cx(
                      "flex flex-col items-center gap-2 rounded-xl border px-3 py-3 text-xs font-extrabold",
                      active ? "border-brand bg-brand-soft text-brand-dark" : "border-line text-muted hover:bg-slate-50",
                    )}
                  >
                    <Icon name={item.icon} />
                    {item.label}
                  </Link>
                );
              })}
            </nav>
          ) : null}
        </header>

        <div className="relative z-[1] flex min-h-dvh flex-col lg:pl-72">
          <main id="superadmin-content" className="mx-auto w-full max-w-[1600px] flex-1 px-4 py-6 sm:px-6 sm:py-8 lg:px-8">
            {children}
          </main>
          <footer className="border-t border-[#eceafe] bg-white/70 px-4 py-5 text-center text-xs font-bold text-muted backdrop-blur-md sm:px-6 lg:px-8">
            © 2026 Raja Emas Indonesia | Sistem Antrian
          </footer>
        </div>
      </div>
    </SuperadminSessionContext.Provider>
  );
}
