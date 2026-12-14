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


function maskedWebhookPhone(phone: string | null): string {
  if (!phone) return "-";
  return `${"*".repeat(Math.max(0, phone.length - 4))}${phone.slice(-4)}`;
}


export function DialIdWebhooksSection() {
  const [offset, setOffset] = useState(0);
  const events = useRemoteData(
    () => api.superadminDialIdWebhooks({ limit: LIST_PAGE_SIZE, offset }),
    [offset],
  );
  const total = events.data?.total ?? 0;

  return (
    <div>
      <PageHeader
        eyebrow="Layanan WhatsApp"
        title="Riwayat Status WhatsApp"
        description="Catatan status pengiriman dan penerimaan pesan WhatsApp. Nomor pelanggan ditampilkan tersamarkan."
        actions={<RefreshButton loading={events.refreshing} onClick={() => void events.reload(true)} />}
      />
      <Card className="overflow-hidden">
        {events.loading ? <LoadingState label="Memuat riwayat status WhatsApp..." /> : events.error ? (
          <div className="p-6"><ErrorState error={events.error} onRetry={() => void events.reload()} /></div>
        ) : events.data?.items.length ? (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[900px]">
              <thead className="bg-slate-50">
                <tr>
                  <th className={TABLE_HEAD}>Status</th>
                  <th className={TABLE_HEAD}>Waktu</th>
                  <th className={TABLE_HEAD}>Aktivitas</th>
                  <th className={TABLE_HEAD}>Kode Referensi</th>
                  <th className={TABLE_HEAD}>Nomor pelanggan</th>
                  <th className={TABLE_HEAD}>Pesan</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {events.data.items.map((event) => <DialIdWebhookRow key={event.id} event={event} />)}
              </tbody>
            </table>
          </div>
        ) : (
          <EmptyState
            icon="clockRotate"
            title="Belum ada catatan status WhatsApp"
            description="Catatan aktivitas pengiriman pesan WhatsApp akan tampil di sini secara otomatis."
          />
        )}
        <ListPagination
          offset={offset}
          total={total}
          limit={LIST_PAGE_SIZE}
          loading={events.loading}
          onOffsetChange={setOffset}
          label="Halaman riwayat WhatsApp"
          noun="catatan"
        />
      </Card>
    </div>
  );
}

function DialIdWebhookRow({ event }: { event: DialIdWebhookEvent }) {
  return (
    <tr>
      <td className={TABLE_CELL}><Badge tone="success">Tersimpan</Badge></td>
      <td className={TABLE_CELL}><time dateTime={event.created_at} className="whitespace-nowrap text-xs font-bold">{formatDateTime(event.created_at)}</time></td>
      <td className={TABLE_CELL}><span className="font-mono text-xs">{event.event_type}</span></td>
      <td className={TABLE_CELL}><span className="font-mono text-xs">{event.message_id || event.provider_event_id}</span></td>
      <td className={TABLE_CELL}><span className="font-mono text-xs">{maskedWebhookPhone(event.customer_phone)}</span></td>
      <td className={TABLE_CELL}><p className="max-w-[280px] truncate" title={event.content || undefined}>{event.content || "-"}</p></td>
    </tr>
  );
}

