"use client";

import { useRouter } from "next/navigation";
import { useCallback, useEffect, useState, type ChangeEvent, type FormEvent } from "react";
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


export function BranchesSection() {
  const resource = useRemoteData<{ items: Branch[] }>(() => api.superadminBranches(), []);
  const [search, setSearch] = useState("");
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<Branch | null>(null);
  const [notice, setNotice] = useState<Notice | null>(null);
  const filtered = (resource.data?.items ?? []).filter((branch) => `${branch.name} ${branch.code}`.toLowerCase().includes(search.toLowerCase().trim()));

  const openCreate = () => {
    setEditing(null);
    setFormOpen(true);
  };
  const openEdit = (branch: Branch) => {
    setEditing(branch);
    setFormOpen(true);
  };

  return (
    <div>
      <PageHeader eyebrow="Struktur operasional" title="Cabang" description="Pilih cabang dari direktori REI, tetapkan wilayah harga, dan buat akun admin tanpa mencampur data cabang." actions={<><Button variant="outline" icon="refresh" loading={resource.refreshing} onClick={() => void resource.reload(true)}>Segarkan</Button><Button icon="plus" onClick={openCreate}>Tambah cabang</Button></>} />
      {notice ? <NoticeAlert notice={notice} onDismiss={() => setNotice(null)} /> : null}
      {resource.error ? <ErrorState error={resource.error} onRetry={() => void resource.reload()} /> : null}
      <Card className="overflow-hidden">
        <div className="flex flex-col gap-3 border-b border-line p-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="relative w-full sm:max-w-sm"><Input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Cari nama atau kode cabang" aria-label="Cari cabang" className="!pl-11" /><Icon name="search" className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-muted" /></div>
          <p className="text-xs font-bold text-muted">{filtered.length} cabang</p>
        </div>
        {resource.loading ? <LoadingState label="Memuat daftar cabang..." /> : filtered.length ? (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[820px]">
              <thead className="bg-slate-50"><tr><th className={TABLE_HEAD}>Cabang</th><th className={TABLE_HEAD}>Status</th><th className={TABLE_HEAD}>Harga karat</th><th className={TABLE_HEAD}>Harga beli kembali</th><th className={TABLE_HEAD}>Aksi</th></tr></thead>
              <tbody className="divide-y divide-line">
                {filtered.map((branch) => (
                  <tr key={branch.id} className="hover:bg-slate-50/70">
                    <td className={TABLE_CELL}><div className="flex items-center gap-3"><span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-brand-soft text-brand"><Icon name="building" size="lg" /></span><div><p className="font-extrabold">{formatBranchDisplayName(branch.name)}</p><p className="mt-0.5 text-[11px] font-bold text-muted">{branch.code}</p></div></div></td>
                    <td className={TABLE_CELL}><ActiveBadge active={branch.active} /></td>
                    <td className={TABLE_CELL}><p className="text-xs font-bold">{RegionLabel(branch.gold_karat_region, GOLD_REGIONS)}</p></td>
                    <td className={TABLE_CELL}><p className="text-xs font-bold">{RegionLabel(branch.gold_buyback_region, BUYBACK_REGIONS)}</p></td>
                    <td className={TABLE_CELL}><div className="flex flex-wrap gap-2"><Button variant="outline" size="sm" icon="edit" onClick={() => openEdit(branch)}>Ubah</Button><ButtonLink href={`/tv?branch=${encodeURIComponent(branch.code)}`} target="_blank" variant="ghost" size="sm" icon="desktop" aria-label={`Buka TV ${branch.name}`}>TV</ButtonLink><ButtonLink href={`/kiosk?branch=${encodeURIComponent(branch.code)}`} target="_blank" variant="ghost" size="sm" icon="qrcode" aria-label={`Buka Kiosk ${branch.name}`}>Kiosk</ButtonLink><ButtonLink href="/loket" target="_blank" variant="ghost" size="sm" icon="users" aria-label={`Buka Counter ${branch.name}`}>Counter</ButtonLink></div></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : <EmptyState icon="building" title={search ? "Cabang tidak ditemukan" : "Belum ada cabang"} description={search ? "Coba kata kunci lain." : "Tambahkan cabang baru; empat layanan standar akan dibuat otomatis."} action={search ? undefined : <Button icon="plus" onClick={openCreate}>Tambah cabang</Button>} />}
      </Card>
      {formOpen ? <BranchFormModal branch={editing} branches={resource.data?.items ?? []} onClose={() => setFormOpen(false)} onSaved={async (message) => { setFormOpen(false); setNotice({ tone: "success", message }); await resource.reload(true); }} /> : null}
    </div>
  );
}

function BranchFormModal({ branch, branches, onClose, onSaved }: { branch: Branch | null; branches: Branch[]; onClose: () => void; onSaved: (message: string) => Promise<void> }) {
  const [draft, setDraft] = useState<BranchInput>({
    code: branch?.code ?? "",
    name: branch?.name ?? "",
    gold_karat_region: branch?.gold_karat_region ?? "jawa",
    gold_buyback_region: branch?.gold_buyback_region ?? "jawa",
    active: branch?.active ?? true,
  });
  const [source, setSource] = useState<"rei" | "manual">(branch ? "manual" : "rei");
  const directory = useRemoteData<ReiBranchListResponse>(() => api.superadminReiBranches(), []);
  const [selectedCode, setSelectedCode] = useState("");
  const [branchSearch, setBranchSearch] = useState("");
  const [createAdmin, setCreateAdmin] = useState(false);
  const [admin, setAdmin] = useState<BranchAdminInput>({ name: "", email: "", password: "", active: true });
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const remoteItems = directory.data?.items ?? [];
  const filteredRemoteItems = remoteItems.filter((item) => `${item.name} ${item.code}`.toLowerCase().includes(branchSearch.trim().toLowerCase()));
  const selectedRemote = remoteItems.find((item) => item.code === selectedCode) ?? null;
  const remoteLocked = source === "rei" && Boolean(selectedRemote);
  const existingLinked = Boolean(selectedRemote?.linked);

  const selectRemote = (code: string) => {
    setSelectedCode(code);
    const remote = remoteItems.find((item) => item.code === code);
    if (!remote) return;
    const local = remote.local_branch_id ? branches.find((item) => String(item.id) === String(remote.local_branch_id)) ?? null : null;
    setDraft({
      code: local?.code ?? remote.code,
      name: local?.name ?? remote.name,
      gold_karat_region: local?.gold_karat_region ?? "jawa",
      gold_buyback_region: local?.gold_buyback_region ?? "jawa",
      active: local?.active ?? true,
    });
    if (remote.linked) setCreateAdmin(true);
  };

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!branch && source === "rei" && !selectedRemote) {
      setError("Pilih cabang dari direktori REI atau gunakan input manual.");
      return;
    }
    if (!branch && !/^[A-Z0-9][A-Z0-9_-]+$/.test(draft.code.trim().toUpperCase())) {
      setError("Kode cabang minimal 2 karakter, hanya huruf, angka, tanda hubung, atau garis bawah.");
      return;
    }
    if (!branch && selectedRemote?.linked && !createAdmin) {
      setError("Cabang sudah terdaftar. Aktifkan pembuatan akun admin untuk cabang ini.");
      return;
    }
    if (!branch && createAdmin && (!admin.name.trim() || !admin.email.trim() || admin.password.length < 10)) {
      setError("Lengkapi nama, email, dan kata sandi admin minimal 10 karakter.");
      return;
    }
    setSaving(true);
    setError(null);
    try {
      const branchPayload = { ...draft, code: draft.code.trim().toUpperCase(), name: draft.name.trim() };
      if (branch) {
        await api.updateBranch(branch.id, { name: branchPayload.name, gold_karat_region: draft.gold_karat_region, gold_buyback_region: draft.gold_buyback_region, active: draft.active });
        await onSaved(`Cabang ${draft.name.trim()} berhasil diperbarui.`);
      } else if (createAdmin) {
        const result = await api.onboardBranchAdmin({
          branch: branchPayload,
          admin: { ...admin, name: admin.name.trim(), email: admin.email.trim().toLowerCase() },
        });
        await onSaved(
          result.branch_created
            ? `Cabang ${result.branch.name} dan akun admin ${result.user.name} berhasil dibuat.`
            : `Akun admin ${result.user.name} berhasil ditambahkan ke cabang ${result.branch.name}.`,
        );
      } else {
        await api.createBranch(branchPayload);
        await onSaved(`Cabang ${draft.name.trim()} berhasil dibuat bersama empat layanan standar.`);
      }
    } catch (failure) {
      setError(errorMessage(failure));
    } finally {
      setSaving(false);
    }
  };

  const submitLabel = branch ? "Simpan perubahan" : existingLinked ? "Simpan admin cabang" : createAdmin ? "Buat cabang & admin" : "Buat cabang";

  return (
    <Modal open onClose={onClose} title={branch ? "Ubah cabang" : "Tambah cabang & admin"} description="Pilih cabang REI, tetapkan wilayah harga yang berlaku, lalu buat akses admin cabang." size="lg" footer={<><Button variant="outline" onClick={onClose} disabled={saving}>Batal</Button><Button type="submit" form="branch-form" icon="check" loading={saving} disabled={existingLinked && !createAdmin}>{submitLabel}</Button></>}>
      <form id="branch-form" onSubmit={submit} className="space-y-5">
        {error ? <Alert tone="danger">{error}</Alert> : null}
        {!branch ? (
          <div className="space-y-3 rounded-2xl border border-line bg-slate-50/70 p-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div><p className="text-sm font-extrabold text-ink">Sumber cabang</p><p className="mt-0.5 text-xs text-muted">Kode cabang REI dicocokkan dengan data lokal.</p></div>
              <div className="flex gap-2">
                <Button type="button" size="sm" variant={source === "rei" ? "primary" : "outline"} icon="cloud" onClick={() => setSource("rei")}>Direktori REI</Button>
                <Button type="button" size="sm" variant={source === "manual" ? "primary" : "outline"} icon="edit" onClick={() => { setSource("manual"); setSelectedCode(""); }}>Input manual</Button>
              </div>
            </div>
            {source === "rei" ? (
              directory.loading ? (
                <p className="flex items-center gap-2 py-3 text-sm font-bold text-muted" role="status"><Icon name="spinner" spin className="text-brand" />Memuat direktori cabang REI...</p>
              ) : directory.error ? (
                <div className="space-y-3">
                  <Alert tone="danger">{errorMessage(directory.error)}</Alert>
                  <Button type="button" size="sm" variant="outline" onClick={() => void directory.reload(true)}>Coba lagi</Button>
                </div>
              ) : (
                <div className="space-y-3">
                  <Input value={branchSearch} onChange={(e) => setBranchSearch(e.target.value)} placeholder="Cari cabang REI..." aria-label="Cari cabang REI" />
                  <Select value={selectedCode} onChange={(e) => selectRemote(e.target.value)} aria-label="Pilih cabang REI">
                    <option value="">Pilih cabang REI</option>
                    {filteredRemoteItems.map((item) => (
                      <option key={item.code} value={item.code}>{item.name} ({item.code}){item.linked ? " · Sudah terdaftar" : ""}</option>
                    ))}
                  </Select>
                </div>
              )
            ) : null}
          </div>
        ) : null}
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Kode cabang" htmlFor="branch-code" required><Input id="branch-code" value={draft.code} onChange={(e) => setDraft({ ...draft, code: e.target.value.toUpperCase() })} disabled={Boolean(branch) || remoteLocked} maxLength={24} required /></Field>
          <Field label="Nama cabang" htmlFor="branch-name" required><Input id="branch-name" value={draft.name} onChange={(e) => setDraft({ ...draft, name: e.target.value })} disabled={remoteLocked} maxLength={120} required /></Field>
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Wilayah harga karat" htmlFor="branch-karat"><Select id="branch-karat" value={draft.gold_karat_region} onChange={(e) => setDraft({ ...draft, gold_karat_region: e.target.value })} disabled={existingLinked}>{GOLD_REGIONS.map((r) => <option key={r.value} value={r.value}>{r.label}</option>)}</Select></Field>
          <Field label="Wilayah beli kembali" htmlFor="branch-buyback"><Select id="branch-buyback" value={draft.gold_buyback_region} onChange={(e) => setDraft({ ...draft, gold_buyback_region: e.target.value })} disabled={existingLinked}>{BUYBACK_REGIONS.map((r) => <option key={r.value} value={r.value}>{r.label}</option>)}</Select></Field>
        </div>
        <label className="flex items-start gap-3 rounded-xl border border-line bg-slate-50/70 p-4"><input type="checkbox" checked={draft.active} onChange={(e) => setDraft({ ...draft, active: e.target.checked })} disabled={existingLinked} className="mt-0.5 h-4 w-4 rounded border-line text-brand focus:ring-brand" /><span><span className="text-sm font-extrabold text-ink">Cabang aktif</span><span className="mt-0.5 block text-xs text-muted">Cabang nonaktif tidak muncul di halaman publik.</span></span></label>
        {!branch ? (
          <div className="space-y-4 rounded-2xl border border-line p-4">
            <label className="flex items-start gap-3">
              <input type="checkbox" checked={createAdmin} onChange={(e) => setCreateAdmin(e.target.checked)} disabled={existingLinked} className="mt-0.5 h-4 w-4 rounded border-line text-brand focus:ring-brand" />
              <span><span className="text-sm font-extrabold text-ink">Buat akun admin cabang sekaligus</span><span className="mt-0.5 block text-xs text-muted">Admin cabang dapat mengelola staf, counter, dan antrean cabang ini.</span></span>
            </label>
            {createAdmin ? (
              <div className="grid gap-4 sm:grid-cols-2">
                <Field label="Nama admin" htmlFor="branch-admin-name" required><Input id="branch-admin-name" value={admin.name} onChange={(e) => setAdmin({ ...admin, name: e.target.value })} required /></Field>
                <Field label="Email admin" htmlFor="branch-admin-email" required><Input id="branch-admin-email" type="email" value={admin.email} onChange={(e) => setAdmin({ ...admin, email: e.target.value })} required /></Field>
                <Field label="Kata sandi admin" htmlFor="branch-admin-password" required className="sm:col-span-2"><Input id="branch-admin-password" type="password" value={admin.password} onChange={(e) => setAdmin({ ...admin, password: e.target.value })} minLength={10} required /></Field>
              </div>
            ) : null}
          </div>
        ) : null}
        {!branch ? <Alert tone="info">Cabang baru otomatis mendapat layanan standar dan data staf cabang (berstatus Nonaktif).</Alert> : null}
      </form>
    </Modal>
  );
}

