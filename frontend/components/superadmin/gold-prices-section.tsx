"use client";

import dynamic from "next/dynamic";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useState, type ChangeEvent, type FormEvent } from "react";
import { Icon } from "@/components/icon";
import { LmReiPricesCard } from "@/components/lm-rei-prices-card";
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

const GoldPrices = dynamic(
  () => import("@/components/gold-prices").then((mod) => mod.GoldPrices),
  { loading: () => <LoadingState label="Memuat harga emas..." /> },
);

export function SuperadminGoldPricesSection() {
  const branches = useRemoteData<BranchListResponse>(() => api.superadminBranches(), []);
  const [branchCode, setBranchCode] = useState("");
  const resource = useRemoteData<GoldPriceData>(() => api.prices(branchCode || undefined, !branchCode), [branchCode]);
  const prices = resource.data;

  return (
    <div className="space-y-5">
      <PageHeader
        eyebrow="Referensi nasional & cabang"
        title="Harga Emas"
        description="Pantau harga jual dan harga beli kembali dari API Harga REI."
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <Select
              aria-label="Filter wilayah cabang"
              value={branchCode}
              onChange={(event) => setBranchCode(event.target.value)}
              className="min-w-52"
            >
              <option value="">Semua Wilayah (Umum)</option>
              {(branches.data?.items ?? []).map((branch) => (
                <option key={branch.id} value={branch.code}>
                  {formatBranchDisplayName(branch.name)} ({branch.code})
                </option>
              ))}
            </Select>
            <Button variant="outline" icon="refresh" loading={resource.refreshing} onClick={() => void resource.reload(true)}>
              Segarkan
            </Button>
          </div>
        }
      />
      {resource.error && !prices ? (
        <Card className="p-6"><ErrorState error={resource.error} onRetry={() => void resource.reload()} /></Card>
      ) : resource.loading ? (
        <Card><LoadingState label="Memuat harga emas..." /></Card>
      ) : prices ? (
        <Card className="p-5 sm:p-6">
          {resource.error ? <Alert tone="danger" className="mb-4">Data terakhir masih ditampilkan. {errorMessage(resource.error)}</Alert> : null}
          <div className="mb-5 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#D5D7DC] bg-gradient-to-r from-[#ECEEF2] via-[#F5F6F8] to-[#E5E7EB] px-4 py-3.5">
            <div className="flex items-center gap-3">
              <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-[#D4AF37]/40 bg-white shadow-sm">
                <Icon name="goldBar" className="h-6 w-6" />
              </span>
              <div>
                <p className="font-black text-[#272A30]">
                  {branchCode ? `Harga Emas Cabang ${branches.data?.items.find((b) => b.code === branchCode)?.name ?? branchCode}` : "Harga Emas Seluruh Wilayah"}
                </p>
                <p className="mt-0.5 text-xs font-semibold text-[#8A6914]">Sumber: {prices.sumber || "API Harga REI"}</p>
              </div>
            </div>
            <Badge tone="gold">Diperbarui otomatis</Badge>
          </div>
          <GoldPrices data={prices} />
        </Card>
      ) : (
        <Card><EmptyState icon="goldBar" title="Harga belum tersedia" description="Data harga emas belum dapat dimuat dari API REI." /></Card>
      )}
      <LmReiPricesCard />
    </div>
  );
}

