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


type ServiceDraft = { duration: string; active: boolean };

function serviceDraft(service: Service): ServiceDraft {
  return {
    duration: String(service.avg_duration_minutes),
    active: service.active,
  };
}


export function ServicesSection() {
  const resource = useRemoteData<Service[]>(() => api.adminServices(), []);
  const [editing, setEditing] = useState<Service | null>(null);
  const [notice, setNotice] = useState<Notice | null>(null);

  return (
    <div>
      <PageHeader eyebrow="Katalog pelayanan" title="Layanan" description="Empat layanan standar REI. Atur estimasi durasi dan ketersediaan tanpa mengubah kode atau nama." actions={<RefreshButton loading={resource.refreshing} onClick={() => void resource.reload(true)} />} />
      {notice ? <NoticeAlert notice={notice} onDismiss={() => setNotice(null)} /> : null}
      <Alert tone="info" className="mb-5">Katalog dikunci pada BELI, JUAL, CEK BARANG, dan TANYA HARGA. Layanan nonaktif tidak muncul di kiosk maupun WhatsApp.</Alert>
      <Card className="overflow-hidden">
        {resource.loading ? <LoadingState label="Memuat layanan..." /> : resource.error && !resource.data ? <div className="p-6"><ErrorState error={resource.error} onRetry={() => void resource.reload()} /></div> : resource.data ? (
          <>
            {resource.error ? <Alert tone="danger" className="m-5">Data terakhir masih ditampilkan. {errorMessage(resource.error)}</Alert> : null}
            {resource.data.length ? (
              <>
                <div className="hidden overflow-x-auto md:block">
                  <table className="w-full min-w-[600px] border-collapse">
                    <caption className="sr-only">Daftar layanan standar</caption>
                    <thead className="bg-slate-50"><tr>{["Kode", "Nama layanan", "Durasi", "Status", "Aksi"].map((label) => <th key={label} scope="col" className={TABLE_HEAD}>{label}</th>)}</tr></thead>
                    <tbody className="divide-y divide-line">{resource.data.map((service) => (
                      <tr key={service.id} className="hover:bg-slate-50/70">
                        <td className={TABLE_CELL}><Badge tone="gold">{service.code}</Badge></td>
                        <td className={cx(TABLE_CELL, "font-extrabold")}>{service.name}</td>
                        <td className={TABLE_CELL}>{service.avg_duration_minutes} menit</td>
                        <td className={TABLE_CELL}><ActiveBadge active={service.active} /></td>
                        <td className={TABLE_CELL}><Button type="button" variant="outline" size="sm" icon="edit" onClick={() => setEditing(service)}>Atur layanan</Button></td>
                      </tr>
                    ))}</tbody>
                  </table>
                </div>
                <div className="divide-y divide-line md:hidden">{resource.data.map((service) => (
                  <article key={service.id} className="space-y-4 p-5">
                    <div className="flex items-start justify-between gap-3"><div><Badge tone="gold">{service.code}</Badge><h3 className="mt-2 font-black">{service.name}</h3></div><ActiveBadge active={service.active} /></div>
                    <div className="text-sm"><p className="text-xs text-muted">Estimasi durasi</p><p className="font-bold">{service.avg_duration_minutes} menit</p></div>
                    <Button type="button" variant="outline" size="sm" icon="edit" onClick={() => setEditing(service)} className="w-full">Atur layanan</Button>
                  </article>
                ))}</div>
              </>
            ) : <EmptyState icon="route" title="Layanan standar belum tersedia" description="Jalankan bootstrap backend untuk membuat BELI, JUAL, CEK BARANG, dan TANYA HARGA." />}
          </>
        ) : null}
      </Card>
      {editing ? <ServiceFormModal key={editing.id} service={editing} onClose={() => setEditing(null)} onSaved={(message) => { setEditing(null); setNotice({ tone: "success", message }); void resource.reload(true); }} /> : null}
    </div>
  );
}

function ServiceFormModal({ service, onClose, onSaved }: { service: Service; onClose: () => void; onSaved: (message: string) => void }) {
  const [draft, setDraft] = useState<ServiceDraft>(() => serviceDraft(service));
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const duration = Number(draft.duration);
    if (!Number.isInteger(duration) || duration < 1 || duration > 240) {
      setError("Durasi harus berupa angka bulat 1-240 menit.");
      return;
    }
    setSaving(true);
    setError(null);
    try {
      await api.updateService(service.id, { avg_duration_minutes: duration, active: draft.active });
      onSaved(`Layanan ${service.name} berhasil diperbarui.`);
    } catch (failure) {
      setError(errorMessage(failure));
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal open onClose={() => { if (!saving) onClose(); }} title={`Atur ${service.name}`} description={`${service.code} · Nama dan kode mengikuti katalog standar REI.`} footer={<><Button type="button" variant="outline" onClick={onClose} disabled={saving}>Batal</Button><Button type="submit" form="service-form" icon="check" loading={saving}>Simpan layanan</Button></>}>
      <form id="service-form" onSubmit={submit} className="space-y-5">
        {error ? <Alert tone="danger">{error}</Alert> : null}
        <Field label="Durasi rata-rata" htmlFor="service-duration" required hint="1-240 menit"><Input id="service-duration" type="number" min={1} max={240} step={1} value={draft.duration} onChange={(event) => setDraft((current) => ({ ...current, duration: event.target.value }))} required /></Field>
        <Checkbox id="service-active" checked={draft.active} onChange={(active) => setDraft((current) => ({ ...current, active }))} label="Layanan aktif" description="Layanan nonaktif tidak dapat dipilih pelanggan, tetapi riwayatnya tetap tersimpan." />
      </form>
    </Modal>
  );
}

type CounterDraft = { name: string; serviceId: string; active: boolean };

function counterDraft(counter?: Counter | null): CounterDraft {
  const serviceId = counter?.service_id ?? counter?.service?.id ?? null;
  return { name: counter?.name ?? "", serviceId: serviceId == null ? "" : String(serviceId), active: counter?.active ?? true };
}

