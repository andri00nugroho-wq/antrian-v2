import { faArrowRotateRight } from "@fortawesome/free-solid-svg-icons/faArrowRotateRight";
import { faBell } from "@fortawesome/free-solid-svg-icons/faBell";
import { faLayerGroup } from "@fortawesome/free-solid-svg-icons/faLayerGroup";
import { faListOl } from "@fortawesome/free-solid-svg-icons/faListOl";
import { faTriangleExclamation } from "@fortawesome/free-solid-svg-icons/faTriangleExclamation";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import { useCallback, useEffect, useId, useRef, useState } from "react";
import { fetchDisplay, type DisplayRead } from "../lib/display";

const timeFormatter = new Intl.DateTimeFormat("id-ID", { hour: "2-digit", minute: "2-digit" });

function formatTime(value: string | null) {
  if (!value) return "-";
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? "-" : timeFormatter.format(date);
}

interface QueueSummaryWidgetProps {
  refreshIntervalMs?: number;
  className?: string;
}

export function QueueSummaryWidget({ refreshIntervalMs = 10_000, className = "" }: QueueSummaryWidgetProps) {
  const [data, setData] = useState<DisplayRead | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const controllerRef = useRef<AbortController | null>(null);
  const hasDataRef = useRef(false);
  const headingId = useId();

  const load = useCallback(async (manual = false) => {
    controllerRef.current?.abort();
    const controller = new AbortController();
    controllerRef.current = controller;
    if (manual) setRefreshing(true);
    else if (!hasDataRef.current) setLoading(true);
    try {
      const nextData = await fetchDisplay(controller.signal);
      if (controller.signal.aborted) return;
      hasDataRef.current = true;
      setData(nextData);
      setError(null);
    } catch (caught) {
      if (controller.signal.aborted) return;
      setError(caught instanceof Error ? caught.message : "Gagal memuat antrian");
    } finally {
      if (controllerRef.current === controller) {
        controllerRef.current = null;
        setLoading(false);
        setRefreshing(false);
      }
    }
  }, []);

  useEffect(() => {
    void load();
    const interval = refreshIntervalMs > 0 ? window.setInterval(() => void load(), refreshIntervalMs) : undefined;
    return () => {
      if (interval) window.clearInterval(interval);
      controllerRef.current?.abort();
    };
  }, [load, refreshIntervalMs]);

  const status = error ? (data ? "Data terakhir" : "Terputus") : loading && !data ? "Memuat" : "Live";
  const statusClass = error
    ? "border-red-200 bg-red-50 text-red-700"
    : loading && !data
      ? "border-gold/30 bg-gold-soft text-gold-dark"
      : "border-emerald-200 bg-emerald-50 text-emerald-700";

  return (
    <article className={`overflow-hidden rounded-3xl border border-line bg-white shadow-xl shadow-brand/5 ${className}`} aria-busy={loading && !data}>
      <div className="border-b border-line bg-brand px-5 py-5 text-white sm:px-7 sm:py-6">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-4">
            <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-white/10 text-gold">
              <FontAwesomeIcon icon={faBell} size="xl" fixedWidth aria-hidden="true" />
            </span>
            <div>
              <p className="text-[10px] font-extrabold uppercase tracking-[0.22em] text-gold">Raja Emas Indonesia</p>
              <h1 id={headingId} className="mt-1 text-xl font-black tracking-tight sm:text-2xl">Ringkasan Antrian</h1>
              <p className="mt-1 text-xs font-semibold text-white/70">Pemanggilan loket dan nomor berikutnya.</p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <span className={`inline-flex items-center gap-2 rounded-full border bg-white px-3 py-1.5 text-xs font-extrabold ${statusClass}`} aria-live="polite">
              <span className={`h-2 w-2 rounded-full ${error ? "bg-red-500" : loading && !data ? "bg-gold" : "bg-emerald-500"}`} />
              {status}
            </span>
            <button
              type="button"
              onClick={() => void load(true)}
              disabled={refreshing}
              className="inline-flex h-9 w-9 items-center justify-center rounded-xl border border-white/20 bg-white/10 text-white transition hover:bg-white/20 disabled:cursor-not-allowed disabled:opacity-50"
              aria-label="Muat ulang data antrian"
              title="Muat ulang"
            >
              <FontAwesomeIcon icon={faArrowRotateRight} spin={refreshing} fixedWidth aria-hidden="true" />
            </button>
          </div>
        </div>
      </div>

      <div className="p-5 sm:p-7">
        {error && data ? (
          <div className="mb-5 flex items-start gap-3 rounded-2xl border border-red-200 bg-red-50 p-4 text-sm text-red-700" role="alert">
            <FontAwesomeIcon icon={faTriangleExclamation} className="mt-0.5" fixedWidth aria-hidden="true" />
            <div><p className="font-extrabold">Data belum dapat diperbarui</p><p className="mt-0.5 text-xs font-semibold">{error}</p></div>
          </div>
        ) : null}

        <div className="grid gap-3 sm:grid-cols-3">
          <SummaryStat icon={faBell} label="Dipanggil" value={data?.called.length ?? 0} tone="brand" loading={loading && !data} />
          <SummaryStat icon={faListOl} label="Berikutnya" value={data?.next.length ?? 0} tone="gold" loading={loading && !data} />
          <SummaryStat icon={faLayerGroup} label="Layanan" value={data?.services.length ?? 0} tone="navy" loading={loading && !data} />
        </div>

        {error && !data ? (
          <div className="mt-6 rounded-2xl border border-red-200 bg-red-50 p-6 text-center" role="alert">
            <FontAwesomeIcon icon={faTriangleExclamation} size="2x" className="text-red-600" fixedWidth aria-hidden="true" />
            <p className="mt-3 font-black text-red-800">Widget belum dapat terhubung</p>
            <p className="mx-auto mt-1 max-w-md text-sm font-semibold text-red-700">{error}</p>
            <button type="button" onClick={() => void load(true)} className="mt-4 rounded-xl bg-brand px-4 py-2.5 text-sm font-extrabold text-white transition hover:bg-brand-dark">
              Coba lagi
            </button>
          </div>
        ) : (
          <div className="mt-6 grid gap-6 lg:grid-cols-[1.35fr_0.65fr]">
            <section aria-labelledby={`${headingId}-called`}>
              <SectionHeading id={`${headingId}-called`} title="Sedang dipanggil" detail={data ? `Diperbarui ${formatTime(data.server_time)}` : "Menghubungkan ke server"} />
              {loading && !data ? (
                <div className="mt-3 space-y-3" aria-label="Memuat data panggilan">
                  <div className="h-24 animate-pulse rounded-2xl bg-slate-100" />
                  <div className="h-24 animate-pulse rounded-2xl bg-slate-100" />
                </div>
              ) : data?.called.length ? (
                <ul className="mt-3 space-y-3">
                  {data.called.map((item) => (
                    <li key={item.id} className="flex items-center justify-between gap-4 rounded-2xl border border-brand/10 bg-brand-soft p-4">
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <p className="text-2xl font-black tracking-tight text-brand-dark">{item.ticket_code}</p>
                          {item.call_count > 1 ? <span className="rounded-full bg-gold-soft px-2 py-0.5 text-[10px] font-extrabold text-gold-dark">Recall {item.call_count}</span> : null}
                        </div>
                        <p className="mt-0.5 truncate text-sm font-bold text-muted">{item.service_name}</p>
                      </div>
                      <div className="shrink-0 text-right">
                        <p className="text-sm font-black text-ink">{item.counter_name ?? "Menunggu loket"}</p>
                        <p className="mt-0.5 text-xs font-semibold text-muted">{formatTime(item.called_at)}</p>
                      </div>
                    </li>
                  ))}
                </ul>
              ) : (
                <EmptyState label="Belum ada nomor yang dipanggil." />
              )}
            </section>

            <section aria-labelledby={`${headingId}-next`}>
              <SectionHeading id={`${headingId}-next`} title="Nomor berikutnya" detail={`${data?.next.length ?? 0} antrian`} />
              {loading && !data ? (
                <div className="mt-3 space-y-2" aria-label="Memuat nomor berikutnya">
                  <div className="h-14 animate-pulse rounded-2xl bg-slate-100" />
                  <div className="h-14 animate-pulse rounded-2xl bg-slate-100" />
                  <div className="h-14 animate-pulse rounded-2xl bg-slate-100" />
                </div>
              ) : data?.next.length ? (
                <ol className="mt-3 space-y-2">
                  {data.next.map((item, index) => (
                    <li key={`${item.ticket_code}-${item.service_code}-${item.queue_number}`} className="flex items-center gap-3 rounded-2xl border border-line bg-white p-3.5">
                      <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-slate-100 text-xs font-black text-muted">{index + 1}</span>
                      <div className="min-w-0"><p className="font-black text-ink">{item.ticket_code}</p><p className="truncate text-xs font-semibold text-muted">{item.service_name}</p></div>
                    </li>
                  ))}
                </ol>
              ) : (
                <EmptyState label="Tidak ada nomor berikutnya." />
              )}
            </section>
          </div>
        )}
      </div>
    </article>
  );
}

interface SummaryStatProps {
  icon: typeof faBell;
  label: string;
  value: number;
  tone: "brand" | "gold" | "navy";
  loading: boolean;
}

function SummaryStat({ icon, label, value, tone, loading }: SummaryStatProps) {
  const toneClass = {
    brand: "bg-brand-soft text-brand",
    gold: "bg-gold-soft text-gold-dark",
    navy: "bg-navy text-white",
  }[tone];
  return (
    <div className="rounded-2xl border border-line bg-white p-4">
      <div className="flex items-center gap-3">
        <span className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${toneClass}`}><FontAwesomeIcon icon={icon} fixedWidth aria-hidden="true" /></span>
        <div><p className="text-xs font-bold text-muted">{label}</p><p className="text-2xl font-black leading-tight text-ink">{loading ? "—" : value}</p></div>
      </div>
    </div>
  );
}

function SectionHeading({ id, title, detail }: { id: string; title: string; detail: string }) {
  return (
    <div className="flex items-end justify-between gap-3">
      <h2 id={id} className="text-sm font-black text-ink">{title}</h2>
      <p className="text-[11px] font-semibold text-muted">{detail}</p>
    </div>
  );
}

function EmptyState({ label }: { label: string }) {
  return (
    <div className="mt-3 rounded-2xl border border-dashed border-line bg-slate-50 px-4 py-7 text-center text-sm font-semibold text-muted">
      <FontAwesomeIcon icon={faListOl} className="mb-2 text-slate-300" size="lg" fixedWidth aria-hidden="true" />
      <p>{label}</p>
    </div>
  );
}
