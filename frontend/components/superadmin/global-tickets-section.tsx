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


export function GlobalTicketsSection() {
  const [branchFilter, setBranchFilter] = useState("");
  const [dateFilter, setDateFilter] = useState("");
  const [statusFilter, setStatusFilter] = useState<TicketStatus | "">("");
  const [serviceFilter, setServiceFilter] = useState<StandardServiceCode | "">("");
  const [searchInput, setSearchInput] = useState("");
  const [search, setSearch] = useState("");
  const [offset, setOffset] = useState(0);
  const [selectedTicket, setSelectedTicket] = useState<GlobalTicket | null>(null);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [deleteConfirm, setDeleteConfirm] = useState<
    | { mode: "single"; ticket: GlobalTicket }
    | { mode: "selected"; ids: string[] }
    | { mode: "all" }
    | null
  >(null);
  const [deleting, setDeleting] = useState(false);
  const [deleteNotice, setDeleteNotice] = useState<{ tone: "success" | "danger"; message: string } | null>(null);
  const branches = useRemoteData<BranchListResponse>(() => api.superadminBranches(), []);
  const tickets = useRemoteData(() => api.superadminTickets({
    branch_id: branchFilter || undefined,
    date: dateFilter || undefined,
    status: statusFilter || undefined,
    service_code: serviceFilter || undefined,
    search: search || undefined,
    limit: LIST_PAGE_SIZE,
    offset,
  }), [branchFilter, dateFilter, statusFilter, serviceFilter, search, offset]);
  const hasFilters = Boolean(branchFilter || dateFilter || statusFilter || serviceFilter || search);
  const total = tickets.data?.total ?? 0;
  const pageItems = tickets.data?.items ?? [];
  const selectedSet = new Set(selectedIds);
  const allOnPageSelected = pageItems.length > 0 && pageItems.every((item) => selectedSet.has(String(item.id)));

  useEffect(() => {
    setSelectedIds([]);
  }, [tickets.data]);

  useEffect(() => {
    if (!tickets.data) return;
    const lastOffset = Math.max(0, (Math.ceil(tickets.data.total / LIST_PAGE_SIZE) - 1) * LIST_PAGE_SIZE);
    if (offset > lastOffset) setOffset(lastOffset);
  }, [tickets.data, offset]);

  const resetFilters = () => {
    setBranchFilter("");
    setDateFilter("");
    setStatusFilter("");
    setServiceFilter("");
    setSearchInput("");
    setSearch("");
    setOffset(0);
  };

  const submitSearch = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setSearch(searchInput.trim());
    setOffset(0);
  };

  const toggleSelectAllOnPage = () => {
    if (allOnPageSelected) {
      setSelectedIds([]);
    } else {
      setSelectedIds(pageItems.map((item) => String(item.id)));
    }
  };

  const toggleSelectRow = (id: string) => {
    setSelectedIds((prev) => (prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]));
  };

  const executeDelete = async () => {
    if (!deleteConfirm) return;
    setDeleting(true);
    setDeleteNotice(null);
    try {
      let res: { deleted_count: number };
      if (deleteConfirm.mode === "single") {
        res = await api.superadminDeleteTicket(deleteConfirm.ticket.id);
        if (selectedTicket && String(selectedTicket.id) === String(deleteConfirm.ticket.id)) {
          setSelectedTicket(null);
        }
      } else if (deleteConfirm.mode === "selected") {
        res = await api.superadminBulkDeleteTickets({ ticket_ids: deleteConfirm.ids });
      } else {
        res = await api.superadminBulkDeleteTickets({
          delete_all: true,
          branch_id: branchFilter || undefined,
          ticket_date: dateFilter || undefined,
          status: statusFilter || undefined,
          service_code: serviceFilter || undefined,
          search: search || undefined,
        });
      }
      setDeleteConfirm(null);
      setSelectedIds([]);
      setDeleteNotice({ tone: "success", message: `${res.deleted_count} data antrian pelanggan berhasil dihapus.` });
      await tickets.reload(true);
    } catch (err) {
      setDeleteNotice({ tone: "danger", message: errorMessage(err) });
      setDeleteConfirm(null);
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div>
      <PageHeader
        eyebrow="Antrian seluruh cabang"
        title="Antrian global"
        description="Pantau dan kelola data antrian pelanggan di seluruh cabang."
        actions={<RefreshButton loading={tickets.refreshing || branches.refreshing} onClick={() => { void tickets.reload(true); void branches.reload(true); }} />}
      />
      {deleteNotice ? <div className="mb-4"><Alert tone={deleteNotice.tone}>{deleteNotice.message}</Alert></div> : null}
      {branches.error ? <div className="mb-4"><ErrorState error={branches.error} onRetry={() => void branches.reload()} /></div> : null}
      <Card className="overflow-hidden">
        <form onSubmit={submitSearch} className="space-y-4 border-b border-line p-4 sm:p-5">
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <Field label="Cabang" htmlFor="global-ticket-branch">
              <Select id="global-ticket-branch" value={branchFilter} onChange={(event) => { setBranchFilter(event.target.value); setOffset(0); }} disabled={branches.loading} aria-busy={branches.loading}>
                <option value="">Semua cabang</option>
                {branches.data?.items.map((branch) => <option key={branch.id} value={String(branch.id)}>{formatBranchDisplayName(branch.name)} ({branch.code})</option>)}
              </Select>
            </Field>
            <Field label="Tanggal" htmlFor="global-ticket-date">
              <Input id="global-ticket-date" type="date" value={dateFilter} onChange={(event) => { setDateFilter(event.target.value); setOffset(0); }} />
            </Field>
            <Field label="Status" htmlFor="global-ticket-status">
              <Select id="global-ticket-status" value={statusFilter} onChange={(event) => { setStatusFilter(event.target.value as TicketStatus | ""); setOffset(0); }}>
                <option value="">Semua status</option>
                {TICKET_STATUS_OPTIONS.map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}
              </Select>
            </Field>
            <Field label="Layanan" htmlFor="global-ticket-service">
              <Select id="global-ticket-service" value={serviceFilter} onChange={(event) => { setServiceFilter(event.target.value as StandardServiceCode | ""); setOffset(0); }}>
                <option value="">Semua layanan</option>
                {STANDARD_SERVICE_OPTIONS.map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}
              </Select>
            </Field>
          </div>
          <div className="flex flex-col gap-3 sm:flex-row sm:items-end">
            <Field label="Pencarian" htmlFor="global-ticket-search" className="min-w-0 flex-1">
              <div className="relative">
                <Input id="global-ticket-search" value={searchInput} onChange={(event) => setSearchInput(event.target.value)} placeholder="Kode tiket, nama, atau nomor telepon" maxLength={120} className="!pl-11" />
                <Icon name="search" className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-muted" />
              </div>
            </Field>
            <div className="flex gap-2">
              <Button type="submit" icon="search">Cari</Button>
              {hasFilters ? <Button type="button" variant="outline" onClick={resetFilters}>Reset</Button> : null}
            </div>
          </div>
        </form>
        {tickets.loading ? <LoadingState label="Memuat antrian global..." /> : tickets.error ? <div className="p-6"><ErrorState error={tickets.error} onRetry={() => void tickets.reload()} /></div> : tickets.data?.items.length ? (
          <>
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line bg-slate-50/60 px-4 py-3 sm:px-5">
              <div className="flex flex-wrap items-center gap-3 text-xs font-semibold text-muted">
                <label className="inline-flex cursor-pointer items-center gap-2 text-ink">
                  <input
                    type="checkbox"
                    checked={allOnPageSelected}
                    onChange={toggleSelectAllOnPage}
                    className="h-4 w-4 rounded border-line text-brand focus:ring-brand"
                  />
                  <span>Pilih semua di halaman ({pageItems.length})</span>
                </label>
                {selectedIds.length > 0 ? <Badge tone="info">{selectedIds.length} dipilih</Badge> : null}
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <Button
                  type="button"
                  size="sm"
                  variant="danger"
                  icon="trash"
                  disabled={selectedIds.length === 0 || deleting}
                  onClick={() => setDeleteConfirm({ mode: "selected", ids: selectedIds })}
                >
                  Hapus terpilih ({selectedIds.length})
                </Button>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  icon="trash"
                  disabled={total === 0 || deleting}
                  className="border-red-200 text-red-700 hover:bg-red-50"
                  onClick={() => setDeleteConfirm({ mode: "all" })}
                >
                  {hasFilters ? `Hapus semua hasil filter (${total})` : `Hapus semua (${total})`}
                </Button>
              </div>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full min-w-[900px]">
                <thead className="bg-slate-50">
                  <tr>
                    <th className="w-10 px-4 py-3 text-left">
                      <input
                        type="checkbox"
                        aria-label="Pilih semua antrian di halaman ini"
                        checked={allOnPageSelected}
                        onChange={toggleSelectAllOnPage}
                        className="h-4 w-4 rounded border-line text-brand focus:ring-brand"
                      />
                    </th>
                    <th className={TABLE_HEAD}>Tiket</th>
                    <th className={TABLE_HEAD}>Cabang</th>
                    <th className={TABLE_HEAD}>Layanan</th>
                    <th className={TABLE_HEAD}>Pelanggan</th>
                    <th className={TABLE_HEAD}>Status</th>
                    <th className={TABLE_HEAD}>Waktu</th>
                    <th className={`${TABLE_HEAD} text-right`}>Aksi</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-line">
                  {tickets.data.items.map((ticket) => {
                    const checked = selectedSet.has(String(ticket.id));
                    return (
                      <tr key={ticket.id} onClick={() => setSelectedTicket(ticket)} className={cx("cursor-pointer hover:bg-slate-50/70", checked && "bg-red-50/40")}>
                        <td className="w-10 px-4 py-3" onClick={(event) => event.stopPropagation()}>
                          <input
                            type="checkbox"
                            aria-label={`Pilih tiket ${ticket.ticket_code}`}
                            checked={checked}
                            onChange={() => toggleSelectRow(String(ticket.id))}
                            className="h-4 w-4 rounded border-line text-brand focus:ring-brand"
                          />
                        </td>
                        <td className={TABLE_CELL}><p className="font-mono font-black text-brand">{ticket.ticket_code}</p><p className="text-[11px] text-muted">{formatDate(ticket.ticket_date)}</p></td>
                        <td className={TABLE_CELL}><p className="font-bold">{formatBranchDisplayName(ticket.branch.name)}</p><p className="text-[11px] text-muted">{ticket.branch.code}</p></td>
                        <td className={TABLE_CELL}>{ticket.service.name}</td>
                        <td className={TABLE_CELL}><p className="font-bold">{ticket.customer_name || "-"}</p><p className="font-mono text-[11px] text-muted">{ticket.phone || "-"}</p></td>
                        <td className={TABLE_CELL}><TicketBadge status={ticket.status} /></td>
                        <td className={TABLE_CELL}><p className="text-xs font-bold">{formatTime(ticket.queued_at)}</p></td>
                        <td className={`${TABLE_CELL} text-right`} onClick={(event) => event.stopPropagation()}>
                          <Button
                            type="button"
                            size="sm"
                            variant="ghost"
                            icon="trash"
                            className="text-red-600 hover:bg-red-50 hover:text-red-700"
                            onClick={() => setDeleteConfirm({ mode: "single", ticket })}
                            aria-label={`Hapus tiket ${ticket.ticket_code}`}
                          >
                            Hapus
                          </Button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </>
        ) : <EmptyState icon="ticket" title="Belum ada tiket" description="Tidak ada antrian yang sesuai dengan filter." />}
        <ListPagination offset={offset} total={total} limit={LIST_PAGE_SIZE} loading={tickets.loading} onOffsetChange={setOffset} label="Paginasi antrian global" noun="tiket" />
      </Card>
      {selectedTicket ? (
        <Modal
          open
          onClose={() => setSelectedTicket(null)}
          title={`Tiket ${selectedTicket.ticket_code}`}
          description={`${selectedTicket.branch.name} · ${selectedTicket.service.name}`}
          footer={
            <>
              <Button variant="outline" onClick={() => setSelectedTicket(null)}>Tutup</Button>
              <Button variant="danger" icon="trash" onClick={() => setDeleteConfirm({ mode: "single", ticket: selectedTicket })}>Hapus Data</Button>
            </>
          }
        >
          <dl className="divide-y divide-line text-sm">
            <Detail label="Pelanggan" value={selectedTicket.customer_name || "-"} />
            <Detail label="Telepon" value={selectedTicket.phone || "-"} />
            <Detail label="Status" value={selectedTicket.status} />
            <Detail label="Waktu ambil" value={formatDateTime(selectedTicket.queued_at)} />
            <Detail label="Hasil XRF" value={selectedTicket.xrf_result || "-"} />
          </dl>
        </Modal>
      ) : null}
      <ConfirmDialog
        open={Boolean(deleteConfirm)}
        onClose={() => { if (!deleting) setDeleteConfirm(null); }}
        onConfirm={() => void executeDelete()}
        loading={deleting}
        confirmLabel={deleteConfirm?.mode === "all" ? "Ya, Hapus Semua" : "Ya, Hapus"}
        title={
          deleteConfirm?.mode === "single"
            ? `Hapus tiket ${deleteConfirm.ticket.ticket_code}?`
            : deleteConfirm?.mode === "selected"
              ? `Hapus ${deleteConfirm.ids.length} data antrian terpilih?`
              : hasFilters
                ? `Hapus semua ${total} data antrian sesuai filter?`
                : `Hapus semua ${total} data antrian pelanggan?`
        }
        description={
          deleteConfirm?.mode === "single"
            ? `Data pelanggan ${deleteConfirm.ticket.customer_name || "-"} (${deleteConfirm.ticket.phone || "-"}) untuk tiket ini akan dihapus permanen.`
            : deleteConfirm?.mode === "selected"
              ? `${deleteConfirm.ids.length} data antrian pelanggan yang diceklis akan dihapus permanen.`
              : `Seluruh ${total} data antrian pelanggan${hasFilters ? " yang cocok dengan filter saat ini" : ""} akan dihapus permanen.`
        }
      />
    </div>
  );
}

