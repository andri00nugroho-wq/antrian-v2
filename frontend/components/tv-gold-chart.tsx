"use client";

import type { GoldPriceHistoryPoint } from "@/lib/types";

interface TvGoldChartProps {
  history: GoldPriceHistoryPoint[];
  active?: boolean;
}

function formatRupiah(value: number): string {
  return value.toLocaleString("id-ID");
}

const SHORT_MONTHS = ["Jan", "Feb", "Mar", "Apr", "Mei", "Jun", "Jul", "Agu", "Sep", "Okt", "Nov", "Des"];

function formatDayLabel(isoDate: string, isLast: boolean): string {
  if (isLast) return "Hari ini";
  const parsed = new Date(`${isoDate}T00:00:00+07:00`);
  if (Number.isNaN(parsed.getTime())) return isoDate;
  return `${parsed.getDate()} ${SHORT_MONTHS[parsed.getMonth()]}`;
}

function buildSevenDayPoints(history: GoldPriceHistoryPoint[]): GoldPriceHistoryPoint[] {
  const sorted = [...history].sort((a, b) => a.date.localeCompare(b.date));
  const byDate = new Map(sorted.map((pt) => [pt.date, pt]));
  const anchorIso = sorted[sorted.length - 1]?.date;
  const anchorDate = anchorIso ? new Date(`${anchorIso}T00:00:00+07:00`) : new Date();
  if (Number.isNaN(anchorDate.getTime())) return sorted.slice(-7);

  const dates: string[] = [];
  for (let offset = -6; offset <= 0; offset++) {
    const d = new Date(anchorDate.getTime() + offset * 86_400_000);
    const yyyy = d.getFullYear();
    const mm = String(d.getMonth() + 1).padStart(2, "0");
    const dd = String(d.getDate()).padStart(2, "0");
    dates.push(`${yyyy}-${mm}-${dd}`);
  }

  let carry = sorted[0];
  return dates.map((date) => {
    const found = byDate.get(date);
    if (found) {
      carry = found;
      return found;
    }
    return { date, jual: carry.jual, beli: carry.beli };
  });
}

function computeChange(values: number[]) {
  if (values.length < 2) {
    return {
      show: false,
      up: true,
      text: "",
      color: "#525252",
    };
  }
  const latest = values[values.length - 1];
  const prev = values[values.length - 2];
  const diff = latest - prev;
  if (diff === 0) {
    return {
      show: false,
      up: true,
      text: "",
      color: "#525252",
    };
  }
  const pct = prev > 0 ? ((Math.abs(diff) / prev) * 100).toFixed(2).replace(".", ",") : "0,00";
  const up = diff > 0;
  return {
    show: true,
    up,
    text: `${up ? "Naik" : "Turun"} Rp${formatRupiah(Math.abs(diff))} (${pct}%)`,
    color: up ? "#15803d" : "#b91c1c",
  };
}

export function TvGoldChart({ history, active = false }: TvGoldChartProps) {
  if (!history.length) {
    return (
      <div className="tv-v1-glass flex h-full w-full items-center justify-center rounded-[1.5rem] border border-white/90 px-6 text-center text-sm font-semibold text-[#525252]">
        Grafik harga LM Raja Emas Indonesia belum tersedia.
      </div>
    );
  }

  const rawPoints = history.slice(-7);
  const points = buildSevenDayPoints(rawPoints);
  const jualSeries = points.map((p) => p.jual);
  const beliSeries = points.map((p) => p.beli);
  const jualToday = jualSeries[jualSeries.length - 1];
  const beliToday = beliSeries[beliSeries.length - 1];
  const jualChange = computeChange(rawPoints.map((p) => p.jual));
  const beliChange = computeChange(rawPoints.map((p) => p.beli));

  const allValues = [...jualSeries, ...beliSeries];
  const rawMin = Math.min(...allValues);
  const rawMax = Math.max(...allValues);
  const step = rawMax - rawMin <= 150_000 ? 25_000 : 50_000;
  const minSpan = step * 4;
  let yMin = Math.floor((rawMin - step * 0.4) / step) * step;
  let yMax = Math.ceil((rawMax + step * 0.4) / step) * step;
  if (yMax - yMin < minSpan) {
    const mid = Math.round(((yMin + yMax) / 2) / step) * step;
    yMin = mid - minSpan / 2;
    yMax = mid + minSpan / 2;
  }
  const span = Math.max(1, yMax - yMin);

  const yOf = (val: number) => +(300 - ((val - yMin) / span) * 284).toFixed(1);
  const xOf = (idx: number) => {
    if (points.length === 1) return 716;
    return +(84 + (idx * 632) / (points.length - 1)).toFixed(1);
  };
  const buildPath = (arr: number[]) =>
    arr.map((v, i) => `${i === 0 ? "M" : "L"}${xOf(i)} ${yOf(v)}`).join(" ");

  const yTicks = [0, 0.25, 0.5, 0.75, 1].map((ratio) => ({
    y: +(16 + ratio * 284).toFixed(1),
    label: formatRupiah(Math.round(yMax - ratio * span)),
  }));

  return (
    <section
      aria-label="Grafik harga LM Raja Emas Indonesia"
      className="tv-v1-glass flex h-full w-full flex-col gap-3 rounded-[1.5rem] px-5 py-4 text-[#0f052c] sm:rounded-[2rem] sm:px-8 sm:py-6"
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-base font-bold leading-6 sm:text-xl">
          Grafik LM Raja Emas Indonesia{" "}
          <span className="text-xs font-normal text-[#737373]">(per gram)</span>
        </h2>
        <p className="text-xs font-normal text-[#525252] sm:text-sm">
          7 hari terakhir
        </p>
      </div>

      <div className="flex min-h-0 flex-1 flex-col gap-4 lg:flex-row lg:gap-8">
        <div className="flex shrink-0 flex-col justify-center gap-3.5 lg:w-[260px]">
          <div className="flex flex-col gap-1">
            <p className="flex items-center gap-2.5 text-xs font-normal text-[#525252] sm:text-base">
              <span aria-hidden="true" className="h-1 w-5 rounded-full bg-[#371f76]" />
              Harga LM 24K 1g hari ini
            </p>
            <p className="text-2xl font-medium tracking-tight text-[#371f76] tabular-nums sm:text-[2.25rem] sm:leading-[1.2]">
              Rp{formatRupiah(jualToday)}
            </p>
            {jualChange.show ? (
              <p className="flex items-center gap-1 whitespace-nowrap text-[11px] font-medium sm:text-xs" style={{ color: jualChange.color }}>
                {jualChange.up ? (
                  <svg className="shrink-0" width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                    <path d="M3 17l6 -6l4 4l8 -8" />
                    <path d="M14 7l7 0l0 7" />
                  </svg>
                ) : (
                  <svg className="shrink-0" width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                    <path d="M3 7l6 6l4 -4l8 8" />
                    <path d="M21 10l0 7l-7 0" />
                  </svg>
                )}
                <span>{jualChange.text}</span>
                <span className="font-normal text-[#525252]">dari kemarin</span>
              </p>
            ) : null}
          </div>

          <div role="presentation" className="h-px bg-[#eceafe]" />

          <div className="flex flex-col gap-1">
            <p className="flex items-center gap-2.5 text-xs font-normal text-[#525252] sm:text-base">
              <span aria-hidden="true" className="h-1 w-5 rounded-full bg-[#b78e1a]" />
              Harga buyback hari ini
            </p>
            <p className="text-2xl font-medium tracking-tight text-[#0f052c] tabular-nums sm:text-[2.25rem] sm:leading-[1.2]">
              Rp{formatRupiah(beliToday)}
            </p>
            {beliChange.show ? (
              <p className="flex items-center gap-1 whitespace-nowrap text-[11px] font-medium sm:text-xs" style={{ color: beliChange.color }}>
                {beliChange.up ? (
                  <svg className="shrink-0" width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                    <path d="M3 17l6 -6l4 4l8 -8" />
                    <path d="M14 7l7 0l0 7" />
                  </svg>
                ) : (
                  <svg className="shrink-0" width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                    <path d="M3 7l6 6l4 -4l8 8" />
                    <path d="M21 10l0 7l-7 0" />
                  </svg>
                )}
                <span>{beliChange.text}</span>
                <span className="font-normal text-[#525252]">dari kemarin</span>
              </p>
            ) : null}
          </div>
        </div>

        <div className="flex min-h-0 min-w-0 flex-1 items-center justify-center">
          <svg
            role="img"
            aria-label="Grafik harga LM Raja Emas Indonesia"
            viewBox="0 0 740 340"
            className="h-full max-h-full w-full overflow-visible tabular-nums"
          >
            <g stroke="#eceafe" strokeWidth="1">
              {yTicks.map((tick) => (
                <line key={tick.y} x1="84" y1={tick.y} x2="716" y2={tick.y} />
              ))}
            </g>
            <g fill="#525252" fontSize="14" textAnchor="end">
              {yTicks.map((tick) => (
                <text key={tick.y} x="72" y={tick.y + 4}>
                  {tick.label}
                </text>
              ))}
            </g>
            <line
              x1="716"
              y1="16"
              x2="716"
              y2="300"
              stroke="#b3abf2"
              strokeWidth="1.5"
              strokeDasharray="4 5"
            />
            {points.length > 1 ? (
              <>
                <path
                  key={`beli-${active ? "on" : "off"}-${beliSeries.join(",")}`}
                  className={active ? "tv-chart-draw" : undefined}
                  d={buildPath(beliSeries)}
                  fill="none"
                  stroke="#b78e1a"
                  strokeWidth="3"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  pathLength={1000}
                />
                <path
                  key={`jual-${active ? "on" : "off"}-${jualSeries.join(",")}`}
                  className={active ? "tv-chart-draw" : undefined}
                  d={buildPath(jualSeries)}
                  fill="none"
                  stroke="#371f76"
                  strokeWidth="3"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  pathLength={1000}
                />
              </>
            ) : null}
            {points.slice(0, -1).map((pt, idx) => (
              <g key={`pts-${pt.date}`}>
                <circle cx={xOf(idx)} cy={yOf(pt.beli)} r="3.5" fill="#b78e1a" stroke="#fff" strokeWidth="1.5" />
                <circle cx={xOf(idx)} cy={yOf(pt.jual)} r="3.5" fill="#371f76" stroke="#fff" strokeWidth="1.5" />
              </g>
            ))}
            <circle cx="716" cy={yOf(beliToday)} r="7" fill="#b78e1a" stroke="#fff" strokeWidth="3" />
            <circle cx="716" cy={yOf(jualToday)} r="7" fill="#371f76" stroke="#fff" strokeWidth="3" />
            <g fontSize="15" textAnchor="middle">
              {points.map((pt, idx) => {
                const isLast = idx === points.length - 1;
                return (
                  <text
                    key={pt.date}
                    x={xOf(idx)}
                    y="330"
                    fill={isLast ? "#371f76" : "#525252"}
                    fontWeight={isLast ? "500" : "400"}
                  >
                    {formatDayLabel(pt.date, isLast)}
                  </text>
                );
              })}
            </g>
          </svg>
        </div>
      </div>
    </section>
  );
}
