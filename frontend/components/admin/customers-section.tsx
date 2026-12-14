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


type TransactionFilter = "" | "completed" | "not_transacted" | "in_progress";

function TransactionBadge({ status, outcome }: { status: TicketStatus; outcome?: string | null }) {
  if (status === "completed") {
    if (outcome === "no_transaction") return <Badge tone="danger">Tidak transaksi</Badge>;
    return <Badge tone="success">Jadi transaksi</Badge>;
  }
  if (status === "skipped" || status === "cancelled") return <Badge tone="danger">Tidak transaksi</Badge>;
  return <Badge tone="gold">Dalam proses</Badge>;
}


export function CustomersSection({ branch }: { branch?: BranchIdentity | null }) {
  const [search, setSearch] = useState("");
  const [txFilter, setTxFilter] = useState<TransactionFilter>("");
  const resource = useRemoteData<AdminTicketList>(
    () => api.adminTickets({ search: search.trim() || undefined, limit: 500 }),
    [search],
  );

  useEffect(() => {
    const timer = window.setInterval(() => void resource.reload(true), 60000);
    return () => window.clearInterval(timer);
  }, [resource.reload]);

  const allCustomerTickets = (resource.data?.items ?? []).filter((ticket) => {
    const isTransacted = ticket.status === "completed" && ticket.transaction_outcome !== "no_transaction";
    const isNotTransacted =
      ticket.status === "skipped" ||
      ticket.status === "cancelled" ||
      (ticket.status === "completed" && ticket.transaction_outcome === "no_transaction");
    if (txFilter === "completed") return isTransacted;
    if (txFilter === "not_transacted") return isNotTransacted;
    if (txFilter === "in_progress") return ticket.status === "waiting" || ticket.status === "called" || ticket.status === "serving";
    return true;
  });

  return (
    <div>
      <PageHeader
        eyebrow={branch ? `Cabang ${branch.name}` : "Pelanggan cabang"}
        title="Pelanggan"
        description="Detail nama, no. HP, nomor tiket, layanan (jual/beli), dan status transaksi pelanggan pada cabang ini."
        actions={<RefreshButton loading={resource.refreshing} onClick={() => void resource.reload(true)} />}
      />
      <Card className="mb-5 p-4 sm:p-5">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
          <div className="grid flex-1 gap-3 sm:grid-cols-2 sm:max-w-xl">
            <Field label="Cari pelanggan" htmlFor="customer-search">
              <Input
                id="customer-search"
                type="search"
                value={search}
                onChange={(event) => setSearch(event.target.value)}
                placeholder="Cari nama, no. HP, atau no. tiket..."
              />
            </Field>
            <Field label="Status transaksi" htmlFor="customer-tx-filter">
              <Select id="customer-tx-filter" value={txFilter} onChange={(event) => setTxFilter(event.target.value as TransactionFilter)}>
                <option value="">Semua status</option>
                <option value="completed">Jadi transaksi</option>
                <option value="not_transacted">Tidak transaksi</option>
                <option value="in_progress">Dalam proses</option>
              </Select>
            </Field>
          </div>
          {branch ? (
            <Badge tone="info">Cabang: {branch.name} ({branch.code})</Badge>
          ) : null}
        </div>
      </Card>
      <Card className="overflow-hidden">
        {resource.loading ? (
          <LoadingState label="Memuat data pelanggan..." />
        ) : resource.error && !resource.data ? (
          <div className="p-6">
            <ErrorState error={resource.error} onRetry={() => void resource.reload()} />
          </div>
        ) : (
          <>
            {resource.error ? <Alert tone="danger" className="m-5">Data terakhir masih ditampilkan. {errorMessage(resource.error)}</Alert> : null}
            <div className="flex items-center justify-between gap-3 border-b border-line px-5 py-4">
              <div>
                <h2 className="font-black">Detail pelanggan cabang</h2>
                <p className="mt-0.5 text-xs text-muted">Menampilkan {allCustomerTickets.length} data kunjungan pelanggan pada cabang ini</p>
              </div>
              <Badge tone="info">{allCustomerTickets.length} data</Badge>
            </div>
            {allCustomerTickets.length ? (
              <>
                <div className="hidden overflow-x-auto md:block">
                  <table className="w-full min-w-[980px] border-collapse">
                    <caption className="sr-only">Daftar detail pelanggan cabang</caption>
                    <thead className="bg-slate-50">
                      <tr>
                        {["Nama", "No. HP", "No. Tiket", "Layanan", "Waktu", "Status antrean"].map((label) => (
                          <th key={label} scope="col" className={TABLE_HEAD}>{label}</th>
                        ))}
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-line">
                      {allCustomerTickets.map((ticket) => (
                        <tr key={ticket.id} className="hover:bg-slate-50/70">
                          <td className={TABLE_CELL}><p className="font-bold text-ink">{ticket.customer_name?.trim() || ticket.phone?.trim() || "Pelanggan umum"}</p></td>
                          <td className={TABLE_CELL}><span className="font-mono text-xs font-bold text-navy">{ticket.phone?.trim() || "-"}</span></td>
                          <td className={TABLE_CELL}><span className="font-black text-navy">{ticket.ticket_code}</span></td>
                          <td className={TABLE_CELL}>
                            <span className="font-bold text-ink">{ticket.service.name}</span>
                            <span className="ml-1.5 text-xs font-bold text-muted">({ticket.service.code})</span>
                          </td>
                          <td className={TABLE_CELL}>
                            <p className="font-bold">{formatTime(ticket.queued_at)}</p>
                            <p className="text-xs text-muted">{formatDate(ticket.ticket_date)}</p>
                          </td>
                          <td className={TABLE_CELL}><TicketBadge status={ticket.status} /></td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
                <div className="divide-y divide-line md:hidden">
                  {allCustomerTickets.map((ticket) => (
                    <article key={ticket.id} className="space-y-3 p-5">
                      <div className="flex items-start justify-between gap-3">
                        <div>
                          <p className="font-black text-ink">{ticket.customer_name?.trim() || ticket.phone?.trim() || "Pelanggan umum"}</p>
                          <p className="font-mono text-xs font-bold text-muted">{ticket.phone?.trim() || "-"}</p>
                        </div>
                        <TicketBadge status={ticket.status} />
                      </div>
                      <dl className="grid grid-cols-2 gap-3 text-sm">
                        <div><dt className="text-xs text-muted">No. Tiket</dt><dd className="font-black text-navy">{ticket.ticket_code}</dd></div>
                        <div><dt className="text-xs text-muted">Layanan</dt><dd className="font-bold">{ticket.service.name} ({ticket.service.code})</dd></div>
                        <div><dt className="text-xs text-muted">Waktu</dt><dd className="font-bold">{formatTime(ticket.queued_at)} · {formatDate(ticket.ticket_date)}</dd></div>
                      </dl>
                    </article>
                  ))}
                </div>
              </>
            ) : (
              <EmptyState
                icon="users"
                title="Belum ada data pelanggan"
                description="Pelanggan yang memasukkan nama atau no. HP saat mengambil antrean di cabang ini akan tampil di sini."
                action={<Button type="button" variant="outline" size="sm" icon="refresh" onClick={() => void resource.reload()}>Muat ulang</Button>}
              />
            )}
          </>
        )}
      </Card>
    </div>
  );
}

function formatServiceDuration(ticket: Ticket): string {
  if (ticket.started_at && ticket.completed_at) {
    const startMs = new Date(ticket.started_at).getTime();
    const endMs = new Date(ticket.completed_at).getTime();
    if (Number.isFinite(startMs) && Number.isFinite(endMs) && endMs >= startMs) {
      const totalSeconds = Math.round((endMs - startMs) / 1000);
      const mins = Math.floor(totalSeconds / 60);
      const secs = totalSeconds % 60;
      if (mins === 0) return `${secs} detik`;
      return secs > 0 ? `${mins} menit ${secs} detik` : `${mins} menit`;
    }
  }
  if (ticket.started_at && ticket.status === "serving") {
    return `Sedang dilayani (mulai ${formatTime(ticket.started_at)})`;
  }
  return `± ${ticket.service.avg_duration_minutes} menit (estimasi)`;
}

export function TicketDetailModal({ ticket, onClose }: { ticket: Ticket; onClose: () => void }) {
  const details: Array<{ label: string; value: React.ReactNode }> = [
    { label: "Nama customer", value: ticket.customer_name || "Pelanggan umum" },
    { label: "Jenis layanan", value: `${ticket.service.code} · ${ticket.service.name}` },
    { label: "No tiket", value: <span className="font-black text-navy">{ticket.ticket_code}</span> },
    { label: "No HP", value: <span className="font-mono">{ticket.phone || "-"}</span> },
    { label: "Waktu ambil tiket", value: formatDateTime(ticket.queued_at) },
    { label: "Durasi pelayanan", value: formatServiceDuration(ticket) },
    { label: "Status", value: <TicketBadge status={ticket.status} /> },
    ...(ticket.xrf_result ? [{ label: "Keterangan / Hasil XRF", value: ticket.xrf_result }] : []),
  ];

  return (
    <Modal
      open
      onClose={onClose}
      title={`Detail Tiket · ${ticket.ticket_code}`}
      description={ticket.counter?.name ? `Dilayani di ${ticket.counter.name}` : "Informasi lengkap tiket antrian"}
      footer={<Button type="button" onClick={onClose}>Tutup</Button>}
    >
      <dl className="divide-y divide-line text-sm">
        {details.map((item) => (
          <div key={item.label} className="flex items-center justify-between gap-4 py-3 first:pt-0 last:pb-0">
            <dt className="shrink-0 text-muted">{item.label}</dt>
            <dd className="text-right font-bold text-ink">{item.value}</dd>
          </div>
        ))}
      </dl>
    </Modal>
  );
}

type ServiceDraft = { duration: string; active: boolean };

function serviceDraft(service: Service): ServiceDraft {
  return {
    duration: String(service.avg_duration_minutes),
    active: service.active,
  };
}

