"use client";

import { useCallback, useEffect, useState } from "react";
import {
  Alert,
  Badge,
  Button,
  Card,
  ConfirmDialog,
  EmptyState,
  ErrorState,
  Field,
  Input,
  LoadingState,
  Modal,
  Select,
} from "@/components/ui";
import { LIST_PAGE_SIZE, ListPagination, TABLE_CELL, TABLE_HEAD } from "@/components/superadmin/superadmin-shell";
import { api } from "@/lib/api";
import { errorMessage, formatDateTime } from "@/lib/format";
import type { Branch, CustomerListResponse } from "@/lib/types";

type CustomerRow = CustomerListResponse["items"][number];

export function KioskCustomersSection() {
  const [branches, setBranches] = useState<Branch[]>([]);
  const [data, setData] = useState<CustomerListResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<{ tone: "success" | "danger"; message: string } | null>(null);

  const [branchId, setBranchId] = useState("");
  const [outcome, setOutcome] = useState("");
  const [search, setSearch] = useState("");
  const [offset, setOffset] = useState(0);

  const [selectedKeys, setSelectedKeys] = useState<string[]>([]);
  const [deleting, setDeleting] = useState(false);
  const [detailItem, setDetailItem] = useState<CustomerRow | null>(null);
  const [confirmDelete, setConfirmDelete] = useState<
    | null
    | { mode: "single"; item: CustomerRow }
    | { mode: "selected"; keys: string[] }
    | { mode: "all" }
  >(null);

  const rowKey = (item: CustomerRow) =>
    `${item.branch_id}::${item.phone ?? ""}::${item.customer_name ?? ""}`;

  const loadAll = useCallback(async (nextOffset = offset, isRefresh = false) => {
    if (isRefresh) setRefreshing(true);
    else setLoading(true);
    setError(null);
    try {
      const [branchList, cust] = await Promise.all([
        branches.length ? Promise.resolve({ items: branches }) : api.superadminBranches(),
        api.superadminCustomers({
          branch_id: branchId || undefined,
          search: search.trim() || undefined,
          transaction_outcome: outcome || undefined,
          limit: LIST_PAGE_SIZE,
          offset: nextOffset,
        }),
      ]);
      if (!branches.length) setBranches(branchList.items);
      setData(cust);
      setSelectedKeys([]);
    } catch (failure) {
      setError(errorMessage(failure));
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [branchId, branches, offset, outcome, search]);

  useEffect(() => {
    void loadAll(offset);
  }, [loadAll, offset]);

  const items = data?.items ?? [];
  const selectedSet = new Set(selectedKeys);
  const allSelected = items.length > 0 && items.every((item) => selectedSet.has(rowKey(item)));

  const toggleSelectAll = () => {
    if (allSelected) setSelectedKeys([]);
    else setSelectedKeys(items.map(rowKey));
  };

  const toggleSelect = (key: string) => {
    setSelectedKeys((prev) => (prev.includes(key) ? prev.filter((k) => k !== key) : [...prev, key]));
  };

  const executeDelete = async () => {
    if (!confirmDelete) return;
    setDeleting(true);
    setNotice(null);
    try {
      let res: { deleted_count: number };
      if (confirmDelete.mode === "single") {
        res = await api.superadminBulkDeleteCustomers({
          customers: [{
            branch_id: confirmDelete.item.branch_id,
            phone: confirmDelete.item.phone,
            customer_name: confirmDelete.item.customer_name,
          }],
        });
      } else if (confirmDelete.mode === "selected") {
        const targets = items
          .filter((item) => confirmDelete.keys.includes(rowKey(item)))
          .map((item) => ({
            branch_id: item.branch_id,
            phone: item.phone,
            customer_name: item.customer_name,
          }));
        res = await api.superadminBulkDeleteCustomers({ customers: targets });
      } else {
        res = await api.superadminBulkDeleteCustomers({
          delete_all: true,
          branch_id: branchId || undefined,
          search: search.trim() || undefined,
          transaction_outcome: outcome || undefined,
        });
      }
      setConfirmDelete(null);
      setNotice({ tone: "success", message: `Berhasil menghapus ${res.deleted_count} riwayat tiket pelanggan.` });
      await loadAll(0, true);
      setOffset(0);
    } catch (failure) {
      setNotice({ tone: "danger", message: errorMessage(failure) });
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h2 className="text-xl font-semibold tracking-tight text-ink">Pelanggan Kiosk</h2>
          <p className="mt-1 text-sm text-muted">
            Data pelanggan yang pernah mengambil nomor antrian melalui Kiosk atau WhatsApp di seluruh cabang.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button
            type="button"
            variant="danger"
            size="sm"
            icon="trash"
            disabled={selectedKeys.length === 0 || deleting}
            onClick={() => setConfirmDelete({ mode: "selected", keys: selectedKeys })}
          >
            Hapus terpilih ({selectedKeys.length})
          </Button>
          <Button
            type="button"
            variant="outline"
            size="sm"
            icon="trash"
            disabled={!data?.total || deleting}
            className="border-red-200 text-red-700 hover:bg-red-50"
            onClick={() => setConfirmDelete({ mode: "all" })}
          >
            Hapus semua ({data?.total ?? 0})
          </Button>
          <Button
            type="button"
            variant="outline"
            size="sm"
            icon="refresh"
            loading={refreshing}
            onClick={() => void loadAll(offset, true)}
          >
            Segarkan
          </Button>
        </div>
      </div>

      {notice ? <Alert tone={notice.tone}>{notice.message}</Alert> : null}

      <Card className="p-5">
        <div className="grid gap-3 md:grid-cols-[220px_220px_minmax(0,1fr)_auto] md:items-end">
          <Field label="Cabang" htmlFor="kiosk-customer-branch">
            <Select
              id="kiosk-customer-branch"
              value={branchId}
              onChange={(event) => {
                setBranchId(event.target.value);
                setOffset(0);
              }}
            >
              <option value="">Semua cabang</option>
              {branches.map((b) => (
                <option key={b.id} value={b.id}>{b.name}</option>
              ))}
            </Select>
          </Field>
          <Field label="Hasil transaksi" htmlFor="kiosk-customer-outcome">
            <Select
              id="kiosk-customer-outcome"
              value={outcome}
              onChange={(event) => {
                setOutcome(event.target.value);
                setOffset(0);
              }}
            >
              <option value="">Semua hasil</option>
              <option value="transacted">Bertransaksi</option>
              <option value="no_transaction">Tidak bertransaksi</option>
            </Select>
          </Field>
          <Field label="Cari pelanggan" htmlFor="kiosk-customer-search">
            <Input
              id="kiosk-customer-search"
              value={search}
              onChange={(event) => {
                setSearch(event.target.value);
                setOffset(0);
              }}
              placeholder="Cari nama atau nomor HP/WA..."
            />
          </Field>
          <div className="flex items-center justify-between gap-3 rounded-xl border border-line bg-surface-soft px-4 py-2.5 text-xs">
            <span className="font-medium text-muted">Total</span>
            <span className="text-base font-bold text-ink">{data?.total ?? 0}</span>
          </div>
        </div>
      </Card>

      {loading ? (
        <Card>
          <LoadingState label="Memuat data pelanggan kiosk..." />
        </Card>
      ) : error ? (
        <Card className="p-6">
          <ErrorState error={error} onRetry={() => void loadAll(offset)} />
        </Card>
      ) : items.length === 0 ? (
        <Card className="p-6">
          <EmptyState
            icon="users"
            title="Belum ada pelanggan kiosk"
            description="Pelanggan yang mengambil nomor antrian melalui Kiosk atau WhatsApp akan muncul di sini."
          />
        </Card>
      ) : (
        <Card className="overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[900px] border-collapse text-left">
              <thead>
                <tr className="border-b border-line bg-slate-50/70">
                  <th className="w-10 px-4 py-3 text-left">
                    <input
                      type="checkbox"
                      aria-label="Pilih semua pelanggan di halaman ini"
                      checked={allSelected}
                      onChange={toggleSelectAll}
                      className="h-4 w-4 rounded border-line text-brand focus:ring-brand"
                    />
                  </th>
                  <th className={TABLE_HEAD}>Pelanggan</th>
                  <th className={TABLE_HEAD}>Cabang</th>
                  <th className={TABLE_HEAD}>Kunjungan</th>
                  <th className={TABLE_HEAD}>Transaksi</th>
                  <th className={TABLE_HEAD}>Terakhir</th>
                  <th className={TABLE_HEAD}>Hasil</th>
                  <th className={`${TABLE_HEAD} text-right`}>Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line bg-white">
                {items.map((item) => {
                  const key = rowKey(item);
                  return (
                    <tr key={key} className="hover:bg-slate-50/60">
                      <td className="px-4 py-3">
                        <input
                          type="checkbox"
                          aria-label={`Pilih ${item.customer_name || item.phone || "pelanggan"}`}
                          checked={selectedSet.has(key)}
                          onChange={() => toggleSelect(key)}
                          className="h-4 w-4 rounded border-line text-brand focus:ring-brand"
                        />
                      </td>
                      <td className={TABLE_CELL}>
                        <p className="font-bold text-ink">{item.customer_name || "-"}</p>
                        <p className="font-mono text-xs text-muted">{item.phone || "-"}</p>
                      </td>
                      <td className={TABLE_CELL}>
                        <p className="font-semibold text-ink">{item.branch_name}</p>
                        <p className="text-xs text-muted">{item.branch_code}</p>
                      </td>
                      <td className={TABLE_CELL}>
                        <span className="font-semibold text-ink">{item.total_visits}x</span>
                        {item.last_service_name ? (
                          <p className="text-xs text-muted">{item.last_service_name}</p>
                        ) : null}
                      </td>
                      <td className={TABLE_CELL}>
                        <span className="text-xs font-semibold text-emerald-700">{item.transacted_count} transaksi</span>
                        {item.no_transaction_count > 0 ? (
                          <p className="text-xs text-muted">{item.no_transaction_count} tidak transaksi</p>
                        ) : null}
                      </td>
                      <td className={TABLE_CELL}>
                        <p className="text-xs text-ink">{item.last_visit_at ? formatDateTime(item.last_visit_at) : "-"}</p>
                        <p className="font-mono text-xs text-muted">{item.last_ticket_code || "-"}</p>
                      </td>
                      <td className={TABLE_CELL}>
                        <Badge tone={item.last_transaction_outcome === "transacted" ? "success" : "neutral"}>
                          {item.last_transaction_outcome === "transacted" ? "Transaksi" : "Belum/Batal"}
                        </Badge>
                      </td>
                      <td className={`${TABLE_CELL} text-right`}>
                        <div className="inline-flex items-center justify-end gap-2">
                          <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            onClick={() => setDetailItem(item)}
                          >
                            Detail
                          </Button>
                          <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            icon="trash"
                            disabled={deleting}
                            onClick={() => setConfirmDelete({ mode: "single", item })}
                          >
                            Hapus
                          </Button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          <ListPagination
            offset={offset}
            total={data?.total ?? 0}
            limit={LIST_PAGE_SIZE}
            loading={refreshing}
            onOffsetChange={(next) => setOffset(next)}
            label="Paginasi pelanggan kiosk"
            noun="pelanggan"
          />
        </Card>
      )}

      <ConfirmDialog
        open={Boolean(confirmDelete)}
        title="Hapus Data Pelanggan Kiosk"
        description={
          confirmDelete?.mode === "all"
            ? "Semua tiket dari pelanggan yang sesuai filter saat ini akan dihapus permanen. Lanjutkan?"
            : confirmDelete?.mode === "selected"
              ? `Hapus ${confirmDelete.keys.length} pelanggan terpilih beserta riwayat tiketnya?`
              : `Hapus riwayat tiket untuk ${confirmDelete?.item.customer_name || confirmDelete?.item.phone || "pelanggan ini"}?`
        }
        confirmLabel="Ya, Hapus"
        loading={deleting}
        onClose={() => setConfirmDelete(null)}
        onConfirm={() => void executeDelete()}
      />

      <Modal
        open={Boolean(detailItem)}
        title="Detail Pelanggan"
        description={detailItem ? `${detailItem.branch_name} (${detailItem.branch_code})` : undefined}
        onClose={() => setDetailItem(null)}
      >
        {detailItem ? (
          <div className="space-y-4 text-sm">
            <div className="grid gap-3 rounded-xl border border-line bg-slate-50/70 p-4 sm:grid-cols-2">
              <div>
                <p className="text-xs font-bold text-muted">Nama Pelanggan</p>
                <p className="mt-0.5 font-semibold text-ink">{detailItem.customer_name || "Pelanggan umum"}</p>
              </div>
              <div>
                <p className="text-xs font-bold text-muted">No. WhatsApp / HP</p>
                <p className="mt-0.5 font-mono font-semibold text-ink">{detailItem.phone || "-"}</p>
              </div>
              <div>
                <p className="text-xs font-bold text-muted">Tiket Terakhir</p>
                <p className="mt-0.5 font-mono font-semibold text-ink">
                  {detailItem.last_ticket_code || "-"} · {detailItem.last_service_name || "-"}
                </p>
              </div>
              <div>
                <p className="text-xs font-bold text-muted">Kunjungan Terakhir</p>
                <p className="mt-0.5 text-ink">{formatDateTime(detailItem.last_visit_at)}</p>
              </div>
              <div>
                <p className="text-xs font-bold text-muted">Total Kunjungan</p>
                <p className="mt-0.5 text-ink">
                  {detailItem.total_visits} kunjungan ({detailItem.transacted_count} transaksi)
                </p>
              </div>
              <div>
                <p className="text-xs font-bold text-muted">Hasil XRF</p>
                <p className="mt-0.5 text-ink">{detailItem.last_xrf_result || "-"}</p>
              </div>
            </div>
          </div>
        ) : null}
      </Modal>
    </div>
  );
}
