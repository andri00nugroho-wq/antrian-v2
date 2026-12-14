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


export function SuperadminServicesSection() {
  const branchesResource = useRemoteData<BranchListResponse>(() => api.superadminBranches(), []);
  const branches = branchesResource.data?.items ?? [];
  const [branchId, setBranchId] = useState<string>("");
  const [editing, setEditing] = useState<Service | null>(null);
  const [creating, setCreating] = useState(false);
  const [deleting, setDeleting] = useState<Service | null>(null);
  const [deleteLoading, setDeleteLoading] = useState(false);
  const [notice, setNotice] = useState<Notice | null>(null);

  useEffect(() => {
    if (!branchId && branches.length) {
      setBranchId(String(branches[0].id));
    }
  }, [branchId, branches]);

  const servicesResource = useRemoteData<Service[]>(
    () => (branchId ? api.superadminBranchServices(branchId) : Promise.resolve([])),
    [branchId],
  );
  const services = servicesResource.data ?? [];

  const handleDelete = async () => {
    if (!deleting) return;
    setDeleteLoading(true);
    setNotice(null);
    try {
      await api.deleteSuperadminService(deleting.id);
      setNotice({ tone: "success", message: `Layanan ${deleting.code} · ${deleting.name} berhasil dihapus.` });
      setDeleting(null);
      await servicesResource.reload(true);
    } catch (failure) {
      setNotice({ tone: "danger", message: errorMessage(failure) });
      setDeleting(null);
    } finally {
      setDeleteLoading(false);
    }
  };

  return (
    <div>
      <PageHeader
        eyebrow="Manajemen layanan"
        title="Layanan Cabang"
        description="Tambah, ubah, aktif/nonaktifkan, dan hapus layanan antrean untuk setiap cabang."
        actions={(
          <div className="flex flex-wrap items-center gap-2">
            <Select aria-label="Pilih cabang layanan" value={branchId} onChange={(e) => setBranchId(e.target.value)} className="w-56">
              {branches.map((b) => <option key={b.id} value={b.id}>{b.name} ({b.code})</option>)}
            </Select>
            <RefreshButton loading={servicesResource.refreshing} onClick={() => void servicesResource.reload(true)} />
            <Button type="button" icon="plus" disabled={!branchId} onClick={() => setCreating(true)}>Tambah layanan</Button>
          </div>
        )}
      />
      {notice ? <NoticeAlert notice={notice} onDismiss={() => setNotice(null)} /> : null}
      <Card className="overflow-hidden">
        {branchesResource.loading || servicesResource.loading ? (
          <LoadingState label="Memuat daftar layanan..." />
        ) : servicesResource.error ? (
          <div className="p-6">
            <ErrorState error={servicesResource.error} onRetry={() => void servicesResource.reload()} />
          </div>
        ) : services.length ? (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[780px] border-collapse">
              <caption className="sr-only">Daftar layanan cabang</caption>
              <thead className="bg-slate-50">
                <tr>
                  {["Kode", "Nama layanan", "Estimasi", "Urutan", "Status", "Aksi"].map((label) => (
                    <th key={label} scope="col" className="px-4 py-3 text-left text-[10px] font-black uppercase tracking-wider text-muted">{label}</th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {services.map((service) => (
                  <tr key={service.id} className="hover:bg-slate-50/70">
                    <td className="px-4 py-3.5 text-sm font-black text-brand">{service.code}</td>
                    <td className="px-4 py-3.5 text-sm font-bold text-ink">{service.name}</td>
                    <td className="px-4 py-3.5 text-sm font-semibold text-muted">{service.avg_duration_minutes} menit</td>
                    <td className="px-4 py-3.5 text-sm font-semibold text-muted">{service.sort_order}</td>
                    <td className="px-4 py-3.5"><ActiveBadge active={service.active} /></td>
                    <td className="px-4 py-3.5">
                      <div className="flex flex-wrap gap-2">
                        <Button type="button" variant="outline" size="sm" icon="edit" onClick={() => setEditing(service)}>Edit</Button>
                        <Button type="button" variant="danger" size="sm" icon="trash" onClick={() => setDeleting(service)}>Hapus</Button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <EmptyState
            icon="route"
            title="Belum ada layanan"
            description="Tambahkan layanan pertama untuk cabang ini."
            action={<Button type="button" icon="plus" disabled={!branchId} onClick={() => setCreating(true)}>Tambah layanan</Button>}
          />
        )}
      </Card>
      {creating && branchId ? (
        <SuperadminServiceModal
          branchId={branchId}
          branches={branches}
          service={null}
          onClose={() => setCreating(false)}
          onSaved={(message) => {
            setCreating(false);
            setNotice({ tone: "success", message });
            void servicesResource.reload(true);
          }}
        />
      ) : null}
      {editing && branchId ? (
        <SuperadminServiceModal
          branchId={branchId}
          branches={branches}
          service={editing}
          onClose={() => setEditing(null)}
          onSaved={(message) => {
            setEditing(null);
            setNotice({ tone: "success", message });
            void servicesResource.reload(true);
          }}
        />
      ) : null}
      <ConfirmDialog
        open={Boolean(deleting)}
        onClose={() => { if (!deleteLoading) setDeleting(null); }}
        onConfirm={() => void handleDelete()}
        title="Hapus layanan?"
        description={`Layanan ${deleting ? `${deleting.code} · ${deleting.name}` : ""} akan dihapus permanen jika belum memiliki tiket atau counter terkait.`}
        confirmLabel="Ya, hapus"
        loading={deleteLoading}
      />
    </div>
  );
}

function SuperadminServiceModal({
  branchId,
  branches,
  service,
  onClose,
  onSaved,
}: {
  branchId: Id;
  branches: Branch[];
  service: Service | null;
  onClose: () => void;
  onSaved: (message: string) => void;
}) {
  const [code, setCode] = useState(service?.code ?? "");
  const [name, setName] = useState(service?.name ?? "");
  const [avgDuration, setAvgDuration] = useState(String(service?.avg_duration_minutes ?? 10));
  const [sortOrder, setSortOrder] = useState(String(service?.sort_order ?? 1));
  const [active, setActive] = useState(service?.active ?? true);
  const [applyAll, setApplyAll] = useState(false);
  const [selectedBranchIds, setSelectedBranchIds] = useState<string[]>([String(branchId)]);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const toggleBranch = (id: string) => {
    setSelectedBranchIds((current) =>
      current.includes(id) ? current.filter((item) => item !== id) : [...current, id],
    );
  };

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const cleanCode = code.trim().toUpperCase();
    const cleanName = name.trim();
    const duration = Number(avgDuration);
    const order = Number(sortOrder);
    if (!/^[A-Z0-9]{1,8}$/.test(cleanCode)) {
      setError("Kode layanan harus 1-8 huruf/angka tanpa spasi.");
      return;
    }
    if (cleanName.length < 2) {
      setError("Nama layanan minimal 2 karakter.");
      return;
    }
    if (!Number.isFinite(duration) || duration < 1 || duration > 240) {
      setError("Estimasi durasi harus 1-240 menit.");
      return;
    }
    if (!service && !applyAll && selectedBranchIds.length === 0) {
      setError("Pilih minimal satu cabang atau pilih Semua cabang.");
      return;
    }
    setSaving(true);
    setError(null);
    try {
      if (service) {
        await api.updateSuperadminService(service.id, {
          code: cleanCode,
          name: cleanName,
          avg_duration_minutes: Math.round(duration),
          sort_order: Number.isFinite(order) ? Math.round(order) : 0,
          active,
        });
        onSaved(`Layanan ${cleanCode} · ${cleanName} berhasil diperbarui.`);
      } else {
        const result = await api.createSuperadminServiceBatch({
          code: cleanCode,
          name: cleanName,
          avg_duration_minutes: Math.round(duration),
          sort_order: Number.isFinite(order) ? Math.round(order) : 0,
          active,
          apply_all: applyAll,
          branch_ids: applyAll ? [] : selectedBranchIds,
        });
        const skippedNote = result.skipped_branches.length
          ? ` (dilewati di ${result.skipped_branches.join(", ")} karena kode sudah ada)`
          : "";
        onSaved(`Layanan ${cleanCode} · ${cleanName} ditambahkan ke ${result.created.length} cabang${skippedNote}.`);
      }
    } catch (failure) {
      setError(errorMessage(failure));
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal
      open
      onClose={onClose}
      title={service ? "Edit layanan" : "Tambah layanan"}
      description="Atur kode, nama, estimasi durasi, dan cabang tujuan layanan."
      footer={(
        <>
          <Button type="button" variant="outline" onClick={onClose} disabled={saving}>Batal</Button>
          <Button type="submit" form="superadmin-service-form" loading={saving}>{service ? "Simpan perubahan" : "Tambah layanan"}</Button>
        </>
      )}
    >
      <form id="superadmin-service-form" onSubmit={submit} className="space-y-4">
        {error ? <Alert tone="danger">{error}</Alert> : null}
        {!service ? (
          <div className="space-y-2 rounded-xl border border-brand/15 bg-brand-soft/40 p-3.5">
            <p className="text-[11px] font-extrabold uppercase tracking-wider text-brand">Katalog standar pusat</p>
            <div className="flex flex-wrap gap-1.5">
              {[
                { code: "A", name: "JUAL", order: "1", duration: "10" },
                { code: "B", name: "CEK BARANG", order: "2", duration: "8" },
                { code: "C", name: "BELI", order: "3", duration: "12" },
                { code: "D", name: "TANYA HARGA", order: "4", duration: "6" },
              ].map((preset) => (
                <button
                  key={preset.code}
                  type="button"
                  onClick={() => {
                    setCode(preset.code);
                    setName(preset.name);
                    setSortOrder(preset.order);
                    setAvgDuration(preset.duration);
                  }}
                  className="rounded-lg border border-brand/20 bg-white px-2.5 py-1 text-xs font-extrabold text-brand hover:bg-brand-soft"
                >
                  {preset.code} · {preset.name}
                </button>
              ))}
            </div>
            <p className="text-[11px] font-semibold text-muted">Gunakan kode & nama yang seragam antar cabang agar laporan analitik pusat tetap konsisten.</p>
          </div>
        ) : null}
        {!service ? (
          <div className="space-y-2.5 rounded-xl border border-line bg-slate-50/70 p-4">
            <p className="text-xs font-extrabold uppercase tracking-wider text-muted">Berlaku untuk cabang</p>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => setApplyAll(true)}
                className={cx(
                  "rounded-xl border px-3 py-2 text-xs font-extrabold transition",
                  applyAll ? "border-brand bg-brand text-white" : "border-line bg-white text-ink hover:bg-slate-50",
                )}
              >
                Semua cabang (All)
              </button>
              <button
                type="button"
                onClick={() => setApplyAll(false)}
                className={cx(
                  "rounded-xl border px-3 py-2 text-xs font-extrabold transition",
                  !applyAll ? "border-brand bg-brand text-white" : "border-line bg-white text-ink hover:bg-slate-50",
                )}
              >
                Pilih beberapa cabang
              </button>
            </div>
            {!applyAll ? (
              <div className="mt-2 max-h-40 space-y-1.5 overflow-y-auto rounded-xl border border-line bg-white p-2.5">
                {branches.map((branch) => {
                  const id = String(branch.id);
                  const checked = selectedBranchIds.includes(id);
                  return (
                    <label key={id} className="flex cursor-pointer items-center gap-2.5 rounded-lg px-2 py-1.5 text-sm hover:bg-slate-50">
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={() => toggleBranch(id)}
                        className="h-4 w-4 rounded border-line text-brand focus:ring-brand"
                      />
                      <span className="font-bold text-ink">{formatBranchDisplayName(branch.name)}</span>
                      <span className="ml-auto text-xs font-bold text-muted">{branch.code}</span>
                    </label>
                  );
                })}
              </div>
            ) : (
              <p className="text-xs font-semibold text-muted">Layanan akan ditambahkan ke seluruh cabang ({branches.length} cabang).</p>
            )}
          </div>
        ) : null}
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Kode layanan" htmlFor="sa-service-code" required hint="Maksimal 8 huruf/angka, contoh: A, E, VIP.">
            <Input id="sa-service-code" value={code} onChange={(e) => setCode(e.target.value.toUpperCase())} maxLength={8} required />
          </Field>
          <Field label="Urutan tampil" htmlFor="sa-service-order" required>
            <Input id="sa-service-order" type="number" min={0} max={999} value={sortOrder} onChange={(e) => setSortOrder(e.target.value)} required />
          </Field>
        </div>
        <Field label="Nama layanan" htmlFor="sa-service-name" required>
          <Input id="sa-service-name" value={name} onChange={(e) => setName(e.target.value)} maxLength={120} placeholder="Contoh: JUAL, BELI, KONSULTASI" required />
        </Field>
        <Field label="Estimasi durasi (menit)" htmlFor="sa-service-duration" required>
          <Input id="sa-service-duration" type="number" min={1} max={240} value={avgDuration} onChange={(e) => setAvgDuration(e.target.value)} required />
        </Field>
        <label className="flex items-start gap-3 rounded-xl border border-line bg-slate-50/70 p-4">
          <input type="checkbox" checked={active} onChange={(e) => setActive(e.target.checked)} className="mt-0.5 h-4 w-4 rounded border-line text-brand focus:ring-brand" />
          <span>
            <span className="text-sm font-extrabold text-ink">Layanan aktif</span>
            <span className="mt-0.5 block text-xs text-muted">Layanan nonaktif tidak ditampilkan di kiosk maupun antrean baru.</span>
          </span>
        </label>
      </form>
    </Modal>
  );
}

