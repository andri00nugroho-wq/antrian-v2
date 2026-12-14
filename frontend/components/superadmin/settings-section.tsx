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
import { QueueAutomationEditorCard, TvVideoEditorCard, WaTemplatesEditorCard } from "@/components/superadmin/settings-editors";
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


export function SuperadminSettingsSection() {
  const resource = useRemoteData<SuperadminWaOverview>(() => api.superadminWaOverview(), []);
  const data = resource.data;

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Pengaturan Pusat"
        title="Pengaturan & Pantauan WhatsApp"
        description="Kelola template pesan WhatsApp, video TV, otomasi antrian, dan pantau penggunaan layanan WhatsApp di seluruh cabang."
        actions={<RefreshButton loading={resource.refreshing} onClick={() => void resource.reload(true)} />}
      />

      {resource.loading && !data ? (
        <Card><LoadingState label="Memuat status dan statistik WhatsApp..." /></Card>
      ) : resource.error && !data ? (
        <Card className="p-6"><ErrorState error={resource.error} onRetry={() => void resource.reload()} /></Card>
      ) : data ? (
        <>
          <WaTemplatesEditorCard branches={data.branches} />

          <TvVideoEditorCard branches={data.branches} />

          <QueueAutomationEditorCard branches={data.branches} />

          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <StatCard
              label="Tiket via WhatsApp"
              value={data.total_wa_tickets}
              detail={`${data.total_wa_sessions} sesi QR tercatat`}
              icon="whatsapp"
              tone="brand"
            />
            <StatCard
              label="Pesan Keluar Terkirim"
              value={data.outbound_sent}
              detail={`Dari total ${data.total_outbound} pesan keluar`}
              icon="checkDouble"
              tone="blue"
            />
            <StatCard
              label="Pesan Menunggu Kirim"
              value={data.outbound_pending}
              detail="Sedang dalam antrean kirim"
              icon="clock"
              tone="gold"
            />
            <StatCard
              label="Pesan Masuk / Gagal"
              value={data.total_inbound}
              detail={`${data.outbound_failed} pesan keluar gagal`}
              icon="bell"
              tone="navy"
            />
          </div>

          {data.by_kind.length ? (
            <Card className="p-5 sm:p-6">
              <h2 className="font-black text-ink">Rincian Penggunaan per Jenis Pesan</h2>
              <p className="mt-0.5 text-xs text-muted">Distribusi pesan keluar berdasarkan kategori notifikasi.</p>
              <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                {data.by_kind.map((item) => (
                  <div key={item.kind} className="flex items-center justify-between rounded-xl border border-line bg-slate-50/60 px-4 py-3">
                    <div>
                      <p className="font-mono text-xs font-black uppercase text-ink">{item.kind}</p>
                      <p className="mt-0.5 text-[11px] font-semibold text-muted">
                        Terkirim: {item.sent} · Gagal: {item.failed}
                      </p>
                    </div>
                    <span className="rounded-lg bg-brand-soft px-2.5 py-1 text-sm font-black text-brand">{item.total}</span>
                  </div>
                ))}
              </div>
            </Card>
          ) : null}

        </>
      ) : null}
    </div>
  );
}
