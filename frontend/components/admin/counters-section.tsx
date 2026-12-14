"use client";

import { useCallback, useEffect, useState, type FormEvent } from "react";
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
  Checkbox,
  NoticeAlert,
  RefreshButton,
  TABLE_CELL,
  TABLE_HEAD,
  TICKET_STATUSES,
  businessDateInputValue,
  sameId,
  useAdminSession,
  useRemoteData,
  type Notice,
  type StaffRole,
} from "@/components/admin/admin-shell";
import { api } from "@/lib/api";
import { errorMessage, formatBranchDisplayName, formatDate, formatDateTime, formatTime } from "@/lib/format";
import type {
  AdminDashboard,
  AdminStaff,
  AdminTicketList,
  BranchIdentity,
  Counter,
  GoldPriceData,
  Id,
  Service,
  Setting,
  Ticket,
  TicketStatus,
  User,
} from "@/lib/types";


type CounterDraft = { name: string; serviceId: string; active: boolean };

function counterDraft(counter?: Counter | null): CounterDraft {
  const serviceId = counter?.service_id ?? counter?.service?.id ?? null;
  return { name: counter?.name ?? "", serviceId: serviceId == null ? "" : String(serviceId), active: counter?.active ?? true };
}


export function CountersSection({ currentUser, branchId }: { currentUser: User; branchId?: Id }) {
  const isSuperadmin = currentUser.role === "superadmin";
  const resource = useRemoteData<Counter[]>(() => api.adminCounters(branchId), [branchId]);
  const counterSource = useRemoteData(() => api.adminCounterSource(branchId), [branchId]);
  const canManageCounters = isSuperadmin && counterSource.data?.source === "local";
  const services = useRemoteData<Service[]>(() => api.adminServices(branchId), [branchId]);
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<Counter | null>(null);
  const [deleting, setDeleting] = useState<Counter | null>(null);
  const [deleteLoading, setDeleteLoading] = useState(false);
  const [notice, setNotice] = useState<Notice | null>(null);

  const remove = async () => {
    if (!deleting) return;
    setDeleteLoading(true);
    setNotice(null);
    try {
      await api.deleteCounter(deleting.id, branchId);
      setNotice({ tone: "success", message: `Counter ${deleting.name} berhasil dihapus.` });
      setDeleting(null);
      await resource.reload(true);
    } catch (failure) {
      setNotice({ tone: "danger", message: errorMessage(failure) });
    } finally {
      setDeleteLoading(false);
    }
  };

  const visibleCounters = resource.data
    ? isSuperadmin
      ? resource.data
      : resource.data.filter((c) => c.active)
    : null;

  return (
    <div>
      <PageHeader
        eyebrow="Titik pelayanan"
        title="Counter"
        description={
          isSuperadmin
            ? counterSource.data?.source === "monitor_cs"
              ? "Counter dikelola melalui Monitor-CS dan disinkronkan otomatis."
              : "Kelola counter dan tentukan layanan yang ditangani oleh masing-masing counter."
            : "Daftar counter aktif yang tersedia pada cabang ini."
        }
        actions={
          <>
            <RefreshButton loading={resource.refreshing} onClick={() => void resource.reload(true)} />
            {canManageCounters ? (
              <Button type="button" icon="plus" onClick={() => { setEditing(null); setFormOpen(true); }}>
                Tambah counter
              </Button>
            ) : null}
          </>
        }
      />
      {notice ? <NoticeAlert notice={notice} onDismiss={() => setNotice(null)} /> : null}
      {counterSource.error ? (
        <Alert tone="danger" className="mb-4">
          Sumber counter tidak dapat diperiksa. Pengelolaan counter dinonaktifkan sampai status Monitor-CS berhasil dimuat.
        </Alert>
      ) : null}
      {isSuperadmin && counterSource.data?.source === "monitor_cs" ? (
        <Alert className="mb-4">
          Tambah, ubah, dan hapus counter dilakukan di Monitor-CS. Perubahan akan muncul setelah sinkronisasi.
        </Alert>
      ) : null}
      {services.error ? <Alert tone="danger" className="mb-4">Daftar layanan belum dapat dimuat. Pilihan layanan pada formulir mungkin kosong.</Alert> : null}
      <Card className="overflow-hidden">
        {resource.loading ? <LoadingState label="Memuat counter..." /> : resource.error && !resource.data ? <div className="p-6"><ErrorState error={resource.error} onRetry={() => void resource.reload()} /></div> : visibleCounters ? (
          <>
            {resource.error ? <Alert tone="danger" className="m-5">Data terakhir masih ditampilkan. {errorMessage(resource.error)}</Alert> : null}
            {visibleCounters.length ? (
              <>
                <div className="hidden overflow-x-auto md:block">
                  <table className="w-full min-w-[700px] border-collapse">
                    <caption className="sr-only">Daftar counter</caption>
                    <thead className="bg-slate-50"><tr>{(canManageCounters ? ["Nama counter", "Layanan", "Status", "Aksi"] : ["Nama counter", "Layanan", "Status"]).map((label) => <th key={label} scope="col" className={TABLE_HEAD}>{label}</th>)}</tr></thead>
                    <tbody className="divide-y divide-line">{visibleCounters.map((counter) => (
                      <tr key={counter.id} className="hover:bg-slate-50/70">
                        <td className={cx(TABLE_CELL, "font-extrabold")}><span className="mr-2 inline-flex h-8 w-8 items-center justify-center rounded-lg bg-brand-soft text-brand"><Icon name="desktop" /></span>{counter.name}</td>
                        <td className={TABLE_CELL}>{counter.service ? <><p className="font-bold">{counter.service.name}</p><p className="text-xs text-muted">{counter.service.code}</p></> : <span className="text-muted">Tanpa layanan</span>}</td>
                        <td className={TABLE_CELL}><ActiveBadge active={counter.active} /></td>
                        {canManageCounters ? <td className={TABLE_CELL}><div className="flex gap-2"><Button type="button" variant="outline" size="sm" icon="edit" onClick={() => { setEditing(counter); setFormOpen(true); }}>Ubah</Button><Button type="button" variant="ghost" size="sm" icon="trash" onClick={() => setDeleting(counter)} className="text-red-600 hover:bg-red-50">Hapus</Button></div></td> : null}
                      </tr>
                    ))}</tbody>
                  </table>
                </div>
                <div className="divide-y divide-line md:hidden">{visibleCounters.map((counter) => (
                  <article key={counter.id} className="space-y-4 p-5">
                    <div className="flex items-start justify-between gap-3"><div><h3 className="font-black">{counter.name}</h3><p className="mt-1 text-xs text-muted">{counter.service?.name ?? "Tanpa layanan"}</p></div><ActiveBadge active={counter.active} /></div>
                    {canManageCounters ? <div className="grid grid-cols-2 gap-2"><Button type="button" variant="outline" size="sm" icon="edit" onClick={() => { setEditing(counter); setFormOpen(true); }}>Ubah</Button><Button type="button" variant="ghost" size="sm" icon="trash" onClick={() => setDeleting(counter)} className="text-red-600 hover:bg-red-50">Hapus</Button></div> : null}
                  </article>
                ))}</div>
              </>
            ) : <EmptyState icon="desktop" title="Belum ada counter aktif" description={canManageCounters ? "Tambahkan counter untuk mulai melayani antrian." : "Belum ada counter aktif pada cabang ini."} action={canManageCounters ? <Button type="button" icon="plus" onClick={() => { setEditing(null); setFormOpen(true); }}>Tambah counter</Button> : undefined} />}
          </>
        ) : null}
      </Card>
      {canManageCounters && formOpen ? <CounterFormModal key={`${branchId ?? "self"}-${editing?.id ?? "new"}`} counter={editing} branchId={branchId} services={services.data ?? []} onClose={() => setFormOpen(false)} onSaved={(message) => { setFormOpen(false); setNotice({ tone: "success", message }); void resource.reload(true); }} /> : null}
      {canManageCounters ? <ConfirmDialog open={Boolean(deleting)} onClose={() => { if (!deleteLoading) setDeleting(null); }} onConfirm={() => void remove()} title={`Hapus ${deleting?.name ?? "counter"}?`} description="Counter yang masih memiliki riwayat tiket atau penugasan staf tidak dapat dihapus. Nonaktifkan counter sebagai alternatif." loading={deleteLoading} /> : null}
    </div>
  );
}

function CounterFormModal({ counter, branchId, services, onClose, onSaved }: { counter: Counter | null; branchId?: Id; services: Service[]; onClose: () => void; onSaved: (message: string) => void }) {
  const [draft, setDraft] = useState<CounterDraft>(() => counterDraft(counter));
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const name = draft.name.trim();
    if (name.length < 2 || name.length > 80) {
      setError("Nama counter harus 2-80 karakter.");
      return;
    }
    setSaving(true);
    setError(null);
    const body: Omit<Counter, "id" | "branch_id" | "service"> = { name, service_id: draft.serviceId || null, active: draft.active };
    try {
      if (counter) await api.updateCounter(counter.id, body, branchId);
      else await api.createCounter(body, branchId);
      onSaved(`Counter ${name} berhasil ${counter ? "diperbarui" : "ditambahkan"}.`);
    } catch (failure) {
      setError(errorMessage(failure));
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal open onClose={() => { if (!saving) onClose(); }} title={counter ? "Ubah counter" : "Tambah counter"} description="Counter dapat digunakan tanpa layanan khusus." footer={<><Button type="button" variant="outline" onClick={onClose} disabled={saving}>Batal</Button><Button type="submit" form="counter-form" icon="check" loading={saving}>Simpan counter</Button></>}>
      <form id="counter-form" onSubmit={submit} className="space-y-5">
        {error ? <Alert tone="danger">{error}</Alert> : null}
        <Field label="Nama counter" htmlFor="counter-name" required><Input id="counter-name" value={draft.name} onChange={(event) => setDraft((current) => ({ ...current, name: event.target.value }))} maxLength={80} placeholder="Contoh: Counter 1" required /></Field>
        <Field label="Layanan" htmlFor="counter-service" hint="Pilih tanpa layanan jika counter menangani berbagai layanan.">
          <Select id="counter-service" value={draft.serviceId} onChange={(event) => setDraft((current) => ({ ...current, serviceId: event.target.value }))}>
            <option value="">Tanpa layanan</option>
            {services.map((service) => <option key={service.id} value={service.id}>{service.code} · {service.name}{service.active ? "" : " (nonaktif)"}</option>)}
          </Select>
        </Field>
        <Checkbox id="counter-active" checked={draft.active} onChange={(active) => setDraft((current) => ({ ...current, active }))} label="Counter aktif" description="Counter nonaktif tidak dapat dipilih untuk melayani antrian." />
      </form>
    </Modal>
  );
}

type StaffDraft = { name: string; email: string; password: string; role: StaffRole; counterId: string; active: boolean };

function staffDraft(staff?: AdminStaff | null): StaffDraft {
  return {
    name: staff?.name ?? "",
    email: staff?.email ?? "",
    password: "",
    role: staff?.role === "admin" ? "admin" : "staff",
    counterId: staff?.counter_id == null ? "" : String(staff.counter_id),
    active: staff?.active ?? true,
  };
}

