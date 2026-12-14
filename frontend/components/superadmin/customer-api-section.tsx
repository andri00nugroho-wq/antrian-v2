"use client";

import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState, type ChangeEvent, type FormEvent } from "react";
import { Icon } from "@/components/icon";
import {
  Alert,
  Badge,
  Button,
  ButtonLink,
  Card,
  ConfirmDialog,
  EmptyState,
  ErrorState,
  Field,
  Input,
  LoadingState,
  Modal,
  PageHeader,
  Select,
  StatCard,
  Textarea,
  TicketBadge,
  cx,
} from "@/components/ui";
import {
  ActiveBadge,
  ActivityTimelineItem,
  BUYBACK_REGIONS,
  Detail,
  GOLD_REGIONS,
  LIST_PAGE_SIZE,
  ListPagination,
  NoticeAlert,
  RefreshButton,
  RegionLabel,
  RoleBadge,
  STANDARD_SERVICE_OPTIONS,
  SUPERADMIN_ROUTES,
  TABLE_CELL,
  TABLE_HEAD,
  TICKET_STATUS_OPTIONS,
  WA_TEMPLATE_FIELDS,
  useRemoteData,
  useSuperadminSession,
  type Notice,
  type SuperadminSection,
} from "@/components/superadmin/superadmin-shell";
import { api, mediaUrl } from "@/lib/api";
import { errorMessage, formatBranchDisplayName, formatDate, formatDateTime, formatTime } from "@/lib/format";
import type {
  ActivityLog,
  Branch,
  BranchAdminInput,
  BranchInput,
  BranchListResponse,
  BranchTrafficDetail,
  BranchTrafficSummary,
  CustomerApiConfig,
  CustomerListResponse,
  DialIdWebhookEvent,
  GlobalTicket,
  GoldPriceData,
  Id,
  ManagedUserInput,
  ReiBranchListResponse,
  Service,
  StaffDirectoryListResponse,
  StandardServiceCode,
  SuperadminDashboard,
  SuperadminQueueAutomation,
  SuperadminTvVideo,
  SuperadminWaOverview,
  SuperadminWaTemplates,
  TicketStatus,
  User,
} from "@/lib/types";


export function CustomerApiSection() {
  const [config, setConfig] = useState<CustomerApiConfig | null>(null);
  const [customers, setCustomers] = useState<CustomerListResponse | null>(null);
  const [branches, setBranches] = useState<Branch[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [loadingCustomers, setLoadingCustomers] = useState(false);
  const [notice, setNotice] = useState<Notice | null>(null);
  const [error, setError] = useState<unknown>(null);

  const [enabled, setEnabled] = useState(false);
  const [label, setLabel] = useState("Integrasi Eksternal");
  const [notes, setNotes] = useState("");
  const [rateLimitRpm, setRateLimitRpm] = useState("60");
  const [dailyQuota, setDailyQuota] = useState("5000");
  const [maxLimitRows, setMaxLimitRows] = useState("100");
  const [maxResponseKb, setMaxResponseKb] = useState("512");
  const [allowedIps, setAllowedIps] = useState("");
  const [manualKey, setManualKey] = useState("");
  const [revealedKey, setRevealedKey] = useState<string | null>(null);
  const [copiedText, setCopiedText] = useState<string | null>(null);

  const [dataTab, setDataTab] = useState<"customers" | "staff">("customers");
  const [branchId, setBranchId] = useState("");
  const [search, setSearch] = useState("");
  const [outcome, setOutcome] = useState("");
  const [offset, setOffset] = useState(0);
  const [selectedCustomerKeys, setSelectedCustomerKeys] = useState<string[]>([]);
  const [deleteCustomerConfirm, setDeleteCustomerConfirm] = useState<
    | { mode: "single"; item: CustomerListResponse["items"][number] }
    | { mode: "selected"; keys: string[] }
    | { mode: "all" }
    | null
  >(null);
  const [deletingCustomers, setDeletingCustomers] = useState(false);

  const [staffList, setStaffList] = useState<StaffDirectoryListResponse | null>(null);
  const [loadingStaff, setLoadingStaff] = useState(false);
  const [staffBranchFilter, setStaffBranchFilter] = useState("");
  const [staffSearch, setStaffSearch] = useState("");
  const [staffOffset, setStaffOffset] = useState(0);
  const [syncBranchId, setSyncBranchId] = useState("");
  const [syncingStaff, setSyncingStaff] = useState(false);
  const [syncingDirectory, setSyncingDirectory] = useState(false);

  const loadAll = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [cfg, branchList, cust] = await Promise.all([
        api.superadminCustomerApiConfig(),
        api.superadminBranches(),
        api.superadminCustomers({ limit: LIST_PAGE_SIZE, offset: 0 }),
      ]);
      setConfig(cfg);
      setEnabled(cfg.enabled);
      setLabel(cfg.api_key_label);
      setNotes(cfg.notes);
      setRateLimitRpm(String(cfg.rate_limit_per_minute ?? 60));
      setDailyQuota(String(cfg.daily_quota ?? 5000));
      setMaxLimitRows(String(cfg.max_limit_per_request ?? 100));
      setMaxResponseKb(String(cfg.max_response_kb ?? 512));
      setAllowedIps(cfg.allowed_ips ?? "");
      setBranches(branchList.items);
      if (branchList.items.length && !syncBranchId) setSyncBranchId(String(branchList.items[0].id));
      setCustomers(cust);
    } catch (loadError) {
      setError(loadError);
    } finally {
      setLoading(false);
    }
  }, [syncBranchId]);

  useEffect(() => {
    void loadAll();
  }, [loadAll]);

  const loadCustomers = useCallback(async (nextOffset = offset) => {
    setLoadingCustomers(true);
    try {
      const cust = await api.superadminCustomers({
        branch_id: branchId || undefined,
        search: search.trim() || undefined,
        transaction_outcome: outcome || undefined,
        limit: LIST_PAGE_SIZE,
        offset: nextOffset,
      });
      setCustomers(cust);
    } catch (loadError) {
      setNotice({ tone: "danger", message: errorMessage(loadError) });
    } finally {
      setLoadingCustomers(false);
    }
  }, [branchId, outcome, offset, search]);

  useEffect(() => {
    setSelectedCustomerKeys([]);
  }, [customers]);

  const customerRowKey = (item: CustomerListResponse["items"][number]) =>
    `${item.branch_id}::${item.phone ?? ""}::${item.customer_name ?? ""}`;

  const customerItems = customers?.items ?? [];
  const selectedCustomerSet = new Set(selectedCustomerKeys);
  const allCustomersSelected =
    customerItems.length > 0 && customerItems.every((item) => selectedCustomerSet.has(customerRowKey(item)));

  const toggleSelectAllCustomers = () => {
    if (allCustomersSelected) {
      setSelectedCustomerKeys([]);
    } else {
      setSelectedCustomerKeys(customerItems.map(customerRowKey));
    }
  };

  const toggleSelectCustomer = (key: string) => {
    setSelectedCustomerKeys((prev) => (prev.includes(key) ? prev.filter((k) => k !== key) : [...prev, key]));
  };

  const executeDeleteCustomers = async () => {
    if (!deleteCustomerConfirm) return;
    setDeletingCustomers(true);
    setNotice(null);
    try {
      let res: { deleted_count: number };
      if (deleteCustomerConfirm.mode === "single") {
        const item = deleteCustomerConfirm.item;
        res = await api.superadminBulkDeleteCustomers({
          customers: [{ branch_id: item.branch_id, phone: item.phone, customer_name: item.customer_name }],
        });
      } else if (deleteCustomerConfirm.mode === "selected") {
        const chosen = customerItems.filter((item) => deleteCustomerConfirm.keys.includes(customerRowKey(item)));
        res = await api.superadminBulkDeleteCustomers({
          customers: chosen.map((item) => ({
            branch_id: item.branch_id,
            phone: item.phone,
            customer_name: item.customer_name,
          })),
        });
      } else {
        res = await api.superadminBulkDeleteCustomers({
          delete_all: true,
          branch_id: branchId || undefined,
          search: search.trim() || undefined,
          transaction_outcome: outcome || undefined,
        });
      }
      setDeleteCustomerConfirm(null);
      setSelectedCustomerKeys([]);
      setNotice({ tone: "success", message: `${res.deleted_count} riwayat data customer berhasil dihapus.` });
      await loadCustomers(0);
      setOffset(0);
    } catch (delError) {
      setNotice({ tone: "danger", message: errorMessage(delError) });
      setDeleteCustomerConfirm(null);
    } finally {
      setDeletingCustomers(false);
    }
  };

  const loadStaffDirectory = useCallback(async (nextOffset = staffOffset) => {
    setLoadingStaff(true);
    try {
      const res = await api.superadminStaffDirectory({
        branch: staffBranchFilter.trim() || undefined,
        search: staffSearch.trim() || undefined,
        limit: LIST_PAGE_SIZE,
        offset: nextOffset,
      });
      setStaffList(res);
    } catch (loadError) {
      setNotice({ tone: "danger", message: errorMessage(loadError) });
    } finally {
      setLoadingStaff(false);
    }
  }, [staffBranchFilter, staffOffset, staffSearch]);

  useEffect(() => {
    if (dataTab === "staff" && staffList === null && !loadingStaff) {
      void loadStaffDirectory(0);
    }
  }, [dataTab, loadStaffDirectory, loadingStaff, staffList]);

  const syncBranchStaffNow = async () => {
    if (!syncBranchId) return;
    setSyncingStaff(true);
    setNotice(null);
    try {
      const res = await api.superadminSyncBranchStaff(syncBranchId);
      const matchedText = res.matched_branch_labels.length ? ` (${res.matched_branch_labels.join(", ")})` : "";
      setNotice({
        tone: "success",
        message: `Sinkronisasi ${res.branch_name}${matchedText}: ${res.created_count} staf baru ditambahkan berstatus Nonaktif (${res.skipped_count} sudah ada). Password default: ${res.default_password}`,
      });
    } catch (syncError) {
      setNotice({ tone: "danger", message: errorMessage(syncError) });
    } finally {
      setSyncingStaff(false);
    }
  };

  const syncDirectoryNow = async () => {
    setSyncingDirectory(true);
    setNotice(null);
    try {
      const res = await api.superadminSyncStaffDirectory();
      setNotice({
        tone: "success",
        message: `Sinkronisasi Data Staff ke PostgreSQL selesai: ${res.total} total (${res.created} baru, ${res.updated} diperbarui, ${res.deleted} dihapus).`,
      });
      await loadStaffDirectory(staffOffset);
    } catch (syncError) {
      setNotice({ tone: "danger", message: errorMessage(syncError) });
    } finally {
      setSyncingDirectory(false);
    }
  };

  const copyText = async (value: string, tag: string) => {
    try {
      await navigator.clipboard.writeText(value);
      setCopiedText(tag);
      window.setTimeout(() => setCopiedText((prev) => (prev === tag ? null : prev)), 2000);
    } catch {
      setNotice({ tone: "danger", message: "Gagal menyalin ke clipboard." });
    }
  };

  const saveConfig = async (opts: { generateNewKey?: boolean; clearKey?: boolean } = {}) => {
    setSaving(true);
    setNotice(null);
    try {
      const updated = await api.superadminUpdateCustomerApiConfig({
        enabled: opts.clearKey ? false : enabled,
        api_key_label: label.trim() || "Integrasi Eksternal",
        notes: notes.trim(),
        rate_limit_per_minute: Math.max(1, Math.min(10000, Number(rateLimitRpm) || 60)),
        daily_quota: Math.max(0, Math.min(1000000, Number(dailyQuota) || 0)),
        max_limit_per_request: Math.max(1, Math.min(500, Number(maxLimitRows) || 100)),
        max_response_kb: Math.max(32, Math.min(10240, Number(maxResponseKb) || 512)),
        allowed_ips: allowedIps.trim(),
        api_key: !opts.generateNewKey && !opts.clearKey && manualKey.trim() ? manualKey.trim() : undefined,
        generate_new_key: Boolean(opts.generateNewKey),
        clear_key: Boolean(opts.clearKey),
      });
      setConfig(updated);
      setEnabled(updated.enabled);
      setLabel(updated.api_key_label);
      setNotes(updated.notes);
      setRateLimitRpm(String(updated.rate_limit_per_minute));
      setDailyQuota(String(updated.daily_quota));
      setMaxLimitRows(String(updated.max_limit_per_request));
      setMaxResponseKb(String(updated.max_response_kb));
      setAllowedIps(updated.allowed_ips);
      setManualKey("");
      setRevealedKey(updated.plain_api_key ?? null);
      setNotice({
        tone: "success",
        message: opts.generateNewKey
          ? "API Key baru berhasil dibuat dan disimpan. Segera salin key di bawah."
          : opts.clearKey
            ? "API Key dihapus dan akses eksternal dinonaktifkan."
            : "Pengaturan API Data Customer berhasil disimpan.",
      });
    } catch (saveError) {
      setNotice({ tone: "danger", message: errorMessage(saveError) });
    } finally {
      setSaving(false);
    }
  };

  const exportCsv = () => {
    const items = customers?.items ?? [];
    if (!items.length) return;
    const headers = ["Cabang", "Kode Cabang", "Nama Customer", "No WA/HP", "Total Kunjungan", "Selesai", "Bertransaksi", "Tidak Transaksi", "Kunjungan Terakhir", "Tiket Terakhir", "Layanan Terakhir", "Hasil XRF", "Rating"];
    const escape = (v: unknown) => `"${String(v ?? "").replace(/"/g, '""')}"`;
    const rows = items.map((c) => [
      c.branch_name,
      c.branch_code,
      c.customer_name ?? "",
      c.phone ?? "",
      c.total_visits,
      c.completed_visits,
      c.transacted_count,
      c.no_transaction_count,
      c.last_visit_at,
      c.last_ticket_code ?? "",
      c.last_service_name ?? "",
      c.last_xrf_result ?? "",
      c.last_rating ?? "",
    ].map(escape).join(","));
    const csv = [headers.map(escape).join(","), ...rows].join("\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `data-customer-rei-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  if (loading) return <LoadingState label="Memuat pengaturan API & data customer..." />;
  if (error) return <ErrorState error={error} onRetry={() => void loadAll()} />;

  const origin = typeof window !== "undefined" ? window.location.origin : "";
  const fullEndpoint = `${origin}${config?.endpoint_path ?? "/api/external/customers"}`;
  const fullStaffEndpoint = `${origin}${config?.staff_endpoint_path ?? "/api/external/staff"}`;

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Khusus Superadmin"
        title="API"
        description="Simpan dan kelola API Key khusus Superadmin untuk akses integrasi data lintas cabang."
        actions={
          <div className="flex flex-wrap gap-2">
            <Badge tone="gold"><Icon name="lock" />Akses Superadmin</Badge>
            <Badge tone={config?.enabled ? "success" : "neutral"}>{config?.enabled ? "API Aktif" : "API Nonaktif"}</Badge>
          </div>
        }
      />

      {notice ? <Alert tone={notice.tone}>{notice.message}</Alert> : null}

      <div className="grid gap-6 lg:grid-cols-12">
        <Card className="p-6 lg:col-span-7">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <h2 className="text-base font-black text-ink">Simpan &amp; Kelola API Key</h2>
              <p className="mt-1 text-xs text-muted">Key dienkripsi di database dan hanya dapat dilihat atau diubah oleh akun Superadmin.</p>
            </div>
            {config?.has_api_key ? <Badge tone="info">{config.api_key_masked}</Badge> : <Badge tone="neutral">Belum ada key</Badge>}
          </div>

          <form
            className="mt-5 space-y-4"
            onSubmit={(e) => {
              e.preventDefault();
              void saveConfig();
            }}
          >
            <label className="flex items-start gap-3 rounded-xl border border-line bg-slate-50/70 p-4">
              <input
                type="checkbox"
                checked={enabled}
                onChange={(e) => setEnabled(e.target.checked)}
                className="mt-0.5 h-4 w-4 rounded border-line text-brand focus:ring-brand"
              />
              <span>
                <span className="text-sm font-extrabold text-ink">Aktifkan API Eksternal</span>
                <span className="mt-0.5 block text-xs text-muted">Jika nonaktif, seluruh request ke endpoint eksternal otomatis ditolak meskipun membawa key lama.</span>
              </span>
            </label>

            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Label integrasi" htmlFor="sa-api-label">
                <Input id="sa-api-label" value={label} onChange={(e) => setLabel(e.target.value)} maxLength={120} placeholder="Contoh: CRM / ERP Pusat" />
              </Field>
              <Field label="API Key baru (opsional)" htmlFor="sa-api-key" hint="Minimal 16 karakter jika isi manual, atau klik Generate Key Baru.">
                <Input id="sa-api-key" type="password" value={manualKey} onChange={(e) => setManualKey(e.target.value)} maxLength={200} placeholder="Kosongkan jika tetap pakai key saat ini" />
              </Field>
            </div>

            <Field label="Catatan sistem / penggunaan" htmlFor="sa-api-notes">
              <Input id="sa-api-notes" value={notes} onChange={(e) => setNotes(e.target.value)} maxLength={500} placeholder="Misal: Dipakai untuk sinkronisasi CRM harian" />
            </Field>

            <div className="rounded-2xl border border-line bg-slate-50/70 p-4 space-y-4">
              <div>
                <p className="text-xs font-black uppercase tracking-wider text-ink">Pembatasan API &amp; Bandwidth</p>
                <p className="mt-0.5 text-xs text-muted">Batasi kecepatan request, kuota harian, ukuran payload/bandwidth, dan IP yang diizinkan agar server tetap ringan.</p>
              </div>
              <div className="grid gap-4 sm:grid-cols-2">
                <Field label="Rate limit (req/menit)" htmlFor="sa-api-rpm">
                  <Input id="sa-api-rpm" type="number" min={1} max={10000} value={rateLimitRpm} onChange={(e) => setRateLimitRpm(e.target.value)} />
                </Field>
                <Field label="Kuota harian (req/hari)" htmlFor="sa-api-quota" hint="Isi 0 jika tanpa batas harian.">
                  <Input id="sa-api-quota" type="number" min={0} max={1000000} value={dailyQuota} onChange={(e) => setDailyQuota(e.target.value)} />
                </Field>
                <Field label="Maks baris per request" htmlFor="sa-api-max-rows" hint="Maksimal 500 baris.">
                  <Input id="sa-api-max-rows" type="number" min={1} max={500} value={maxLimitRows} onChange={(e) => setMaxLimitRows(e.target.value)} />
                </Field>
                <Field label="Batas bandwidth / response (KB)" htmlFor="sa-api-max-kb" hint="32 KB – 10240 KB per request.">
                  <Input id="sa-api-max-kb" type="number" min={32} max={10240} value={maxResponseKb} onChange={(e) => setMaxResponseKb(e.target.value)} />
                </Field>
              </div>
              <Field label="Whitelist IP (opsional)" htmlFor="sa-api-ips" hint="Pisahkan dengan koma, contoh: 103.10.20.30, 127.0.0.1. Kosongkan untuk izinkan semua IP dengan key valid.">
                <Input id="sa-api-ips" value={allowedIps} onChange={(e) => setAllowedIps(e.target.value)} maxLength={500} placeholder="Semua IP (kosong)" />
              </Field>
            </div>

            {revealedKey ? (
              <div className="rounded-2xl border border-emerald-200 bg-emerald-50 p-4">
                <p className="text-xs font-extrabold uppercase tracking-wider text-emerald-900">API Key Baru (Simpan sekarang, hanya tampil 1x)</p>
                <div className="mt-2 flex flex-wrap items-center gap-2">
                  <code className="flex-1 break-all rounded-xl bg-white px-3 py-2 font-mono text-xs font-bold text-ink">{revealedKey}</code>
                  <Button type="button" size="sm" variant="outline" onClick={() => void copyText(revealedKey, "key")}>
                    {copiedText === "key" ? "Tersalin" : "Salin Key"}
                  </Button>
                </div>
              </div>
            ) : null}

            <div className="flex flex-wrap gap-2 pt-2">
              <Button type="submit" loading={saving}>Simpan Pengaturan API</Button>
              <Button type="button" variant="gold" loading={saving} onClick={() => void saveConfig({ generateNewKey: true })}>
                Generate Key Baru
              </Button>
              {config?.has_api_key ? (
                <Button type="button" variant="danger" loading={saving} onClick={() => void saveConfig({ clearKey: true })}>
                  Hapus Key
                </Button>
              ) : null}
            </div>
          </form>
        </Card>

        <Card className="p-6 lg:col-span-5">
          <h2 className="text-base font-black text-ink">Endpoint &amp; Dokumentasi Singkat</h2>
          <p className="mt-1 text-xs text-muted">Gunakan endpoint berikut dari aplikasi eksternal dengan header <code className="font-mono font-bold">X-API-Key</code>.</p>

          <div className="mt-4 space-y-3 text-xs">
            <div className="rounded-xl border border-line bg-slate-50 p-3">
              <p className="font-extrabold uppercase tracking-wider text-muted">Endpoint GET Customer</p>
              <div className="mt-1.5 flex items-center gap-2">
                <code className="flex-1 break-all font-mono font-bold text-brand">{fullEndpoint}</code>
                <Button type="button" size="sm" variant="ghost" onClick={() => void copyText(fullEndpoint, "url")}>
                  {copiedText === "url" ? "Tersalin" : "Salin"}
                </Button>
              </div>
            </div>

            <div className="rounded-xl border border-line bg-slate-50 p-3">
              <p className="font-extrabold uppercase tracking-wider text-muted">Endpoint GET Staff</p>
              <div className="mt-1.5 flex items-center gap-2">
                <code className="flex-1 break-all font-mono font-bold text-brand">{fullStaffEndpoint}</code>
                <Button type="button" size="sm" variant="ghost" onClick={() => void copyText(fullStaffEndpoint, "staff-url")}>
                  {copiedText === "staff-url" ? "Tersalin" : "Salin"}
                </Button>
              </div>
            </div>

            <div className="rounded-xl border border-line bg-slate-50 p-3">
              <p className="font-extrabold uppercase tracking-wider text-muted">Parameter Opsional</p>
              <p className="mt-1 font-mono text-[11px] text-ink">?branch_id=&amp;search=&amp;date_from=YYYY-MM-DD&amp;date_to=YYYY-MM-DD&amp;transaction_outcome=transacted|no_transaction&amp;limit=50&amp;offset=0</p>
            </div>

            <div className="rounded-xl border border-line bg-navy p-3 text-slate-100">
              <div className="flex items-center justify-between">
                <span className="text-[10px] font-extrabold uppercase tracking-wider text-gold">Contoh cURL</span>
                <Button
                  type="button"
                  size="sm"
                  variant="ghost"
                  className="text-white hover:bg-white/10"
                  onClick={() => void copyText(`curl -H "X-API-Key: ${revealedKey ?? "<API_KEY_ANDA>"}" "${fullEndpoint}?limit=50"`, "curl")}
                >
                  {copiedText === "curl" ? "Tersalin" : "Salin"}
                </Button>
              </div>
              <pre className="mt-2 overflow-x-auto font-mono text-[11px] leading-relaxed text-slate-200">{`curl -H "X-API-Key: ${revealedKey ?? "<API_KEY_ANDA>"}" \\\n  "${fullEndpoint}?limit=50"`}</pre>
            </div>

            <dl className="divide-y divide-line pt-1">
              <Detail label="Request hari ini" value={`${config?.daily_requests_used ?? 0} / ${(config?.daily_quota ?? 0) > 0 ? config?.daily_quota : "Tanpa batas"}`} />
              <Detail label="Bandwidth hari ini" value={`${((config?.daily_bytes_used ?? 0) / 1024).toFixed(1)} KB`} />
              <Detail label="Batas saat ini" value={`${config?.rate_limit_per_minute ?? 60} req/mnt · ${config?.max_response_kb ?? 512} KB/req`} />
              <Detail label="Terakhir diperbarui" value={config?.updated_at ? formatDateTime(config.updated_at) : "Belum pernah"} />
              <Detail label="Terakhir dipakai API" value={config?.last_used_at ? formatDateTime(config.last_used_at) : "Belum pernah"} />
            </dl>
          </div>
        </Card>
      </div>

      <div className="flex flex-wrap gap-2">
        <Button type="button" variant={dataTab === "customers" ? "primary" : "outline"} size="sm" onClick={() => setDataTab("customers")}>
          Data Customer
        </Button>
        <Button type="button" variant={dataTab === "staff" ? "primary" : "outline"} size="sm" onClick={() => setDataTab("staff")}>
          Data Staff
        </Button>
      </div>

      {dataTab === "customers" ? (
      <Card className="overflow-hidden">
        <div className="flex flex-col gap-4 border-b border-line p-6 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <h2 className="text-base font-black text-ink">Data Customer Lintas Cabang</h2>
            <p className="mt-1 text-xs text-muted">Data teragregasi per pelanggan dari seluruh cabang (hanya dapat diakses Superadmin).</p>
          </div>
          <div className="flex flex-wrap gap-2">
            <Button
              type="button"
              variant="danger"
              size="sm"
              icon="trash"
              disabled={selectedCustomerKeys.length === 0 || deletingCustomers}
              onClick={() => setDeleteCustomerConfirm({ mode: "selected", keys: selectedCustomerKeys })}
            >
              Hapus terpilih ({selectedCustomerKeys.length})
            </Button>
            <Button
              type="button"
              variant="outline"
              size="sm"
              icon="trash"
              disabled={!customers?.total || deletingCustomers}
              className="border-red-200 text-red-700 hover:bg-red-50"
              onClick={() => setDeleteCustomerConfirm({ mode: "all" })}
            >
              Hapus semua ({customers?.total ?? 0})
            </Button>
            <Button type="button" variant="outline" size="sm" onClick={exportCsv} disabled={!customers?.items.length}>
              Export CSV
            </Button>
            <Button type="button" variant="outline" size="sm" icon="refresh" loading={loadingCustomers} onClick={() => void loadCustomers(offset)}>
              Segarkan
            </Button>
          </div>
        </div>

        <div className="grid gap-3 border-b border-line bg-slate-50/70 p-4 sm:grid-cols-4">
          <Select
            aria-label="Filter cabang customer"
            value={branchId}
            onChange={(e) => {
              setBranchId(e.target.value);
              setOffset(0);
            }}
          >
            <option value="">Semua cabang</option>
            {branches.map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}
          </Select>
          <Select
            aria-label="Filter hasil transaksi"
            value={outcome}
            onChange={(e) => {
              setOutcome(e.target.value);
              setOffset(0);
            }}
          >
            <option value="">Semua hasil transaksi</option>
            <option value="transacted">Bertransaksi</option>
            <option value="no_transaction">Tidak bertransaksi</option>
          </Select>
          <Input
            aria-label="Cari nama atau no WA"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Cari nama atau no HP/WA..."
          />
          <Button
            type="button"
            onClick={() => {
              setOffset(0);
              void loadCustomers(0);
            }}
            loading={loadingCustomers}
          >
            Terapkan Filter
          </Button>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full min-w-[900px] border-collapse">
            <thead>
              <tr className="border-b border-line bg-slate-50/70">
                <th className="w-10 px-4 py-3 text-left">
                  <input
                    type="checkbox"
                    aria-label="Pilih semua customer di halaman ini"
                    checked={allCustomersSelected}
                    onChange={toggleSelectAllCustomers}
                    className="h-4 w-4 rounded border-line text-brand focus:ring-brand"
                  />
                </th>
                <th className={TABLE_HEAD}>Customer</th>
                <th className={TABLE_HEAD}>Cabang</th>
                <th className={TABLE_HEAD}>Kunjungan</th>
                <th className={TABLE_HEAD}>Transaksi</th>
                <th className={TABLE_HEAD}>Terakhir</th>
                <th className={TABLE_HEAD}>Hasil XRF</th>
                <th className={`${TABLE_HEAD} text-right`}>Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {customers?.items.length ? customers.items.map((item) => {
                const rowKey = customerRowKey(item);
                const checked = selectedCustomerSet.has(rowKey);
                return (
                <tr key={rowKey} className={cx("hover:bg-slate-50/60", checked && "bg-red-50/40")}>
                  <td className="w-10 px-4 py-3">
                    <input
                      type="checkbox"
                      aria-label={`Pilih customer ${item.customer_name || item.phone || "tanpa nama"}`}
                      checked={checked}
                      onChange={() => toggleSelectCustomer(rowKey)}
                      className="h-4 w-4 rounded border-line text-brand focus:ring-brand"
                    />
                  </td>
                  <td className={TABLE_CELL}>
                    <p className="font-extrabold text-ink">{item.customer_name || "Tanpa nama"}</p>
                    <p className="font-mono text-xs text-muted">{item.phone || "-"}</p>
                  </td>
                  <td className={TABLE_CELL}>
                    <p className="font-bold text-ink">{formatBranchDisplayName(item.branch_name)}</p>
                    <p className="text-xs text-muted">{item.branch_code}</p>
                  </td>
                  <td className={TABLE_CELL}>
                    <p className="font-extrabold text-ink">{item.total_visits}x</p>
                    <p className="text-xs text-muted">{item.completed_visits} selesai</p>
                  </td>
                  <td className={TABLE_CELL}>
                    <div className="flex flex-wrap gap-1.5">
                      <Badge tone="success">{item.transacted_count} transaksi</Badge>
                      {item.no_transaction_count > 0 ? <Badge tone="neutral">{item.no_transaction_count} batal/tidak</Badge> : null}
                    </div>
                  </td>
                  <td className={TABLE_CELL}>
                    <p className="font-bold text-ink">{item.last_ticket_code || "-"} · {item.last_service_name || "-"}</p>
                    <p className="text-xs text-muted">{formatDateTime(item.last_visit_at)}</p>
                  </td>
                  <td className={TABLE_CELL}>
                    <p className="text-xs font-bold text-ink">{item.last_xrf_result ? `XRF: ${item.last_xrf_result}` : "-"}</p>
                  </td>
                  <td className={`${TABLE_CELL} text-right`}>
                    <Button
                      type="button"
                      size="sm"
                      variant="ghost"
                      icon="trash"
                      className="text-red-600 hover:bg-red-50 hover:text-red-700"
                      onClick={() => setDeleteCustomerConfirm({ mode: "single", item })}
                    >
                      Hapus
                    </Button>
                  </td>
                </tr>
                );
              }) : (
                <tr>
                  <td colSpan={8} className="px-4 py-10 text-center text-sm font-semibold text-muted">
                    Belum ada data customer sesuai filter.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
        <ConfirmDialog
          open={Boolean(deleteCustomerConfirm)}
          onClose={() => { if (!deletingCustomers) setDeleteCustomerConfirm(null); }}
          onConfirm={() => void executeDeleteCustomers()}
          loading={deletingCustomers}
          confirmLabel={deleteCustomerConfirm?.mode === "all" ? "Ya, Hapus Semua" : "Ya, Hapus"}
          title={
            deleteCustomerConfirm?.mode === "single"
              ? `Hapus data customer ${deleteCustomerConfirm.item.customer_name || deleteCustomerConfirm.item.phone || "ini"}?`
              : deleteCustomerConfirm?.mode === "selected"
                ? `Hapus ${deleteCustomerConfirm.keys.length} customer terpilih?`
                : `Hapus semua ${customers?.total ?? 0} data customer?`
          }
          description={
            deleteCustomerConfirm?.mode === "single"
              ? `Seluruh riwayat antrian milik ${deleteCustomerConfirm.item.customer_name || "-"} (${deleteCustomerConfirm.item.phone || "-"}) di ${deleteCustomerConfirm.item.branch_name} akan dihapus permanen.`
              : deleteCustomerConfirm?.mode === "selected"
                ? `Seluruh riwayat antrian untuk ${deleteCustomerConfirm.keys.length} customer yang diceklis akan dihapus permanen.`
                : `Seluruh riwayat antrian untuk ${customers?.total ?? 0} customer sesuai filter saat ini akan dihapus permanen.`
          }
        />
        <ListPagination
          offset={offset}
          total={customers?.total ?? 0}
          limit={LIST_PAGE_SIZE}
          loading={loadingCustomers}
          onOffsetChange={(next) => {
            setOffset(next);
            void loadCustomers(next);
          }}
          label="Paginasi data customer"
          noun="customer"
        />
      </Card>
      ) : (
      <Card className="overflow-hidden">
        <div className="flex flex-col gap-4 border-b border-line p-6 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-base font-black text-ink">Data Staff &amp; Sinkronisasi Cabang</h2>
              {staffList?.source === "postgres_fallback" ? (
                <Badge tone="warning">Cadangan PostgreSQL</Badge>
              ) : staffList?.synced_at ? (
                <Badge tone="success">Tersinkron · {formatDateTime(staffList.synced_at)}</Badge>
              ) : null}
            </div>
          </div>
          <div className="flex flex-wrap gap-2">
            <Button type="button" variant="primary" size="sm" icon="refresh" loading={syncingDirectory} onClick={() => void syncDirectoryNow()}>
              Sinkronkan Sekarang
            </Button>
            <Button type="button" variant="outline" size="sm" icon="refresh" loading={loadingStaff} onClick={() => void loadStaffDirectory(staffOffset)}>
              Muat Ulang
            </Button>
          </div>
        </div>

        <div className="flex flex-col gap-3 border-b border-line bg-amber-50/60 p-4 sm:flex-row sm:items-end">
          <div className="flex-1">
            <label htmlFor="sa-sync-branch" className="mb-1 block text-xs font-extrabold text-ink">Sinkronkan staf ke cabang (untuk cabang yang sudah ada)</label>
            <Select id="sa-sync-branch" value={syncBranchId} onChange={(e) => setSyncBranchId(e.target.value)}>
              {branches.map((b) => <option key={b.id} value={b.id}>{b.name} ({b.code})</option>)}
            </Select>
          </div>
          <Button type="button" variant="gold" loading={syncingStaff} disabled={!syncBranchId} onClick={() => void syncBranchStaffNow()}>
            Sinkronkan Staf (Nonaktif)
          </Button>
        </div>

        <div className="grid gap-3 border-b border-line bg-slate-50/70 p-4 sm:grid-cols-3">
          <Input
            aria-label="Filter cabang staff"
            value={staffBranchFilter}
            onChange={(e) => setStaffBranchFilter(e.target.value)}
            placeholder="Filter cabang (mis. Petojo, Cikini)..."
          />
          <Input
            aria-label="Cari nama, NIP, atau email"
            value={staffSearch}
            onChange={(e) => setStaffSearch(e.target.value)}
            placeholder="Cari nama, NIP, posisi, email..."
          />
          <Button
            type="button"
            onClick={() => {
              setStaffOffset(0);
              void loadStaffDirectory(0);
            }}
            loading={loadingStaff}
          >
            Cari Data Staff
          </Button>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full min-w-[820px] border-collapse">
            <thead>
              <tr className="border-b border-line bg-slate-50/70">
                <th className={TABLE_HEAD}>NIP &amp; Nama</th>
                <th className={TABLE_HEAD}>Cabang / Divisi</th>
                <th className={TABLE_HEAD}>Posisi</th>
                <th className={TABLE_HEAD}>Email &amp; No HP</th>
                <th className={TABLE_HEAD}>Perusahaan</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {staffList?.items.length ? staffList.items.map((item) => (
                <tr key={`${item.nip}-${item.email}`} className="hover:bg-slate-50/60">
                  <td className={TABLE_CELL}>
                    <p className="font-extrabold text-ink">{item.name}</p>
                    <p className="font-mono text-xs text-muted">{item.nip}</p>
                  </td>
                  <td className={TABLE_CELL}>
                    <p className="font-bold text-ink">{item.branch_label || "-"}</p>
                    <p className="text-xs text-muted">{item.sub_division || "-"}</p>
                  </td>
                  <td className={TABLE_CELL}>{item.position || "-"}</td>
                  <td className={TABLE_CELL}>
                    <p className="text-xs font-bold text-ink">{item.email}</p>
                    <p className="font-mono text-xs text-muted">{item.phone || "-"}</p>
                  </td>
                  <td className={TABLE_CELL}><Badge tone="info">{item.company || "-"}</Badge></td>
                </tr>
              )) : (
                <tr>
                  <td colSpan={5} className="px-4 py-10 text-center text-sm font-semibold text-muted">
                    {loadingStaff ? "Memuat data staff..." : "Tidak ada data staff sesuai filter."}
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
        <ListPagination
          offset={staffOffset}
          total={staffList?.total ?? 0}
          limit={LIST_PAGE_SIZE}
          loading={loadingStaff}
          onOffsetChange={(next) => {
            setStaffOffset(next);
            void loadStaffDirectory(next);
          }}
          label="Paginasi data staff"
          noun="staf"
        />
      </Card>
      )}
    </div>
  );
}
