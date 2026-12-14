"use client";

import { useCallback, useEffect, useState } from "react";
import PublicShell from "./public-shell";
import { Icon } from "./icon";
import { Alert, Button, Card, EmptyState, ErrorState, Field, LoadingState, Textarea, cx } from "./ui";
import { ApiError, api } from "@/lib/api";
import { errorMessage, formatBranchDisplayName } from "@/lib/format";
import type { TicketRatingInfo } from "@/lib/types";

export default function TicketRating({ token }: { token: string }) {
  const [info, setInfo] = useState<TicketRatingInfo | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<unknown>(null);
  const [rating, setRating] = useState(0);
  const [comment, setComment] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [submitted, setSubmitted] = useState(false);

  const loadInfo = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const result = await api.ticketRatingInfo(token);
      setInfo(result);
      setRating(result.satisfaction_rating ?? 0);
      setComment(result.satisfaction_comment ?? "");
      setSubmitted(Boolean(result.satisfaction_rating));
    } catch (err) {
      setInfo(null);
      setError(err);
    } finally {
      setLoading(false);
    }
  }, [token]);

  useEffect(() => {
    void loadInfo();
  }, [loadInfo]);

  const submitRating = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!rating) {
      setSubmitError("Pilih penilaian dari 1 sampai 5 bintang.");
      return;
    }
    setSubmitting(true);
    setSubmitError(null);
    try {
      const updated = await api.surveyTicket(token, rating, comment.trim() || undefined);
      setInfo((current) =>
        current
          ? {
              ...current,
              satisfaction_rating: updated.satisfaction_rating ?? rating,
              satisfaction_comment: updated.satisfaction_comment ?? (comment.trim() || null),
            }
          : current
      );
      setSubmitted(true);
    } catch (err) {
      setSubmitError(errorMessage(err));
    } finally {
      setSubmitting(false);
    }
  };

  const isUnavailable = error instanceof ApiError && error.status === 410;

  return (
    <PublicShell trackingMode>
      <div className="public-pattern">
        <div className="mx-auto max-w-2xl px-4 py-10 sm:px-6 sm:py-14">
          {loading ? (
            <Card><LoadingState label="Memuat halaman penilaian..." /></Card>
          ) : error ? (
            isUnavailable ? (
              <Card>
                <EmptyState
                  icon="clock"
                  title="Tautan Penilaian Tidak Tersedia"
                  description={errorMessage(error)}
                />
              </Card>
            ) : (
              <Card className="p-6"><ErrorState error={error} onRetry={() => void loadInfo()} /></Card>
            )
          ) : !info ? (
            <Card><EmptyState icon="ticket" title="Tiket tidak ditemukan" description="Periksa kembali tautan penilaian yang Anda buka." /></Card>
          ) : (
            <Card className="overflow-hidden border-0 bg-white shadow-[0_24px_60px_-30px_rgba(25,15,46,0.35)]">
              <div className="bg-navy px-6 py-6 text-white sm:px-8">
                <p className="text-[11px] font-extrabold uppercase tracking-[0.2em] text-gold">Penilaian Pelayanan</p>
                <h1 className="mt-1.5 text-2xl font-black tracking-tight sm:text-3xl">Bagaimana pengalaman pelayanan Anda?</h1>
                <p className="mt-1 text-xs font-semibold text-slate-300">{formatBranchDisplayName(info.branch_name)}</p>
              </div>

              <div className="space-y-6 p-6 sm:p-8">
                <div className="grid gap-3 rounded-2xl border border-line bg-slate-50/80 p-4 sm:grid-cols-3">
                  <div>
                    <p className="text-[10px] font-extrabold uppercase tracking-wider text-muted">Nomor antrian</p>
                    <p className="mt-1 font-mono text-xl font-black text-brand">{info.ticket_code}</p>
                  </div>
                  <div>
                    <p className="text-[10px] font-extrabold uppercase tracking-wider text-muted">Layanan</p>
                    <p className="mt-1 text-sm font-extrabold text-ink">{info.service_name}</p>
                  </div>
                  <div>
                    <p className="text-[10px] font-extrabold uppercase tracking-wider text-muted">Petugas yang melayani</p>
                    <p className="mt-1 text-sm font-extrabold text-ink">{info.staff_name || info.counter_name || "Petugas Counter"}</p>
                  </div>
                </div>

                <Alert tone="info" title="Penilaian pelayanan tersedia di Monitor-CS">
                  Terima kasih telah berkunjung ke Raja Emas Indonesia. Penilaian pelayanan saat ini dikelola melalui sistem Monitor-CS.
                </Alert>
              </div>
            </Card>
          )}
        </div>
      </div>
    </PublicShell>
  );
}
