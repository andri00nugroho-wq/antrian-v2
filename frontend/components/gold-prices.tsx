import { cx } from "@/components/ui";
import { formatDateTime, formatGoldProductName } from "@/lib/format";
import type { GoldPriceData } from "@/lib/types";

export function GoldPrices({ data, inverse = false, compact = false, showUpdated = true }: { data: GoldPriceData; inverse?: boolean; compact?: boolean; showUpdated?: boolean }) {
  const currency = new Intl.NumberFormat("id-ID", {
    style: "currency",
    currency: data.mata_uang || "IDR",
    maximumFractionDigits: 0,
  });
  const compactPrice = (value: string) => value.replace(/^Rp\s*/i, "");

  if (compact) {
    const tables = Object.entries(data.tabel);
    const karatEntry = tables.find(([, t]) => !t.kolom.includes("kadar")) ?? tables[0];
    const buybackEntry = tables.find(([, t]) => t.kolom.includes("kadar")) ?? tables[1];

    return (
      <div className="tv-gold-compact flex min-h-0 flex-1 flex-col gap-2">
        {showUpdated ? (
          <div className="flex flex-wrap items-center justify-between gap-3 text-[10px] font-black text-slate-300 sm:text-xs">
            <span className="font-extrabold">Diperbarui {formatDateTime(data.diperbarui)}</span>
          </div>
        ) : null}
        <div className="grid min-h-0 flex-1 gap-2.5 lg:grid-cols-[minmax(0,1.85fr)_minmax(18.5rem,0.75fr)]">
          {karatEntry ? (() => {
            const [tableId, table] = karatEntry;
            const region = table.wilayah[0];
            const items = region?.harga ?? [];
            return (
              <section
                key={tableId}
                className="flex min-h-0 min-w-0 flex-col rounded-[1.25rem] border border-white/15 bg-gradient-to-b from-[#24144b]/95 via-[#190d36]/98 to-[#120826] p-3 text-white shadow-[0_22px_50px_-18px_rgba(0,0,0,0.85),inset_0_1px_0_rgba(255,255,255,0.14)]"
                aria-labelledby={`gold-table-tv-compact-${tableId}`}
              >
                <div className="mb-2 flex items-start justify-between gap-3">
                  <div>
                    <h2 id={`gold-table-tv-compact-${tableId}`} className="text-[11px] font-black uppercase tracking-[0.12em] text-white sm:text-xs">
                      {table.judul} <span className="font-semibold lowercase tracking-normal text-slate-400">(dalam rupiah/gram)</span>
                    </h2>
                    {region ? <p className="mt-0.5 text-[10px] font-bold text-slate-400">Wilayah: {region.nama}</p> : null}
                  </div>
                  <span className="inline-flex shrink-0 items-center gap-1.5 rounded-full border border-emerald-400/35 bg-emerald-500/15 px-2.5 py-0.5 text-[10px] font-extrabold text-emerald-300 shadow-[inset_0_1px_0_rgba(255,255,255,0.1)]">
                    <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" />
                    Harga Emas Saat Ini
                  </span>
                </div>
                {items.length ? (
                  <div className="grid grid-cols-3 gap-1.5 sm:grid-cols-4 lg:grid-cols-7">
                    {items.map((row, idx) => (
                      <div
                        key={`${row.produk}-${idx}`}
                        className={cx(
                          "flex flex-col justify-center rounded-xl border px-2.5 py-1.5 transition-colors",
                          idx === 0
                            ? "border-[#E5A93C]/65 bg-gradient-to-br from-[#E5A93C]/22 via-[#E5A93C]/10 to-transparent shadow-[0_8px_20px_-10px_rgba(229,169,60,0.55),inset_0_1px_0_rgba(255,224,140,0.28)]"
                            : "border-white/12 bg-gradient-to-b from-white/[0.08] to-white/[0.03] shadow-[inset_0_1px_0_rgba(255,255,255,0.1)]",
                        )}
                      >
                        <p className={cx("truncate text-[10px] font-extrabold leading-tight sm:text-[11px]", idx === 0 ? "text-[#F3CA62]" : "text-slate-300")} title={formatGoldProductName(row.produk)}>
                          {formatGoldProductName(row.produk)}
                        </p>
                        <p className={cx("mt-0.5 font-mono text-xs font-black tabular-nums leading-tight sm:text-[15px]", idx === 0 ? "text-[#FFF6D6]" : "text-white")}>
                          {compactPrice(row.harga_format || currency.format(row.harga))}
                        </p>
                      </div>
                    ))}
                  </div>
                ) : (
                  <p className="my-auto rounded-xl border border-dashed border-white/15 px-4 py-6 text-center text-sm font-bold text-slate-400">Wilayah cabang belum dikonfigurasi.</p>
                )}
              </section>
            );
          })() : null}

          {buybackEntry ? (() => {
            const [tableId, table] = buybackEntry;
            const region = table.wilayah[0];
            const items = region?.harga ?? [];
            const featured = items.slice(0, 3);
            const extras = items.slice(3);
            return (
              <section
                key={tableId}
                className="flex min-h-0 min-w-0 flex-col rounded-[1.25rem] border border-white/15 bg-gradient-to-b from-[#24144b]/95 via-[#190d36]/98 to-[#120826] p-3 text-white shadow-[0_22px_50px_-18px_rgba(0,0,0,0.85),inset_0_1px_0_rgba(255,255,255,0.14)]"
                aria-labelledby={`gold-table-tv-compact-${tableId}`}
              >
                <div className="mb-1.5">
                  <h2 id={`gold-table-tv-compact-${tableId}`} className="text-[11px] font-black uppercase tracking-[0.12em] text-white sm:text-xs">
                    {table.judul} <span className="font-semibold lowercase tracking-normal text-slate-400">(beli kembali)</span>
                  </h2>
                  {region ? <p className="mt-0.5 text-[10px] font-bold text-slate-400">Wilayah: {region.nama}</p> : null}
                </div>
                {items.length ? (
                  <div className="flex min-h-0 flex-1 flex-col justify-between gap-1.5">
                    <div className="space-y-1">
                      {featured.map((row, idx) => (
                        <div
                          key={`${row.produk}-${idx}`}
                          className={cx(
                            "flex items-center justify-between gap-3 rounded-xl border px-2.5 py-1.5",
                            idx === 0
                              ? "border-[#E5A93C]/65 bg-gradient-to-r from-[#E5A93C]/20 via-[#E5A93C]/10 to-transparent shadow-[0_8px_20px_-12px_rgba(229,169,60,0.55),inset_0_1px_0_rgba(255,224,140,0.25)]"
                              : "border-white/12 bg-gradient-to-b from-white/[0.08] to-white/[0.03] shadow-[inset_0_1px_0_rgba(255,255,255,0.1)]",
                          )}
                        >
                          <div className="min-w-0">
                            <p className="truncate text-[11px] font-black leading-tight text-white sm:text-xs" title={formatGoldProductName(row.produk)}>
                              {formatGoldProductName(row.produk)}
                            </p>
                            <p className="mt-0.5 truncate text-[10px] font-bold text-slate-400">
                              {[row.kadar, row.karat].filter(Boolean).join(" · ") || "-"}
                            </p>
                          </div>
                          <div className="shrink-0 text-right">
                            <p className={cx("font-mono text-xs font-black tabular-nums leading-tight sm:text-sm", idx === 0 ? "text-[#E5A93C]" : "text-white")}>
                              {compactPrice(row.harga_format || currency.format(row.harga))}
                            </p>
                            <p className="text-[9px] font-bold text-slate-400">/ {data.satuan || "gram"}</p>
                          </div>
                        </div>
                      ))}
                    </div>
                    {extras.length ? (
                      <div className="grid grid-cols-3 gap-1.5">
                        {extras.map((row, idx) => (
                          <div key={`${row.produk}-extra-${idx}`} className="rounded-xl border border-white/12 bg-gradient-to-b from-white/[0.08] to-white/[0.03] px-2 py-1.5 text-center shadow-[inset_0_1px_0_rgba(255,255,255,0.1)]">
                            <p className="truncate text-[9px] font-extrabold text-slate-400" title={formatGoldProductName(row.produk)}>
                              {formatGoldProductName(row.produk)}
                            </p>
                            <p className="mt-0.5 font-mono text-xs font-black tabular-nums text-white sm:text-sm">
                              {compactPrice(row.harga_format || currency.format(row.harga))}
                            </p>
                          </div>
                        ))}
                      </div>
                    ) : null}
                  </div>
                ) : (
                  <p className="my-auto rounded-xl border border-dashed border-white/15 px-4 py-6 text-center text-sm font-bold text-slate-400">Wilayah cabang belum dikonfigurasi.</p>
                )}
              </section>
            );
          })() : null}
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className={cx("flex flex-wrap items-center justify-between gap-2 text-xs font-bold", inverse ? "text-slate-400" : "text-muted")}>
        <span>Diperbarui {formatDateTime(data.diperbarui)}</span>
        <span>Per {data.satuan} · {data.mata_uang}</span>
      </div>
      {Object.entries(data.tabel).map(([tableId, table]) => (
        <section key={tableId} aria-labelledby={`gold-table-${inverse ? "tv" : "admin"}-${tableId}`}>
          <h2 id={`gold-table-${inverse ? "tv" : "admin"}-${tableId}`} className={cx("mb-3 text-sm font-extrabold uppercase tracking-[0.16em]", inverse ? "text-slate-400" : "text-[#8A6914]")}>{table.judul}</h2>
          <div className="grid gap-4 md:grid-cols-2 2xl:grid-cols-4">
            {table.wilayah.map((region) => {
              const showKadar = table.kolom.includes("kadar");
              const showKarat = table.kolom.includes("karat");
              return (
                <article key={region.id} className={cx("overflow-hidden rounded-2xl border", inverse ? "border-white/10 bg-white/[0.04]" : "border-[#D5D7DC] bg-white shadow-sm")}>
                  <h3 className={cx("border-b px-4 py-3 text-sm font-black", inverse ? "border-white/10 text-white" : "border-[#E2E4E9] bg-gradient-to-r from-[#F3F4F6] to-[#E5E7EB] text-[#272A30]")}>{region.nama}</h3>
                  <div className="max-h-[22rem] overflow-auto">
                    <table className="w-full border-collapse text-left">
                      <caption className="sr-only">Harga emas untuk {region.nama}</caption>
                      <thead className={cx("sticky top-0 z-10", inverse ? "bg-navy-soft" : "bg-[#F7F8FA]")}>
                        <tr>
                          <th scope="col" className={cx("px-3 py-2 text-[9px] font-black uppercase tracking-wider", inverse ? "text-slate-400" : "text-slate-500")}>Produk</th>
                          {showKadar ? <th scope="col" className={cx("px-3 py-2 text-[9px] font-black uppercase tracking-wider", inverse ? "text-slate-400" : "text-slate-500")}>Kadar</th> : null}
                          {showKarat ? <th scope="col" className={cx("px-3 py-2 text-[9px] font-black uppercase tracking-wider", inverse ? "text-slate-400" : "text-slate-500")}>Karat</th> : null}
                          <th scope="col" className={cx("px-3 py-2 text-right text-[9px] font-black uppercase tracking-wider", inverse ? "text-slate-400" : "text-slate-500")}>Harga</th>
                        </tr>
                      </thead>
                      <tbody className={cx("divide-y", inverse ? "divide-white/5" : "divide-[#ECEDF0]")}>
                        {region.harga.map((row, index) => (
                          <tr key={`${row.produk}-${index}`} className={!inverse && index === 0 ? "bg-[#FEFCE8]/70" : undefined}>
                            <td className={cx("px-3 py-2.5 text-xs font-extrabold", inverse ? "text-white" : "text-[#272A30]")}>{formatGoldProductName(row.produk)}</td>
                            {showKadar ? <td className={cx("whitespace-nowrap px-3 py-2.5 text-[11px]", inverse ? "text-slate-400" : "text-slate-500")}>{row.kadar || "-"}</td> : null}
                            {showKarat ? <td className={cx("whitespace-nowrap px-3 py-2.5 text-[11px]", inverse ? "text-slate-400" : "text-slate-500")}>{row.karat || "-"}</td> : null}
                            <td className={cx("whitespace-nowrap px-3 py-2.5 text-right text-xs font-black", inverse ? "text-gold" : "text-[#B48212]")}>{row.harga_format || currency.format(row.harga)}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </article>
              );
            })}
          </div>
        </section>
      ))}
    </div>
  );
}
