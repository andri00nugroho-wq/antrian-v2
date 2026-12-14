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
import { TicketDetailModal } from "@/components/admin/customers-section";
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


export function TicketsSection() {
  const [date, setDate] = useState(businessDateInputValue);
  const [status, setStatus] = useState<"" | TicketStatus>("");
  const [serviceId, setServiceId] = useState("");
  const [detailTicket, setDetailTicket] = useState<Ticket | null>(null);
  const [notice, setNotice] = useState<Notice | null>(null);
  const services = useRemoteData<Service[]>(() => api.adminServices(), []);
  const resource = useRemoteData<AdminTicketList>(
    () => api.adminTickets({ date: date || undefined, status: status || undefined, service_id: serviceId || undefined, limit: 200 }),
    [date, status, serviceId],
  );
  const tickets = resource.data;

  return (
    <div>
      <PageHeader eyebrow="Riwayat layanan" title="Tiket" description="Telusuri tiket berdasarkan tanggal, status, dan layanan." actions={<RefreshButton loading={resource.refreshing} onClick={() => void resource.reload(true)} />} />
      {notice ? <NoticeAlert notice={notice} onDismiss={() => setNotice(null)} /> : null}
      <Card className="mb-5 p-4 sm:p-5">
        <div className="grid gap-4 md:grid-cols-3">
          <Field label="Tanggal" htmlFor="ticket-date"><Input id="ticket-date" type="date" value={date} onChange={(event) => setDate(event.target.value)} /></Field>
          <Field label="Status" htmlFor="ticket-status">
            <Select id="ticket-status" value={status} onChange={(event) => setStatus(event.target.value as "" | TicketStatus)}>
              <option value="">Semua status</option>
              {TICKET_STATUSES.map((item) => <option key={item.value} value={item.value}>{item.label}</option>)}
            </Select>
          </Field>
          <Field label="Layanan" htmlFor="ticket-service">
            <Select id="ticket-service" value={serviceId} onChange={(event) => setServiceId(event.target.value)} disabled={services.loading}>
              <option value="">Semua layanan</option>
              {(services.data ?? []).map((service) => <option key={service.id} value={service.id}>{service.code} · {service.name}{service.active ? "" : " (nonaktif)"}</option>)}
            </Select>
          </Field>
        </div>
        {services.error ? <Alert tone="danger" className="mt-4">Daftar layanan belum dapat dimuat. Filter layanan mungkin tidak tersedia.</Alert> : null}
      </Card>
      <Card className="overflow-hidden">
        {resource.loading ? <LoadingState label="Memuat tiket..." /> : resource.error && !tickets ? <div className="p-6"><ErrorState error={resource.error} onRetry={() => void resource.reload()} /></div> : tickets ? (
          <>
            {resource.error ? <Alert tone="danger" className="m-5">Data terakhir masih ditampilkan. {errorMessage(resource.error)}</Alert> : null}
            <div className="flex items-center justify-between gap-3 border-b border-line px-5 py-4">
              <div><h2 className="font-black">Daftar tiket</h2><p className="mt-0.5 text-xs text-muted">Menampilkan {tickets.items.length} dari {tickets.total} tiket</p></div>
              <Badge tone="info">{tickets.total} total</Badge>
            </div>
            {tickets.items.length ? (
              <>
                <div className="hidden overflow-x-auto md:block">
                  <table className="w-full min-w-[920px] border-collapse">
                    <caption className="sr-only">Daftar tiket administrasi</caption>
                    <thead className="bg-slate-50"><tr>{["Tiket", "Pelanggan", "Layanan", "Waktu ambil", "Counter", "Status", "Aksi"].map((label) => <th key={label} scope="col" className={TABLE_HEAD}>{label}</th>)}</tr></thead>
                    <tbody className="divide-y divide-line">
                      {tickets.items.map((ticket) => (
                        <tr key={ticket.id} className="hover:bg-slate-50/70">
                          <td className={TABLE_CELL}><p className="font-black text-navy">{ticket.ticket_code}</p><p className="text-xs text-muted">{ticket.service.code}</p></td>
                          <td className={TABLE_CELL}><p className="font-bold">{ticket.customer_name || "Pelanggan umum"}</p><p className="text-xs text-muted">{ticket.phone || "-"}</p></td>
                          <td className={TABLE_CELL}>{ticket.service.name}</td>
                          <td className={TABLE_CELL}><p className="font-bold">{formatTime(ticket.queued_at)}</p><p className="text-xs text-muted">{formatDate(ticket.ticket_date)}</p></td>
                          <td className={TABLE_CELL}>{ticket.counter?.name ?? "-"}</td>
                          <td className={TABLE_CELL}><TicketBadge status={ticket.status} /></td>
                          <td className={TABLE_CELL}><Button type="button" variant="outline" size="sm" icon="circleInfo" onClick={() => setDetailTicket(ticket)}>Lihat detail</Button></td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
                <div className="divide-y divide-line md:hidden">
                  {tickets.items.map((ticket) => (
                    <article key={ticket.id} className="space-y-4 p-5">
                      <div className="flex items-start justify-between gap-3"><div><p className="text-xl font-black text-navy">{ticket.ticket_code}</p><p className="text-xs font-bold text-muted">{ticket.service.code} · {ticket.service.name}</p></div><TicketBadge status={ticket.status} /></div>
                      <dl className="grid grid-cols-2 gap-3 text-sm"><div><dt className="text-xs text-muted">Pelanggan</dt><dd className="font-bold">{ticket.customer_name || "Pelanggan umum"}</dd><dd className="text-xs text-muted">{ticket.phone || "-"}</dd></div><div><dt className="text-xs text-muted">Waktu</dt><dd className="font-bold">{formatTime(ticket.queued_at)}</dd></div><div><dt className="text-xs text-muted">Counter</dt><dd className="font-bold">{ticket.counter?.name ?? "-"}</dd></div></dl>
                      <Button type="button" variant="outline" size="sm" icon="circleInfo" onClick={() => setDetailTicket(ticket)} className="w-full">Lihat detail</Button>
                    </article>
                  ))}
                </div>
              </>
            ) : <EmptyState icon="ticket" title="Tiket tidak ditemukan" description="Ubah filter atau tanggal untuk melihat tiket lainnya." action={<Button type="button" variant="outline" size="sm" icon="refresh" onClick={() => void resource.reload()}>Muat ulang</Button>} />}
          </>
        ) : <EmptyState icon="ticket" title="Belum ada data tiket" description="Tiket akan tampil di sini setelah tersedia." />}
      </Card>
      {detailTicket ? <TicketDetailModal ticket={detailTicket} onClose={() => setDetailTicket(null)} /> : null}
    </div>
  );
}

type TransactionFilter = "" | "completed" | "not_transacted" | "in_progress";

function TransactionBadge({ status, outcome }: { status: TicketStatus; outcome?: string | null }) {
  if (status === "completed") {
    if (outcome === "no_transaction") return <Badge tone="danger">Tidak transaksi</Badge>;
    return <Badge tone="success">Jadi transaksi</Badge>;
  }
  if (status === "skipped" || status === "cancelled") return <Badge tone="danger">Tidak transaksi</Badge>;
  return <Badge tone="gold">Dalam proses</Badge>;
}

