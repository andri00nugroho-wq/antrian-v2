"use client";

import { useCallback, useEffect, useState } from "react";
import { Alert, Badge, Button, Card, EmptyState, ErrorState, Field, Input, LoadingState, Select } from "@/components/ui";
import { LIST_PAGE_SIZE } from "@/components/superadmin/superadmin-shell";
import { api } from "@/lib/api";
import { errorMessage, formatDateTime } from "@/lib/format";
import type { CrmCustomerListResponse } from "@/lib/types";

export function CrmCustomersSection() {
  const [data, setData] = useState<CrmCustomerListResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [search, setSearch] = useState("");
  const [reviewedFilter, setReviewedFilter] = useState<"all" | "yes" | "no">("all");
  const [page, setPage] = useState(0);

  const loadData = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const reviewed =
        reviewedFilter === "yes" ? true : reviewedFilter === "no" ? false : undefined;
      const result = await api.superadminCrmCustomers({
        search: search.trim() || undefined,
        reviewed,
        limit: LIST_PAGE_SIZE,
        offset: page * LIST_PAGE_SIZE,
      });
      setData(result);
    } catch (failure) {
      setError(errorMessage(failure));
    } finally {
      setLoading(false);
    }
  }, [page, reviewedFilter, search]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const syncStatus = data?.sync_status;
  const totalPages = data ? Math.max(1, Math.ceil(data.total / LIST_PAGE_SIZE)) : 1;

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h2 className="text-xl font-semibold tracking-tight text-ink">Customer CRM</h2>
          <p className="mt-1 text-sm text-muted">
            Data customer resmi dari RajaEmas CRM yang tersimpan otomatis di PostgreSQL dan dipakai untuk deteksi pelanggan di Kiosk.
          </p>
        </div>
        {syncStatus ? (
          <div className="flex flex-wrap items-center gap-2">
            <Badge tone={syncStatus.enabled && syncStatus.configured ? "success" : "warning"}>
              {syncStatus.enabled && syncStatus.configured
                ? `Auto-sync aktif · tiap ${Math.round(syncStatus.interval_seconds / 60)} menit`
                : "Auto-sync nonaktif (.env CRM belum aktif)"}
            </Badge>
            {syncStatus.last_synced_at ? (
              <span className="rounded-full border border-line bg-white px-3 py-1 text-xs font-medium text-muted">
                Terakhir sync: {formatDateTime(syncStatus.last_synced_at)}
              </span>
            ) : null}
          </div>
        ) : null}
      </div>

      {syncStatus?.last_error ? (
        <Alert tone="warning" title="Catatan Sinkronisasi Otomatis">
          {syncStatus.last_error}
        </Alert>
      ) : null}

      <Card className="p-5">
        <div className="grid gap-3 md:grid-cols-[minmax(0,1fr)_220px_auto] md:items-end">
          <Field label="Cari customer" htmlFor="crm-customer-search">
            <Input
              id="crm-customer-search"
              value={search}
              onChange={(event) => {
                setSearch(event.target.value);
                setPage(0);
              }}
              placeholder="Cari nama, nomor HP, atau email..."
            />
          </Field>
          <Field label="Review Google Maps" htmlFor="crm-customer-reviewed">
            <Select
              id="crm-customer-reviewed"
              value={reviewedFilter}
              onChange={(event) => {
                setReviewedFilter(event.target.value as "all" | "yes" | "no");
                setPage(0);
              }}
            >
              <option value="all">Semua status</option>
              <option value="yes">Sudah review</option>
              <option value="no">Belum review</option>
            </Select>
          </Field>
          <div className="flex items-center justify-between gap-3 rounded-xl border border-line bg-surface-soft px-4 py-2.5 text-xs">
            <span className="font-medium text-muted">Tersimpan di DB</span>
            <span className="text-base font-bold text-ink">{data?.total ?? 0}</span>
          </div>
        </div>
      </Card>

      {loading ? (
        <Card>
          <LoadingState label="Memuat data customer CRM..." />
        </Card>
      ) : error ? (
        <Card className="p-6">
          <ErrorState error={error} onRetry={() => void loadData()} />
        </Card>
      ) : !data || data.items.length === 0 ? (
        <Card className="p-6">
          <EmptyState
            icon="users"
            title="Belum ada data customer CRM"
            description="Data customer akan masuk secara otomatis setelah CRM API diaktifkan di konfigurasi server."
          />
        </Card>
      ) : (
        <Card className="overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[780px] border-collapse text-left text-sm">
              <thead>
                <tr className="border-b border-line bg-surface-soft text-xs font-semibold text-muted">
                  <th className="px-4 py-3">ID CRM</th>
                  <th className="px-4 py-3">Nama</th>
                  <th className="px-4 py-3">No. HP</th>
                  <th className="px-4 py-3">Email</th>
                  <th className="px-4 py-3">Gender</th>
                  <th className="px-4 py-3">Google Maps</th>
                  <th className="px-4 py-3">Terdaftar CRM</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line bg-white">
                {data.items.map((item) => (
                  <tr key={item.id} className="hover:bg-surface-soft/50">
                    <td className="px-4 py-3 font-mono text-xs text-muted">#{item.crm_id}</td>
                    <td className="px-4 py-3 font-medium text-ink">{item.name}</td>
                    <td className="px-4 py-3 font-mono text-xs text-ink">{item.phone || "-"}</td>
                    <td className="px-4 py-3 text-xs text-muted">{item.email || "-"}</td>
                    <td className="px-4 py-3 text-xs text-muted">{item.gender || "-"}</td>
                    <td className="px-4 py-3">
                      <Badge tone={item.is_google_maps_reviewed ? "success" : "neutral"}>
                        {item.is_google_maps_reviewed ? "Sudah review" : "Belum"}
                      </Badge>
                    </td>
                    <td className="px-4 py-3 text-xs text-muted">
                      {item.crm_created_at ? formatDateTime(item.crm_created_at) : "-"}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-line bg-white px-4 py-3 text-xs text-muted">
            <span>
              Halaman {page + 1} dari {totalPages} · Total {data.total} customer
              {syncStatus?.total_remote != null ? ` (CRM: ${syncStatus.total_remote})` : ""}
            </span>
            <div className="flex items-center gap-2">
              <Button
                variant="outline"
                size="sm"
                disabled={page === 0}
                onClick={() => setPage((p) => Math.max(0, p - 1))}
              >
                Sebelumnya
              </Button>
              <Button
                variant="outline"
                size="sm"
                disabled={page + 1 >= totalPages}
                onClick={() => setPage((p) => p + 1)}
              >
                Berikutnya
              </Button>
            </div>
          </div>
        </Card>
      )}
    </div>
  );
}
