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


export function ActivitySection() {
  const [branchFilter, setBranchFilter] = useState("");
  const [dateFilter, setDateFilter] = useState("");
  const [actionFilter, setActionFilter] = useState("");
  const [entityFilter, setEntityFilter] = useState("");
  const [searchInput, setSearchInput] = useState("");
  const [search, setSearch] = useState("");
  const [offset, setOffset] = useState(0);
  const branches = useRemoteData<BranchListResponse>(() => api.superadminBranches(), []);
  const logs = useRemoteData(() => api.superadminActivity({
    branch_id: branchFilter || undefined,
    date: dateFilter || undefined,
    action: actionFilter || undefined,
    entity_type: entityFilter || undefined,
    search: search || undefined,
    limit: LIST_PAGE_SIZE,
    offset,
  }), [branchFilter, dateFilter, actionFilter, entityFilter, search, offset]);
  const total = logs.data?.total ?? 0;

  const submitSearch = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setSearch(searchInput.trim());
    setOffset(0);
  };

  return (
    <div>
      <PageHeader
        eyebrow="Audit trail"
        title="Log aktivitas"
        description="Rekam jejak perubahan konfigurasi, cabang, pengguna, dan operasional."
        actions={<RefreshButton loading={logs.refreshing || branches.refreshing} onClick={() => { void logs.reload(true); void branches.reload(true); }} />}
      />
      <Card className="overflow-hidden">
        <form onSubmit={submitSearch} className="space-y-4 border-b border-line p-4 sm:p-5">
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <Field label="Cabang" htmlFor="global-activity-branch">
              <Select id="global-activity-branch" value={branchFilter} onChange={(event) => { setBranchFilter(event.target.value); setOffset(0); }} disabled={branches.loading}>
                <option value="">Semua cabang</option>
                {branches.data?.items.map((branch) => <option key={branch.id} value={String(branch.id)}>{formatBranchDisplayName(branch.name)} ({branch.code})</option>)}
              </Select>
            </Field>
            <Field label="Tanggal" htmlFor="global-activity-date">
              <Input id="global-activity-date" type="date" value={dateFilter} onChange={(event) => { setDateFilter(event.target.value); setOffset(0); }} />
            </Field>
            <Field label="Aksi" htmlFor="global-activity-action">
              <Input id="global-activity-action" value={actionFilter} onChange={(event) => { setActionFilter(event.target.value); setOffset(0); }} placeholder="Misal: branch.created" />
            </Field>
            <Field label="Entitas" htmlFor="global-activity-entity">
              <Input id="global-activity-entity" value={entityFilter} onChange={(event) => { setEntityFilter(event.target.value); setOffset(0); }} placeholder="Misal: branch, user" />
            </Field>
          </div>
          <div className="flex flex-col gap-3 sm:flex-row sm:items-end">
            <Field label="Pencarian" htmlFor="global-activity-search" className="min-w-0 flex-1">
              <div className="relative">
                <Input id="global-activity-search" value={searchInput} onChange={(event) => setSearchInput(event.target.value)} placeholder="Ringkasan, aktor, atau aksi" maxLength={120} className="!pl-11" />
                <Icon name="search" className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-muted" />
              </div>
            </Field>
            <Button type="submit" icon="search">Cari</Button>
          </div>
        </form>
        {logs.loading ? <LoadingState label="Memuat log aktivitas..." /> : logs.error ? <div className="p-6"><ErrorState error={logs.error} onRetry={() => void logs.reload()} /></div> : logs.data?.items.length ? (
          <div className="p-5 sm:p-6">
            <ol className="relative ml-3 border-l-2 border-purple-100 pl-6">
              {logs.data.items.map((activity) => <ActivityTimelineItem key={activity.id} activity={activity} />)}
            </ol>
          </div>
        ) : <EmptyState icon="clockRotate" title="Belum ada log" description="Belum ada aktivitas yang tercatat." />}
        <ListPagination offset={offset} total={total} limit={LIST_PAGE_SIZE} loading={logs.loading} onOffsetChange={setOffset} label="Paginasi log aktivitas" noun="aktivitas" />
      </Card>
    </div>
  );
}

function maskedWebhookPhone(phone: string | null): string {
  if (!phone) return "-";
  return `${"*".repeat(Math.max(0, phone.length - 4))}${phone.slice(-4)}`;
}

