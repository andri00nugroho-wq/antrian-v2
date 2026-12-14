"use client";

import type { LmReiPriceList } from "@/lib/types";
import { formatTime } from "@/lib/format";
import { cx } from "./ui";

interface TvLmReiPricesProps {
  data: LmReiPriceList;
}

function formatWeight(grams: number): string {
  return Number.isInteger(grams) ? `${grams}g` : `${grams}g`;
}

export function TvLmReiPrices({ data }: TvLmReiPricesProps) {
  if (!data.items.length) return null;

  return (
    <div className="tv-v1-glass flex h-full w-full flex-col justify-between overflow-hidden rounded-[1.5rem] border border-white/90 px-4 py-3 shadow-[0_18px_42px_-18px_rgba(39,19,88,0.16),0_2px_8px_rgba(15,5,44,0.04)] sm:px-5 sm:py-3.5">
      <div className="flex items-center justify-between gap-2 pb-2">
        <div className="flex items-center gap-2">
          <span className="inline-flex h-6 w-6 items-center justify-center rounded-lg border border-[#ead48e] bg-gradient-to-br from-[#fbf7ec] to-[#f6efd9] text-[10px] font-black text-[#966E0E]">
            LM
          </span>
          <div>
            <h2 className="text-sm font-extrabold tracking-tight text-[#0f052c] sm:text-base">
              Harga LM Raja Emas Indonesia
            </h2>
          </div>
        </div>
        <span className="inline-flex h-6 items-center rounded-full border border-[#ead48e] bg-gradient-to-r from-[#fbf7ec] to-[#f6efd9] px-2.5 text-[11px] font-semibold text-[#4a2f0c]">
          Update {formatTime(data.updated_at).replace(":", ".")}
        </span>
      </div>

      <div className="grid min-h-0 flex-1 grid-cols-2 gap-1.5 sm:grid-cols-3 sm:gap-2">
        {data.items.map((item) => {
          const isKitkat = item.code === "LMK-20";
          return (
            <div
              key={item.code}
              className={cx(
                "flex min-w-0 items-center justify-between gap-2 rounded-xl border px-2.5 py-1.5",
                isKitkat
                  ? "border-[#ead48e] bg-gradient-to-br from-[#fbf7ec] to-[#f6efd9] shadow-[0_4px_12px_-8px_rgba(150,110,14,0.45)]"
                  : "border-white/70 bg-white/60",
              )}
            >
              <div className="min-w-0">
                <p
                  className={cx(
                    "truncate text-[11px] font-extrabold leading-tight sm:text-xs",
                    isKitkat ? "text-[#966E0E]" : "text-[#371f76]",
                  )}
                >
                  {item.name} · {formatWeight(item.weight_grams)}
                </p>
                <p className="font-mono text-[10px] font-semibold text-[#737373]">{item.code}</p>
              </div>
              <p className="shrink-0 whitespace-nowrap font-mono text-xs font-black text-[#0f052c] tabular-nums sm:text-[13px]">
                {item.price_format}
              </p>
            </div>
          );
        })}
      </div>
    </div>
  );
}
