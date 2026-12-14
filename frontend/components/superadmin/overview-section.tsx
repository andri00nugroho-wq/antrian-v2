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


export function OverviewSection({ onNavigate }: { onNavigate: (section: SuperadminSection) => void }) {
  const dashboard = useRemoteData<SuperadminDashboard>(() => api.superadminDashboard(), []);
  const branches = useRemoteData<BranchListResponse>(() => api.superadminBranches(), []);
  const [trafficOpen, setTrafficOpen] = useState(false);
  const [trafficBranch, setTrafficBranch] = useState<BranchTrafficSummary | null>(null);
  const [trafficDetail, setTrafficDetail] = useState<BranchTrafficDetail | null>(null);
  const [trafficLoading, setTrafficLoading] = useState(false);
  const [trafficError, setTrafficError] = useState<unknown>(null);

  const openTrafficDetail = async (branch: BranchTrafficSummary) => {
    setTrafficBranch(branch);
    setTrafficDetail(null);
    setTrafficError(null);
    setTrafficLoading(true);
    setTrafficOpen(true);
    try {
      const detail = await api.superadminBranchTraffic(branch.branch_id);
      setTrafficDetail(detail);
    } catch (err) {
      setTrafficError(err);
    } finally {
      setTrafficLoading(false);
    }
  };

  if (dashboard.loading && !dashboard.data) return <LoadingState label="Memuat ringkasan pusat..." />;
  if (dashboard.error && !dashboard.data) return <ErrorState error={dashboard.error} onRetry={() => void dashboard.reload()} />;

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Pusat kendali"
        title="Ringkasan jaringan cabang"
        description="Pantau seluruh cabang Raja Emas Indonesia tanpa mencampur data operasional harian."
        actions={<><RefreshButton loading={dashboard.refreshing || branches.refreshing} onClick={() => { void dashboard.reload(true); void branches.reload(true); }} /><Button icon="plus" onClick={() => onNavigate("cabang")}>Kelola cabang</Button></>}
      />
      {dashboard.data ? (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <StatCard icon="building" label="Total cabang" value={dashboard.data.branches} detail={`${dashboard.data.active_branches} cabang aktif`} tone="navy" />
          <StatCard icon="users" label="Admin & staf" value={dashboard.data.branch_admins + dashboard.data.staff} detail={`${dashboard.data.branch_admins} admin · ${dashboard.data.staff} staf`} tone="gold" />
          <StatCard icon="ticket" label="Tiket hari ini" value={dashboard.data.tickets_today} detail="Seluruh cabang" tone="brand" />
          <StatCard icon="server" label="Antrean job" value={dashboard.data.pending_jobs} detail="Menunggu diproses" tone="blue" />
        </div>
      ) : null}

      <Card className="overflow-hidden">
        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-line px-5 py-4">
          <div>
            <h2 className="font-black">Cabang paling ramai hari ini</h2>
            <p className="mt-1 text-xs text-muted">Diurutkan berdasarkan jumlah antrean aktif (menunggu, dipanggil, dilayani) dan total tiket hari ini.</p>
          </div>
          <Badge tone="warning"><Icon name="chart" />Live monitoring</Badge>
        </div>
        {dashboard.data?.busiest_branches?.length ? (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[880px]">
              <thead className="bg-slate-50">
                <tr>
                  <th className={TABLE_HEAD}>Peringkat &amp; Cabang</th>
                  <th className={TABLE_HEAD}>Antrean Aktif</th>
                  <th className={TABLE_HEAD}>Menunggu</th>
                  <th className={TABLE_HEAD}>Dipanggil / Dilayani</th>
                  <th className={TABLE_HEAD}>Selesai</th>
                  <th className={TABLE_HEAD}>Total Hari Ini</th>
                  <th className={TABLE_HEAD}>Rata Tunggu</th>
                  <th className={TABLE_HEAD}>Aksi &amp; Akses</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {dashboard.data.busiest_branches.map((item, idx) => (
                  <tr key={String(item.branch_id)} className="hover:bg-slate-50/70">
                    <td className={TABLE_CELL}>
                      <div className="flex items-center gap-3">
                        <span className={cx("flex h-8 w-8 shrink-0 items-center justify-center rounded-xl text-xs font-black", idx === 0 && item.total_today > 0 ? "bg-amber-100 text-amber-800" : "bg-slate-100 text-muted")}>
                          #{idx + 1}
                        </span>
                        <div>
                          <p className="font-extrabold">{formatBranchDisplayName(item.branch_name)}</p>
                          <p className="mt-0.5 text-[11px] font-bold text-muted">{item.branch_code}</p>
                        </div>
                      </div>
                    </td>
                    <td className={TABLE_CELL}>
                      <Badge tone={item.active_queue_count > 0 ? "warning" : "neutral"}>{item.active_queue_count} aktif</Badge>
                    </td>
                    <td className={TABLE_CELL}><span className="font-black text-ink">{item.waiting_count}</span></td>
                    <td className={TABLE_CELL}><span className="font-bold text-brand">{item.called_count + item.serving_count}</span></td>
                    <td className={TABLE_CELL}><span className="font-bold text-emerald-700">{item.completed_count}</span></td>
                    <td className={TABLE_CELL}><span className="font-black text-ink">{item.total_today}</span></td>
                    <td className={TABLE_CELL}><span className="text-xs font-bold text-muted">{item.avg_wait_minutes !== null ? `${item.avg_wait_minutes} mnt` : "-"}</span></td>
                    <td className={TABLE_CELL}>
                      <div className="flex flex-wrap gap-1.5">
                        <Button variant="primary" size="sm" icon="search" onClick={() => void openTrafficDetail(item)}>Detail</Button>
                        <ButtonLink href={`/tv?branch=${encodeURIComponent(item.branch_code)}`} target="_blank" variant="outline" size="sm" icon="desktop">TV</ButtonLink>
                        <ButtonLink href={`/kiosk?branch=${encodeURIComponent(item.branch_code)}`} target="_blank" variant="outline" size="sm" icon="qrcode">Kiosk</ButtonLink>
                        <ButtonLink href="/loket" target="_blank" variant="ghost" size="sm" icon="users">Counter</ButtonLink>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : <EmptyState icon="building" title="Belum ada data cabang" description="Data kepadatan cabang hari ini akan muncul di sini." />}
      </Card>

      <Card className="overflow-hidden">
          <div className="flex items-center justify-between gap-4 border-b border-line px-5 py-4">
            <div><h2 className="font-black">Kesiapan cabang</h2><p className="mt-1 text-xs text-muted">Status operasional, wilayah harga, serta akses TV, Kiosk, dan Counter.</p></div>
            <Badge tone="success"><Icon name="wifi" />Terhubung otomatis</Badge>
          </div>
          {branches.loading ? <LoadingState label="Memuat cabang..." /> : branches.error ? <div className="p-5"><ErrorState error={branches.error} onRetry={() => void branches.reload()} /></div> : branches.data?.items.length ? (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[680px]">
                <thead className="bg-slate-50"><tr><th className={TABLE_HEAD}>Cabang</th><th className={TABLE_HEAD}>Status</th><th className={TABLE_HEAD}>Wilayah harga</th><th className={TABLE_HEAD}>Akses Cabang</th></tr></thead>
                <tbody className="divide-y divide-line">
                  {branches.data.items.map((branch) => (
                    <tr key={branch.id} className="hover:bg-slate-50/70">
                      <td className={TABLE_CELL}><p className="font-extrabold">{formatBranchDisplayName(branch.name)}</p><p className="mt-0.5 text-[11px] font-bold text-muted">{branch.code}</p></td>
                      <td className={TABLE_CELL}><ActiveBadge active={branch.active} /></td>
                      <td className={TABLE_CELL}><p className="text-xs font-bold">{RegionLabel(branch.gold_karat_region, GOLD_REGIONS)}</p><p className="mt-1 text-[11px] text-muted">Beli: {RegionLabel(branch.gold_buyback_region, BUYBACK_REGIONS)}</p></td>
                      <td className={TABLE_CELL}><div className="flex flex-wrap gap-1.5"><ButtonLink href={`/tv?branch=${encodeURIComponent(branch.code)}`} target="_blank" variant="outline" size="sm" icon="desktop">TV</ButtonLink><ButtonLink href={`/kiosk?branch=${encodeURIComponent(branch.code)}`} target="_blank" variant="outline" size="sm" icon="qrcode">Kiosk</ButtonLink><ButtonLink href="/loket" target="_blank" variant="ghost" size="sm" icon="users">Counter</ButtonLink></div></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
        ) : <EmptyState icon="building" title="Belum ada cabang" description="Tambahkan cabang pertama untuk mulai melayani pelanggan." />}
      </Card>

      <Modal
        open={trafficOpen}
        onClose={() => setTrafficOpen(false)}
        title={trafficBranch ? `Detail Antrian — ${formatBranchDisplayName(trafficBranch.branch_name)}` : "Detail Antrian Cabang"}
        description={trafficBranch ? `Kode cabang: ${trafficBranch.branch_code} · Kondisi antrian hari ini` : undefined}
        size="lg"
      >
        {trafficLoading ? <LoadingState label="Memuat detail antrian cabang..." /> : trafficError ? <ErrorState error={trafficError} onRetry={() => trafficBranch && void openTrafficDetail(trafficBranch)} /> : trafficDetail ? (
          <div className="space-y-5">
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-5">
              <div className="rounded-xl border border-line bg-slate-50 p-3 text-center">
                <p className="text-[10px] font-extrabold uppercase tracking-wider text-muted">Menunggu</p>
                <p className="mt-1 text-xl font-black text-ink">{trafficDetail.summary.waiting_count}</p>
              </div>
              <div className="rounded-xl border border-line bg-slate-50 p-3 text-center">
                <p className="text-[10px] font-extrabold uppercase tracking-wider text-muted">Dipanggil</p>
                <p className="mt-1 text-xl font-black text-amber-600">{trafficDetail.summary.called_count}</p>
              </div>
              <div className="rounded-xl border border-line bg-slate-50 p-3 text-center">
                <p className="text-[10px] font-extrabold uppercase tracking-wider text-muted">Dilayani</p>
                <p className="mt-1 text-xl font-black text-brand">{trafficDetail.summary.serving_count}</p>
              </div>
              <div className="rounded-xl border border-line bg-slate-50 p-3 text-center">
                <p className="text-[10px] font-extrabold uppercase tracking-wider text-muted">Selesai</p>
                <p className="mt-1 text-xl font-black text-emerald-700">{trafficDetail.summary.completed_count}</p>
              </div>
              <div className="rounded-xl border border-line bg-slate-50 p-3 text-center">
                <p className="text-[10px] font-extrabold uppercase tracking-wider text-muted">Rata Tunggu</p>
                <p className="mt-1 text-xl font-black text-ink">{trafficDetail.summary.avg_wait_minutes !== null ? `${trafficDetail.summary.avg_wait_minutes}m` : "-"}</p>
              </div>
            </div>

            <div className="flex flex-wrap gap-2">
              <ButtonLink href={`/tv?branch=${encodeURIComponent(trafficDetail.summary.branch_code)}`} target="_blank" variant="outline" size="sm" icon="desktop">Buka TV Cabang</ButtonLink>
              <ButtonLink href={`/kiosk?branch=${encodeURIComponent(trafficDetail.summary.branch_code)}`} target="_blank" variant="outline" size="sm" icon="qrcode">Buka Kiosk Cabang</ButtonLink>
              <ButtonLink href="/loket" target="_blank" variant="outline" size="sm" icon="users">Buka Counter</ButtonLink>
              <Button type="button" variant="ghost" size="sm" icon="refresh" onClick={() => trafficBranch && void openTrafficDetail(trafficBranch)}>Segarkan</Button>
            </div>

            <div>
              <h3 className="text-sm font-black text-ink">Rincian per Layanan</h3>
              <div className="mt-2 overflow-x-auto rounded-xl border border-line">
                <table className="w-full text-sm">
                  <thead className="bg-slate-50">
                    <tr>
                      <th className={TABLE_HEAD}>Layanan</th>
                      <th className={TABLE_HEAD}>Menunggu</th>
                      <th className={TABLE_HEAD}>Dipanggil</th>
                      <th className={TABLE_HEAD}>Dilayani</th>
                      <th className={TABLE_HEAD}>Selesai</th>
                      <th className={TABLE_HEAD}>Total</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-line">
                    {trafficDetail.services.map((svc) => (
                      <tr key={String(svc.service_id)}>
                        <td className={TABLE_CELL}><span className="font-extrabold">{svc.service_code}</span> — {svc.service_name}</td>
                        <td className={TABLE_CELL}>{svc.waiting_count}</td>
                        <td className={TABLE_CELL}>{svc.called_count}</td>
                        <td className={TABLE_CELL}>{svc.serving_count}</td>
                        <td className={TABLE_CELL}>{svc.completed_count}</td>
                        <td className={TABLE_CELL}><strong>{svc.total_today}</strong></td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>

            <div>
              <h3 className="text-sm font-black text-ink">Antrean Aktif Saat Ini ({trafficDetail.active_tickets.length})</h3>
              {trafficDetail.active_tickets.length ? (
                <div className="mt-2 max-h-64 overflow-y-auto rounded-xl border border-line">
                  <table className="w-full text-sm">
                    <thead className="bg-slate-50">
                      <tr>
                        <th className={TABLE_HEAD}>Nomor</th>
                        <th className={TABLE_HEAD}>Status</th>
                        <th className={TABLE_HEAD}>Pelanggan</th>
                        <th className={TABLE_HEAD}>Layanan</th>
                        <th className={TABLE_HEAD}>Counter</th>
                        <th className={TABLE_HEAD}>Ambil</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-line">
                      {trafficDetail.active_tickets.map((t) => (
                        <tr key={String(t.id)}>
                          <td className={TABLE_CELL}><strong>{t.ticket_code}</strong></td>
                          <td className={TABLE_CELL}><TicketBadge status={t.status} /></td>
                          <td className={TABLE_CELL}>{t.customer_name || "Umum"}</td>
                          <td className={TABLE_CELL}>{t.service_code}</td>
                          <td className={TABLE_CELL}>{t.counter_name || "-"}</td>
                          <td className={TABLE_CELL}>{formatTime(t.queued_at)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              ) : <p className="mt-2 text-xs text-muted">Tidak ada tiket yang sedang menunggu atau dilayani saat ini.</p>}
            </div>
          </div>
        ) : null}
      </Modal>
    </div>
  );
}

