"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { Icon } from "./icon";
import { Alert, ConnectionBadge, EmptyState, ErrorState, LoadingState, cx } from "./ui";
import { ApiError, api } from "@/lib/api";
import { errorMessage, formatDateTime, minutesLabel } from "@/lib/format";
import type { TicketDetail } from "@/lib/types";
import { useQueueSocket } from "@/lib/ws";

const STEP_LABELS = ["Menunggu", "Dipanggil", "Selesai"] as const;

function formatUpdatedClock(date: Date): string {
  const hh = String(date.getHours()).padStart(2, "0");
  const mm = String(date.getMinutes()).padStart(2, "0");
  return `${hh}.${mm}`;
}

function maskPhone(phone: string | null | undefined): string {
  if (!phone) return "-";
  const digits = phone.trim();
  if (digits.length <= 6) return digits;
  const head = digits.slice(0, 4);
  const tail = digits.slice(-4);
  return `${head}-xxxx-${tail}`;
}

const glassCardClass =
  "rounded-3xl border border-white/85 bg-white/65 backdrop-blur-2xl shadow-[0_12px_40px_rgba(15,5,44,0.06),inset_0_1px_0_rgba(255,255,255,0.9)]";

export default function TicketStatus({ token }: { token: string }) {
  const [ticket, setTicket] = useState<TicketDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<unknown>(null);
  const [cancelOpen, setCancelOpen] = useState(false);
  const [cancelling, setCancelling] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);
  const [rating, setRating] = useState(0);
  const [comment, setComment] = useState("");
  const [submittingSurvey, setSubmittingSurvey] = useState(false);
  const [surveyError, setSurveyError] = useState<string | null>(null);
  const [surveySent, setSurveySent] = useState(false);
  const [lastUpdated, setLastUpdated] = useState<Date>(() => new Date());

  const loadTicket = useCallback(async (background = false) => {
    if (background) setRefreshing(true);
    else setLoading(true);
    setError(null);
    try {
      const result = await api.ticket(token);
      setTicket(result);
      setRating(result.satisfaction_rating ?? 0);
      setComment(result.satisfaction_comment ?? "");
      setSurveySent(Boolean(result.satisfaction_rating));
      setLastUpdated(new Date());
    } catch (loadError) {
      setTicket(null);
      setError(loadError);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [token]);

  useEffect(() => {
    void loadTicket();
  }, [loadTicket]);

  const socketStatus = useQueueSocket(
    `ticket.${token}`,
    (message) => {
      if (!["connected", "pong"].includes(message.event)) void loadTicket(true);
    },
    { pollInterval: 15000, fallback: () => loadTicket(true) },
  );

  const cancelTicket = async () => {
    if (cancelling) return;
    setCancelling(true);
    setActionError(null);
    try {
      const result = await api.cancelTicket(token);
      setTicket((current) => (current ? { ...current, ...result.ticket } : current));
      setCancelOpen(false);
    } catch (cancelError) {
      setActionError(errorMessage(cancelError));
      if (cancelError instanceof ApiError && cancelError.status === 409) {
        void loadTicket(true);
      }
    } finally {
      setCancelling(false);
    }
  };

  const submitSurvey = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!rating) {
      setSurveyError("Pilih penilaian dari 1 sampai 5 bintang.");
      return;
    }
    setSubmittingSurvey(true);
    setSurveyError(null);
    try {
      const result = await api.surveyTicket(token, rating, comment.trim() || undefined);
      setTicket((current) => (current ? { ...current, ...result } : current));
      setSurveySent(true);
    } catch (surveyFailure) {
      setSurveyError(errorMessage(surveyFailure));
    } finally {
      setSubmittingSurvey(false);
    }
  };

  const stepIndex = useMemo(() => {
    if (!ticket) return 0;
    if (ticket.status === "completed") return 2;
    if (ticket.status === "called" || ticket.status === "serving") return 1;
    return 0;
  }, [ticket]);

  const isExpiredOrGone =
    error instanceof ApiError && error.status === 410
      ? true
      : Boolean(error) &&
        (errorMessage(error).toLowerCase().includes("tidak aktif") ||
          errorMessage(error).toLowerCase().includes("hangus") ||
          errorMessage(error).toLowerCase().includes("kedaluwarsa"));

  const detailRows = useMemo(() => {
    if (!ticket) return [];
    const rawService = ticket.service.name.trim();
    const serviceLabel = rawService
      ? rawService.charAt(0).toUpperCase() + rawService.slice(1).toLowerCase()
      : "-";
    const rows: Array<{ label: string; value: string }> = [];
    if (ticket.customer_name) rows.push({ label: "Nama", value: ticket.customer_name });
    if (ticket.phone) rows.push({ label: "Nomor HP", value: maskPhone(ticket.phone) });
    rows.push({ label: "Layanan", value: serviceLabel });
    if (ticket.counter?.name && ticket.status !== "called") rows.push({ label: "Counter", value: ticket.counter.name });
    rows.push({ label: "Waktu ambil nomor", value: formatDateTime(ticket.queued_at) });
    return rows;
  }, [ticket]);

  const aheadCount = ticket ? Math.max(0, ticket.position - 1) : 0;

  return (
    <div className="relative min-h-dvh overflow-x-hidden bg-[#f6f6ff] text-[#0f052c] tabular-nums">
      {/* Ambient radial blobs */}
      <div
        aria-hidden="true"
        className="pointer-events-none fixed -left-56 -top-72 h-[520px] w-[520px] rounded-full sm:h-[640px] sm:w-[640px]"
        style={{
          background:
            "radial-gradient(circle, rgba(146,128,238,0.20) 0%, rgba(146,128,238,0.08) 38%, rgba(146,128,238,0) 72%)",
        }}
      />
      <div
        aria-hidden="true"
        className="pointer-events-none fixed -bottom-64 -right-56 h-[540px] w-[540px] rounded-full sm:h-[660px] sm:w-[660px]"
        style={{
          background:
            "radial-gradient(circle, rgba(225,193,98,0.18) 0%, rgba(225,193,98,0.07) 38%, rgba(225,193,98,0) 72%)",
        }}
      />

      {/* Glass Navbar */}
      <header className="sticky top-0 z-20 h-16 border-b border-white/60 bg-white/35 backdrop-blur-xl">
        <div className="mx-auto flex h-full w-full max-w-lg items-center justify-between gap-3 px-4 sm:px-6 md:max-w-3xl lg:max-w-4xl lg:px-8">
          <div className="flex items-center gap-2.5">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src="/logo-rei-2.webp"
              alt="Logo Raja Emas Indonesia"
              className="h-9 w-9 shrink-0 object-contain"
            />
            <span
              className="translate-y-[1px] text-[15px] font-bold tracking-[0.01em] text-[#966E0E] whitespace-nowrap"
              style={{ fontFamily: "var(--font-open-sans), 'Open Sans', ui-sans-serif, system-ui, sans-serif" }}
            >
              RAJA EMAS INDONESIA
            </span>
          </div>
          <ConnectionBadge status={socketStatus} />
        </div>
      </header>

      {/* Main Content */}
      <main className="relative z-10 mx-auto flex w-full max-w-lg flex-col gap-4 px-4 pb-10 pt-5 sm:gap-5 sm:px-6 sm:pt-7 md:max-w-3xl lg:max-w-4xl lg:px-8">
        {/* Heading & Branch */}
        <div>
          <h1 className="text-[22px] font-bold leading-tight text-[#371f76] sm:text-2xl">
            Pantau antrian
          </h1>
          {ticket?.branch_name ? (
            <p className="mt-1 flex items-center gap-1.5 text-[15px] leading-snug text-[#525252]">
              <svg
                width="18"
                height="18"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.75"
                strokeLinecap="round"
                strokeLinejoin="round"
                aria-hidden="true"
                className="shrink-0"
              >
                <path d="M9 11a3 3 0 1 0 6 0a3 3 0 0 0 -6 0" />
                <path d="M17.657 16.657l-4.243 4.243a2 2 0 0 1 -2.827 0l-4.244 -4.243a8 8 0 1 1 11.314 0" />
              </svg>
              <span>{ticket.branch_name}</span>
            </p>
          ) : null}
        </div>

        {/* 3-Step Stepper */}
        {ticket && ticket.status !== "skipped" && ticket.status !== "cancelled" ? (
          <nav aria-label="Progres antrian" className="py-1">
            <ol className="m-0 flex list-none p-0">
              {STEP_LABELS.map((label, idx) => {
                const isDone = idx < stepIndex;
                const isCurrent = idx === stepIndex;
                return (
                  <li
                    key={label}
                    className="relative flex flex-1 flex-col items-center gap-1.5"
                  >
                    {idx > 0 ? (
                      <span
                        aria-hidden="true"
                        className="absolute right-[calc(50%+18px)] top-[13px] h-[2px] w-[calc(100%-36px)] overflow-hidden rounded-full bg-[#e5e5e5]"
                      >
                        <span
                          className={cx(
                            "block h-full bg-[#371f76] transition-all duration-500",
                            isDone || isCurrent ? "w-full" : "w-0",
                          )}
                        />
                      </span>
                    ) : null}
                    <span
                      className={cx(
                        "relative z-10 flex h-7 w-7 items-center justify-center rounded-full border text-xs font-semibold transition-all",
                        isDone || isCurrent
                          ? "border-[#371f76] bg-[#371f76] text-white"
                          : "border-[#d4d4d4] bg-white text-[#737373]",
                        isCurrent && "ring-4 ring-[#d7d4fc]",
                      )}
                    >
                      {isDone ? <Icon name="check" /> : idx + 1}
                    </span>
                    <span
                      className={cx(
                        "text-xs sm:text-sm",
                        isCurrent
                          ? "font-semibold text-[#0f052c]"
                          : isDone
                            ? "font-medium text-[#371f76]"
                            : "font-medium text-[#737373]",
                      )}
                    >
                      {label}
                    </span>
                  </li>
                );
              })}
            </ol>
          </nav>
        ) : null}

        {/* Loading / Error / Empty / Ticket Body */}
        {loading ? (
          <div className={cx(glassCardClass, "p-6")}>
            <LoadingState label="Mencari tiket Anda..." />
          </div>
        ) : error ? (
          isExpiredOrGone ? (
            <div className={cx(glassCardClass, "p-6 text-left")}>
              <div className="flex items-center gap-2.5">
                <svg
                  width="20"
                  height="20"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1.75"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  aria-hidden="true"
                  className="shrink-0 text-[#737373]"
                >
                  <path d="M9 15l6 -6" />
                  <path d="M11 6l.463 -.536a5 5 0 0 1 7.071 7.072l-.534 .464" />
                  <path d="M13 18l-.397 .534a5.068 5.068 0 0 1 -7.127 0a4.972 4.972 0 0 1 0 -7.071l.524 -.463" />
                  <path d="M3 3l18 18" />
                </svg>
                <h2 className="text-base font-semibold text-[#0f052c]">Antrian sudah tidak aktif</h2>
              </div>
              <p className="mt-2 text-sm leading-relaxed text-[#525252]">
                Silakan ambil nomor antrian baru di cabang Raja Emas Indonesia.
              </p>
            </div>
          ) : (
            <div className={cx(glassCardClass, "p-6")}>
              <ErrorState error={error} onRetry={() => void loadTicket()} />
            </div>
          )
        ) : !ticket ? (
          <div className={cx(glassCardClass, "p-6")}>
            <EmptyState
              icon="ticket"
              title="Tiket tidak ditemukan"
              description="Periksa kembali tautan yang Anda buka atau hubungi petugas di cabang."
            />
          </div>
        ) : (
          <div className="grid gap-4 md:grid-cols-[1.15fr_0.85fr] md:items-start md:gap-6">
            {/* Left / Primary Column */}
            <div className="flex flex-col gap-4">
              {/* WAITING */}
              {ticket.status === "waiting" ? (
                <>
                  <section
                    aria-labelledby="my-no"
                    aria-live="polite"
                    className={cx(glassCardClass, "flex flex-col gap-4 p-5 sm:p-6")}
                  >
                    <div className="flex flex-col items-center text-center">
                      <p id="my-no" className="text-base text-[#525252]">
                        Nomor antrian kamu
                      </p>
                      <p className="mt-0.5 text-[58px] font-semibold leading-[1.1] tracking-[-2px] text-[#371f76] sm:text-[64px]">
                        {ticket.ticket_code}
                      </p>
                    </div>

                    <div role="presentation" className="h-px bg-[#eceafe]" />

                    <div className="grid grid-cols-[minmax(0,1fr)_1px_minmax(0,1fr)] gap-4">
                      <div className="flex flex-col gap-0.5">
                        <p className="text-sm text-[#525252] sm:text-[15px]">Antrian saat ini</p>
                        <p className="text-2xl font-semibold leading-tight text-[#0f052c] sm:text-[28px]">
                          {ticket.current_serving_code ?? "-"}
                        </p>
                      </div>
                      <span aria-hidden="true" className="bg-[#eceafe]" />
                      <div className="flex flex-col gap-0.5">
                        <p className="text-sm text-[#525252] sm:text-[15px]">Antrian di depan</p>
                        <p className="text-2xl font-semibold leading-tight text-[#0f052c] sm:text-[28px]">
                          {aheadCount}{" "}
                          <span className="text-sm font-normal text-[#525252] sm:text-base">
                            orang
                          </span>
                        </p>
                      </div>
                    </div>

                    <hr className="m-0 border-0 border-t border-dashed border-[#d7d4fc]" />

                    <div className="flex items-center justify-between gap-3">
                      <p className="text-sm text-[#525252] sm:text-[15px]">Estimasi waktu tunggu</p>
                      <p className="text-base font-semibold text-[#0f052c] sm:text-lg">
                        {minutesLabel(ticket.estimate_minutes)}
                      </p>
                    </div>

                    <button
                      type="button"
                      onClick={() => void loadTicket(true)}
                      disabled={refreshing}
                      className="flex items-center justify-center gap-1.5 text-[13px] text-[#737373] transition hover:text-[#371f76]"
                    >
                      <svg
                        width="14"
                        height="14"
                        viewBox="0 0 24 24"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="1.75"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        aria-hidden="true"
                        className={cx(refreshing && "animate-spin")}
                      >
                        <path d="M20 11a8.1 8.1 0 0 0 -15.5 -2m-.5 -4v4h4" />
                        <path d="M4 13a8.1 8.1 0 0 0 15.5 2m.5 4v-4h-4" />
                      </svg>
                      <span>Diperbarui {formatUpdatedClock(lastUpdated)}</span>
                    </button>
                  </section>
                </>
              ) : null}

              {/* CALLED / SERVING */}
              {ticket.status === "called" || ticket.status === "serving" ? (
                <section
                  aria-live="polite"
                  className={cx(
                    glassCardClass,
                    "flex flex-col items-center gap-1.5 p-6 text-center shadow-[0_0_0_4px_rgba(114,85,215,0.18),0_12px_40px_rgba(15,5,44,0.06)] sm:p-8",
                  )}
                >
                  <span className="inline-flex items-center gap-1.5 text-base font-medium text-[#15803d]">
                    <Icon name="circleCheck" />
                    {ticket.status === "serving"
                      ? "Nomor kamu sedang dilayani"
                      : "Nomor kamu sedang dipanggil"}
                  </span>
                  <p className="mt-0.5 text-[58px] font-semibold leading-[1.1] tracking-[-2px] text-[#371f76] sm:text-[64px]">
                    {ticket.ticket_code}
                  </p>
                  <p className="mt-1 flex items-center gap-2.5 text-2xl font-bold text-[#724f10] sm:text-[28px]">
                    <span aria-hidden="true" className="h-[3px] w-5 rounded-full bg-[#724f10]" />
                    <span>{ticket.counter?.name ?? "Counter tujuan"}</span>
                    <span aria-hidden="true" className="h-[3px] w-5 rounded-full bg-[#724f10]" />
                  </p>
                  {ticket.call_count > 1 && ticket.status === "called" ? (
                    <p className="mt-1 text-xs font-medium text-[#525252]">
                      Panggilan ke-{ticket.call_count} · Segera menuju counter
                    </p>
                  ) : null}
                </section>
              ) : null}

              {/* COMPLETED */}
              {ticket.status === "completed" ? (
                <section
                  aria-label="Pelayanan selesai"
                  className={cx(glassCardClass, "flex flex-col gap-3 p-5 text-center sm:p-6")}
                >
                  <p className="text-[15px] font-semibold text-[#371f76]">
                    Pelayanan selesai. Terima kasih sudah berkunjung ke Raja Emas Indonesia.
                  </p>
                </section>
              ) : null}

              {/* SKIPPED / CANCELLED */}
              {ticket.status === "skipped" ? (
                <Alert tone="warning" title="Antrian sudah terlewat">
                  <div className="space-y-3">
                    <p>
                      Nomor antrian Anda sudah terlewat. Silakan hubungi petugas counter untuk konfirmasi atau ambil nomor antrian baru.
                    </p>
                    <a
                      href="/kiosk"
                      className="inline-flex h-9 items-center justify-center rounded-full bg-[#371f76] px-4 text-xs font-semibold text-white transition hover:bg-[#5436aa]"
                    >
                      Ambil nomor baru
                    </a>
                  </div>
                </Alert>
              ) : null}
              {ticket.status === "cancelled" ? (
                <Alert tone="danger" title="Tiket telah dibatalkan">
                  Nomor antrian ini tidak dapat digunakan kembali. Silakan ambil tiket baru bila masih membutuhkan layanan.
                </Alert>
              ) : null}
            </div>

            {/* Right / Detail Column */}
            <div className="flex flex-col gap-5">
              <section
                aria-labelledby="dt-heading"
                className={cx(glassCardClass, "flex flex-col gap-3 p-5 sm:p-6")}
              >
                <h2 id="dt-heading" className="text-lg font-bold text-[#0f052c]">
                  Detail antrian
                </h2>
                <dl className="m-0 flex flex-col">
                  {detailRows.map((row, idx) => (
                    <div key={row.label}>
                      <div className="flex items-start justify-between gap-3 py-2.5">
                        <dt className="shrink-0 text-[15px] text-[#525252]">{row.label}</dt>
                        <dd className="m-0 text-right text-[15px] font-medium text-[#0f052c]">
                          {row.value}
                        </dd>
                      </div>
                      {idx < detailRows.length - 1 ? (
                        <div role="presentation" className="h-px bg-[#eceafe]" />
                      ) : null}
                    </div>
                  ))}
                </dl>
              </section>

              {ticket.status === "waiting" ? (
                <div className="flex flex-col gap-3">
                  {actionError ? <Alert tone="danger">{actionError}</Alert> : null}
                  <button
                    type="button"
                    onClick={() => setCancelOpen(true)}
                    className="inline-flex h-12 w-full items-center justify-center rounded-full border border-[#dc2626] bg-transparent px-5 text-sm font-semibold text-[#b91c1c] transition hover:bg-red-50/70 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-red-200"
                  >
                    Batalkan antrian
                  </button>
                </div>
              ) : null}
            </div>
          </div>
        )}
      </main>

      {/* Cancel Confirmation Modal */}
      {cancelOpen ? (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-6">
          <button
            type="button"
            aria-label="Tutup"
            onClick={() => {
              if (!cancelling) setCancelOpen(false);
            }}
            className="absolute inset-0 bg-[#0f052c]/40 backdrop-blur-[2px]"
          />
          <section
            role="dialog"
            aria-modal="true"
            aria-labelledby="cx-t"
            className="relative w-full max-w-sm rounded-3xl bg-white p-6 shadow-[0_24px_64px_rgba(15,5,44,0.24)]"
          >
            <h2 id="cx-t" className="text-xl font-bold text-[#0f052c]">
              Batalkan antrian?
            </h2>
            <p className="mt-2 text-sm leading-relaxed text-[#525252]">
              Nomor antrian kamu akan dihapus. Kamu perlu mengambil nomor antrian baru jika ingin dilayani.
            </p>
            {actionError ? <div className="mt-3"><Alert tone="danger">{actionError}</Alert></div> : null}
            <div className="mt-5 grid grid-cols-2 gap-3">
              <button
                type="button"
                disabled={cancelling}
                onClick={() => void cancelTicket()}
                className="inline-flex h-10 w-full items-center justify-center rounded-full border border-[#dc2626] bg-transparent px-4 text-sm font-semibold text-[#b91c1c] transition hover:bg-red-50 disabled:opacity-40"
              >
                {cancelling ? "Membatalkan..." : "Ya, batalkan"}
              </button>
              <button
                type="button"
                disabled={cancelling}
                onClick={() => setCancelOpen(false)}
                className="inline-flex h-10 w-full items-center justify-center rounded-full bg-[#371f76] px-4 text-sm font-semibold text-[#f6f6ff] transition hover:bg-[#5436aa] disabled:opacity-40"
              >
                Kembali
              </button>
            </div>
          </section>
        </div>
      ) : null}
    </div>
  );
}
