"use client";

import { useCallback, useEffect, useState } from "react";
import { Icon } from "@/components/icon";
import { Alert, Badge, Button, Card, EmptyState, LoadingState, cx } from "@/components/ui";
import { api } from "@/lib/api";
import { errorMessage, formatDateTime } from "@/lib/format";
import type { LmReiPriceList } from "@/lib/types";

export function LmReiPricesCard({ refreshSignal }: { refreshSignal?: number }) {
  const [data, setData] = useState<LmReiPriceList | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<unknown>(null);

  const load = useCallback(async (force = false) => {
    if (force) setRefreshing(true);
    else setLoading(true);
    setError(null);
    try {
      const result = await api.lmReiPrices(force);
      setData(result);
    } catch (loadError) {
      setError(loadError);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    void load(false);
  }, [load, refreshSignal]);

  return (
    <Card className="p-5 sm:p-6">
      <div className="mb-5 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#ead48e] bg-gradient-to-r from-[#fbf7ec] via-[#f6efd9] to-[#fbf7ec] px-4 py-3.5">
        <div className="flex items-center gap-3">
          <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-[#d4af37]/40 bg-white shadow-sm">
            <Icon name="goldBar" className="h-6 w-6" />
          </span>
          <div>
            <p className="font-black text-[#272A30]">Harga LM Raja Emas Indonesia</p>
            <p className="mt-0.5 text-xs font-semibold text-[#8A6914]">
              {data?.updated_at ? `Diperbarui: ${formatDateTime(data.updated_at)}` : "Sinkronisasi otomatis dari Google Sheet REI"}
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <Badge tone="gold">{data?.items.length ?? 0} pecahan</Badge>
          <Button type="button" variant="outline" size="sm" icon="refresh" loading={refreshing} onClick={() => void load(true)}>
            Segarkan
          </Button>
        </div>
      </div>

      {error && !data ? (
        <Alert tone="danger">Gagal memuat harga LM Raja Emas Indonesia: {errorMessage(error)}</Alert>
      ) : loading ? (
        <LoadingState label="Memuat harga LM Raja Emas Indonesia..." />
      ) : data?.items.length ? (
        <>
          {error ? <Alert tone="danger" className="mb-4">Data terakhir masih ditampilkan. {errorMessage(error)}</Alert> : null}
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5">
            {data.items.map((item) => {
              const isKitkat = item.code === "LMK-20";
              const weightLabel = item.weight_grams.toLocaleString("id-ID", { maximumFractionDigits: 2 });
              return (
                <div
                  key={item.code}
                  className={cx(
                    "flex flex-col justify-between rounded-2xl border px-4 py-3",
                    isKitkat
                      ? "border-[#ead48e] bg-gradient-to-br from-[#fbf7ec] to-[#f6efd9] shadow-sm"
                      : "border-line bg-slate-50/70",
                  )}
                >
                  <div>
                    <p className={cx("text-xs font-bold", isKitkat ? "text-[#966E0E]" : "text-muted")}>
                      {isKitkat ? `Kitkat Gold ${weightLabel} gr` : `${item.name} · ${weightLabel} gr`}
                    </p>
                    <p className="font-mono text-[11px] text-muted">{item.code}</p>
                  </div>
                  <p className="mt-2 font-mono text-base font-black text-[#371f76] tabular-nums">
                    {item.price_format.replace(/^Rp\s+/i, "Rp")}
                  </p>
                </div>
              );
            })}
          </div>
        </>
      ) : (
        <EmptyState icon="goldBar" title="Harga LM REI belum tersedia" description="Data harga LM Raja Emas Indonesia belum tersedia." />
      )}
    </Card>
  );
}
