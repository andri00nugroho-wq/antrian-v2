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


export function DashboardSection({ branch }: { branch: User["branch"] }) {
  const [date, setDate] = useState(businessDateInputValue);
  const resource = useRemoteData<AdminDashboard>(() => api.adminDashboard(date), [date]);
  const dashboard = resource.data;
  const maxBusy = Math.max(1, ...(dashboard?.busy_hours.items.map((item) => item.count) ?? []));
  const branchCode = branch?.code ?? dashboard?.branch.code;

  return (
    <div>
      <section className="relative mb-5 overflow-hidden rounded-3xl border border-white/80 bg-white/80 p-6 text-[#0f052c] shadow-[0_18px_42px_-24px_rgba(55,31,118,0.28)] backdrop-blur-xl sm:p-8">
        <div className="absolute -right-20 -top-24 h-72 w-72 rounded-full bg-[#e1c162]/20 blur-3xl" />
        <div className="absolute bottom-0 right-1/4 h-32 w-32 rounded-full bg-[#371f76]/10 blur-2xl" />
        <div className="relative flex flex-col justify-between gap-6 lg:flex-row lg:items-end">
          <div>
            <p className="text-[10px] font-extrabold uppercase tracking-[0.2em] text-[#966e0e]">Operasional cabang</p>
            <h1 className="mt-2 text-2xl font-black tracking-tight text-[#371f76] sm:text-3xl">{branch?.name ?? dashboard?.branch.name ?? "Ringkasan antrian"}</h1>
            <p className="mt-2 max-w-xl text-sm leading-relaxed text-[#525252]">Pantau antrean, layanan, booking, dan status WhatsApp cabang Anda.</p>
            <div className="mt-4 flex flex-wrap gap-2"><Badge tone="gold">{branchCode ?? "PUSAT"}</Badge><Badge tone="success"><Icon name="shield" />Khusus cabang ini</Badge></div>
          </div>
          <div className="flex flex-wrap gap-2"><ButtonLink href="/loket" target="_blank" variant="outline" icon="desktop" className="border-[#d9d6e4] bg-white/90 text-[#371f76] hover:bg-[#f6f6ff]">Buka loket</ButtonLink><ButtonLink href={branchCode ? `/tv?branch=${encodeURIComponent(branchCode)}` : "/tv"} target="_blank" variant="gold" icon="desktop">Buka TV cabang</ButtonLink><ButtonLink href={branchCode ? `/kiosk?branch=${encodeURIComponent(branchCode)}` : "/kiosk"} target="_blank" variant="outline" icon="qrcode" className="border-[#d9d6e4] bg-white/90 text-[#371f76] hover:bg-[#f6f6ff]">Buka kiosk</ButtonLink><Button variant="ghost" size="icon" icon="refresh" loading={resource.refreshing} onClick={() => void resource.reload(true)} aria-label="Segarkan ringkasan" className="text-[#371f76] hover:bg-[#f6f6ff]" /></div>
        </div>
      </section>
      <Card className="mb-5 p-4 sm:p-5">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
          <Field label="Tanggal laporan" htmlFor="dashboard-date" className="sm:max-w-56">
            <Input id="dashboard-date" type="date" value={date} onChange={(event) => setDate(event.target.value)} required />
          </Field>
          <p className="text-xs font-semibold text-muted">Menampilkan rekap antrean sesuai tanggal yang dipilih.</p>
        </div>
      </Card>
      {resource.error && !dashboard ? <Card className="p-6"><ErrorState error={resource.error} onRetry={() => void resource.reload()} /></Card> : resource.loading ? <Card><LoadingState label="Memuat ringkasan..." /></Card> : dashboard ? (
        <>
          {resource.error ? <Alert tone="danger" className="mb-4">Data terakhir masih ditampilkan. {errorMessage(resource.error)}</Alert> : null}
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <StatCard icon="ticket" label="Total tiket" value={dashboard.daily.totals.total} detail={formatDate(dashboard.daily.date)} />
            <StatCard icon="circleCheck" label="Selesai" value={dashboard.daily.totals.completed} detail={`${dashboard.daily.totals.cancelled} dibatalkan`} tone="blue" />
            <StatCard icon="users" label="Menunggu" value={dashboard.active_waiting} detail="Antrian aktif" tone="gold" />
            <StatCard icon="headset" label="Dilayani" value={dashboard.active_serving} detail="Sedang berlangsung" tone="navy" />
          </div>
          <div className="mt-5 grid items-start gap-5 2xl:grid-cols-[minmax(0,1.65fr)_minmax(320px,0.75fr)]">
            <Card className="overflow-hidden">
              <div className="border-b border-line px-5 py-4 sm:px-6">
                <h2 className="font-black text-ink">Laporan harian per layanan</h2>
                <p className="mt-1 text-xs text-muted">Rata-rata durasi hanya menghitung tiket yang telah selesai.</p>
              </div>
              {dashboard.daily.items.length ? (
                <div className="overflow-x-auto">
                  <table className="w-full min-w-[680px] border-collapse">
                    <caption className="sr-only">Laporan tiket harian per layanan</caption>
                    <thead className="bg-slate-50"><tr>{["Layanan", "Total", "Menunggu", "Dipanggil", "Dilayani", "Selesai", "Dilewati", "Batal", "Rata-rata"].map((label) => <th key={label} scope="col" className={TABLE_HEAD}>{label}</th>)}</tr></thead>
                    <tbody className="divide-y divide-line">
                      {dashboard.daily.items.map((item) => (
                        <tr key={item.service_id} className="hover:bg-slate-50/70">
                          <td className={TABLE_CELL}><p className="font-extrabold">{item.service_name}</p><p className="text-xs font-bold text-muted">{item.service_code}</p></td>
                          <td className={cx(TABLE_CELL, "font-black")}>{item.total}</td>
                          <td className={TABLE_CELL}>{item.waiting}</td>
                          <td className={TABLE_CELL}>{item.called}</td>
                          <td className={TABLE_CELL}>{item.serving}</td>
                          <td className={cx(TABLE_CELL, "font-bold text-emerald-700")}>{item.completed}</td>
                          <td className={TABLE_CELL}>{item.skipped}</td>
                          <td className={TABLE_CELL}>{item.cancelled}</td>
                          <td className={TABLE_CELL}>{Math.round(item.average_duration_minutes)} mnt</td>
                        </tr>
                      ))}
                    </tbody>
                    <tfoot className="bg-slate-50"><tr><th scope="row" className={cx(TABLE_CELL, "font-black")}>Total</th><td className={cx(TABLE_CELL, "font-black")}>{dashboard.daily.totals.total}</td><td className={TABLE_CELL}>-</td><td className={TABLE_CELL}>-</td><td className={TABLE_CELL}>-</td><td className={cx(TABLE_CELL, "font-black text-emerald-700")}>{dashboard.daily.totals.completed}</td><td className={TABLE_CELL}>-</td><td className={TABLE_CELL}>{dashboard.daily.totals.cancelled}</td><td className={TABLE_CELL}>{Math.round(dashboard.daily.totals.average_duration_minutes)} mnt</td></tr></tfoot>
                  </table>
                </div>
              ) : <EmptyState icon="chart" title="Belum ada laporan" description="Tidak ada tiket yang tercatat pada tanggal ini." />}
            </Card>
            <Card className="p-5 sm:p-6">
              <div className="flex items-start justify-between gap-3">
                <div><h2 className="font-black text-ink">Jam tersibuk</h2><p className="mt-1 text-xs text-muted">Jumlah tiket berdasarkan waktu ambil.</p></div>
                <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-blue-50 text-blue-600"><Icon name="clock" size="lg" /></span>
              </div>
              {dashboard.busy_hours.items.length ? (
                <div className="mt-6 space-y-4">
                  {dashboard.busy_hours.items.map((item) => (
                    <div key={item.hour} className="grid grid-cols-[54px_minmax(0,1fr)_28px] items-center gap-3">
                      <span className="text-xs font-extrabold text-muted">{String(item.hour).padStart(2, "0")}:00</span>
                      <div className="h-3 overflow-hidden rounded-full bg-slate-100" role="img" aria-label={`Pukul ${item.hour}: ${item.count} tiket`}>
                        <div className="h-full rounded-full bg-gradient-to-r from-brand to-blue transition-[width]" style={{ width: `${item.count ? Math.max(4, (item.count / maxBusy) * 100) : 0}%` }} />
                      </div>
                      <span className="text-right text-xs font-black text-ink">{item.count}</span>
                    </div>
                  ))}
                </div>
              ) : <EmptyState icon="clock" title="Belum ada data jam" description="Grafik akan muncul setelah ada tiket pada tanggal ini." />}
            </Card>
          </div>
        </>
      ) : <Card><EmptyState icon="chart" title="Ringkasan belum tersedia" description="Belum ada data yang dapat ditampilkan." /></Card>}
    </div>
  );
}

