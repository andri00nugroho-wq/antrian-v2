"use client";

import { useRouter } from "next/navigation";
import { useCallback, useEffect, useState, type FormEvent } from "react";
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
import { getYouTubeVideoId, youtubeEmbedUrl } from "@/lib/video";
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



export function WaTemplatesEditorCard({ branches }: { branches: Array<{ branch_id: Id; branch_code: string; branch_name: string }> }) {
  const [selectedBranchId, setSelectedBranchId] = useState<string>("global");
  const [templateState, setTemplateState] = useState<SuperadminWaTemplates | null>(null);
  const [draft, setDraft] = useState<Record<string, string>>({});
  const [metaDraft, setMetaDraft] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [resetting, setResetting] = useState(false);
  const [error, setError] = useState<unknown>(null);
  const [notice, setNotice] = useState<Notice | null>(null);

  const loadTemplates = useCallback(async (target: string) => {
    setLoading(true);
    setError(null);
    try {
      const result = await api.superadminWaTemplates(target === "global" ? null : target);
      setTemplateState(result);
      setDraft({ ...result.defaults, ...result.templates });
      setMetaDraft({ ticket: "", called: "", reminder: "", completed: "", ...(result.meta_templates ?? {}) });
    } catch (err) {
      setError(err);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadTemplates(selectedBranchId);
  }, [loadTemplates, selectedBranchId]);

  const handleSave = async (event: FormEvent) => {
    event.preventDefault();
    setSaving(true);
    setNotice(null);
    try {
      const updated = await api.updateSuperadminWaTemplates({
        branch_id: selectedBranchId === "global" ? null : selectedBranchId,
        templates: draft,
        meta_templates: metaDraft,
      });
      setTemplateState(updated);
      setDraft({ ...updated.defaults, ...updated.templates });
      setMetaDraft({ ticket: "", called: "", reminder: "", completed: "", ...(updated.meta_templates ?? {}) });
      setNotice({
        tone: "success",
        message:
          selectedBranchId === "global"
            ? "Template pesan WhatsApp global berhasil disimpan."
            : "Template pesan WhatsApp cabang berhasil disimpan.",
      });
    } catch (err) {
      setNotice({ tone: "danger", message: errorMessage(err) });
    } finally {
      setSaving(false);
    }
  };

  const handleReset = async () => {
    setResetting(true);
    setNotice(null);
    try {
      const updated = await api.updateSuperadminWaTemplates({
        branch_id: selectedBranchId === "global" ? null : selectedBranchId,
        reset_to_default: true,
      });
      setTemplateState(updated);
      setDraft({ ...updated.defaults, ...updated.templates });
      setMetaDraft({ ticket: "", called: "", reminder: "", completed: "", ...(updated.meta_templates ?? {}) });
      setNotice({
        tone: "success",
        message:
          selectedBranchId === "global"
            ? "Template WhatsApp global dikembalikan ke bawaan sistem."
            : "Template cabang dikembalikan mengikuti default global.",
      });
    } catch (err) {
      setNotice({ tone: "danger", message: errorMessage(err) });
    } finally {
      setResetting(false);
    }
  };

  return (
    <Card className="p-5 sm:p-6">
      <div className="flex flex-wrap items-start justify-between gap-4 border-b border-line pb-4">
        <div className="flex items-start gap-3">
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-gold-soft text-gold-dark">
            <Icon name="whatsapp" size="lg" />
          </span>
          <div>
            <h2 className="text-base font-black text-ink">Pengaturan Template Pesan WhatsApp</h2>
            <p className="mt-0.5 text-xs leading-relaxed text-muted">
              Atur format pesan WhatsApp untuk default seluruh cabang atau khusus cabang tertentu. Jangan hapus teks di dalam tanda {"{ }"}.
            </p>
          </div>
        </div>
        {templateState ? (
          selectedBranchId === "global" ? (
            <Badge tone="info">Standar Pusat</Badge>
          ) : templateState.is_branch_override ? (
            <Badge tone="gold">Khusus Cabang Ini</Badge>
          ) : (
            <Badge tone="success">Mengikuti Pusat</Badge>
          )
        ) : null}
      </div>

      <div className="mt-4 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div className="w-full sm:max-w-sm">
          <Field label="Target Pengaturan Template" htmlFor="superadmin-wa-template-scope">
            <Select
              id="superadmin-wa-template-scope"
              value={selectedBranchId}
              onChange={(event) => {
                setNotice(null);
                setSelectedBranchId(event.target.value);
              }}
            >
              <option value="global">Pusat (Berlaku Semua Cabang)</option>
              {branches.map((branch) => (
                <option key={branch.branch_id} value={String(branch.branch_id)}>
                  {formatBranchDisplayName(branch.branch_name)} ({branch.branch_code})
                </option>
              ))}
            </Select>
          </Field>
        </div>
        <Button
          type="button"
          variant="outline"
          loading={resetting}
          disabled={loading || saving}
          onClick={() => void handleReset()}
        >
          {selectedBranchId === "global" ? "Kembalikan ke Standar" : "Ikuti Standar Pusat"}
        </Button>
      </div>

      {notice ? (
        <div className="mt-4">
          <Alert tone={notice.tone}>{notice.message}</Alert>
        </div>
      ) : null}

      {loading ? (
        <div className="mt-5">
          <LoadingState label="Memuat template pesan WhatsApp..." />
        </div>
      ) : error ? (
        <div className="mt-5">
          <ErrorState error={error} onRetry={() => void loadTemplates(selectedBranchId)} />
        </div>
      ) : (
        <form className="mt-5 space-y-5" onSubmit={handleSave}>
          <div className="grid gap-4 xl:grid-cols-2">
            {WA_TEMPLATE_FIELDS.map((field) => (
              <div key={field.key} className="rounded-2xl border border-line bg-slate-50/50 p-4">
                <Field label={field.label} htmlFor={`superadmin-wa-tpl-${field.key}`} required hint={field.description}>
                  <Textarea
                    id={`superadmin-wa-tpl-${field.key}`}
                    value={draft[field.key] ?? ""}
                    onChange={(event) => setDraft((current) => ({ ...current, [field.key]: event.target.value }))}
                    rows={4}
                    required
                  />
                </Field>
                <div className="mt-3 flex flex-wrap gap-1.5">
                  {field.variables.length ? (
                    field.variables.map((variable) => <Badge key={variable}>{`{${variable}}`}</Badge>)
                  ) : (
                    <span className="text-[11px] font-semibold text-muted">Tanpa variabel</span>
                  )}
                </div>
                {field.key === "ticket" || field.key === "called" ? (
                  <div className="mt-3 border-t border-line/70 pt-3">
                    <Field
                      label="Nama Template Meta"
                      htmlFor={`superadmin-wa-meta-${field.key}`}
                      hint="Opsional: isi nama template WhatsApp yang sudah disetujui (APPROVED)."
                    >
                      <Input
                        id={`superadmin-wa-meta-${field.key}`}
                        value={metaDraft[field.key] ?? ""}
                        onChange={(event) => setMetaDraft((current) => ({ ...current, [field.key]: event.target.value }))}
                        placeholder="Contoh: tiket_antrian_rei"
                        maxLength={120}
                      />
                    </Field>
                  </div>
                ) : null}
              </div>
            ))}
          </div>
          <div className="flex justify-end">
            <Button type="submit" icon="check" loading={saving} disabled={resetting}>
              Simpan Template Pesan
            </Button>
          </div>
        </form>
      )}
    </Card>
  );
}

export function TvVideoEditorCard({ branches }: { branches: Array<{ branch_id: Id; branch_code: string; branch_name: string }> }) {
  const [selectedBranchId, setSelectedBranchId] = useState<string>("global");
  const [videoState, setVideoState] = useState<SuperadminTvVideo | null>(null);
  const [enabled, setEnabled] = useState(false);
  const [url, setUrl] = useState("");
  const [title, setTitle] = useState("Informasi Raja Emas Indonesia");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [resetting, setResetting] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [error, setError] = useState<unknown>(null);
  const [notice, setNotice] = useState<Notice | null>(null);
  const hasUploadedVideo = /^\/api\/media\//.test(url);
  const youtubeVideoId = getYouTubeVideoId(url);
  const hasVideoSource = Boolean(url.trim());

  const loadVideo = useCallback(async (target: string) => {
    setLoading(true);
    setError(null);
    try {
      const result = await api.superadminTvVideo(target === "global" ? null : target);
      setVideoState(result);
      setEnabled(result.enabled);
      setUrl(result.url);
      setTitle(result.title || "Informasi Raja Emas Indonesia");
    } catch (err) {
      setError(err);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadVideo(selectedBranchId);
  }, [loadVideo, selectedBranchId]);

  const handleSave = async (event: FormEvent) => {
    event.preventDefault();
    const cleanUrl = url.trim();
    if (enabled && !getYouTubeVideoId(cleanUrl) && !/^\/api\/media\/[a-f0-9]{32}\.(?:mp4|webm)$/.test(cleanUrl)) {
      setNotice({ tone: "danger", message: "Masukkan URL YouTube yang valid jika video TV diaktifkan." });
      return;
    }
    setSaving(true);
    setNotice(null);
    try {
      const updated = await api.updateSuperadminTvVideo({
        branch_id: selectedBranchId === "global" ? null : selectedBranchId,
        enabled,
        url: cleanUrl,
        title: title.trim() || "Informasi Raja Emas Indonesia",
      });
      setVideoState(updated);
      setEnabled(updated.enabled);
      setUrl(updated.url);
      setTitle(updated.title);
      setNotice({
        tone: "success",
        message:
          selectedBranchId === "global"
            ? "Tautan video TV global berhasil disimpan."
            : "Tautan video TV cabang berhasil disimpan.",
      });
    } catch (err) {
      setNotice({ tone: "danger", message: errorMessage(err) });
    } finally {
      setSaving(false);
    }
  };

  const handleReset = async () => {
    setResetting(true);
    setNotice(null);
    try {
      const updated = await api.updateSuperadminTvVideo({
        branch_id: selectedBranchId === "global" ? null : selectedBranchId,
        reset_to_default: true,
      });
      setVideoState(updated);
      setEnabled(updated.enabled);
      setUrl(updated.url);
      setTitle(updated.title);
      setNotice({
        tone: "success",
        message:
          selectedBranchId === "global"
            ? "Video TV global dinonaktifkan dan dikembalikan ke default."
            : "Video TV cabang dikembalikan mengikuti default global.",
      });
    } catch (err) {
      setNotice({ tone: "danger", message: errorMessage(err) });
    } finally {
      setResetting(false);
    }
  };

  const handleDeleteVideo = async () => {
    setDeleting(true);
    setNotice(null);
    try {
      const updated = await api.updateSuperadminTvVideo({
        branch_id: selectedBranchId === "global" ? null : selectedBranchId,
        enabled: false,
        url: "",
        title: "Informasi Raja Emas Indonesia",
      });
      setVideoState(updated);
      setEnabled(updated.enabled);
      setUrl(updated.url);
      setTitle(updated.title || "Informasi Raja Emas Indonesia");
      setNotice({
        tone: "success",
        message:
          selectedBranchId === "global"
            ? "Video TV global berhasil dihapus dan tidak lagi ditampilkan di TV."
            : "Video TV cabang berhasil dihapus dan tidak lagi ditampilkan di TV.",
      });
    } catch (err) {
      setNotice({ tone: "danger", message: errorMessage(err) });
    } finally {
      setDeleting(false);
    }
  };

  return (
    <Card className="p-5 sm:p-6">
      <div className="flex flex-wrap items-start justify-between gap-4 border-b border-line pb-4">
        <div className="flex items-start gap-3">
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-purple-50 text-purple-700">
            <Icon name="play" size="lg" />
          </span>
          <div>
            <h2 className="text-base font-black text-ink">Pengaturan Video TV</h2>
            <p className="mt-0.5 text-xs leading-relaxed text-muted">
              Masukkan tautan YouTube agar video dapat diputar di layar TV cabang.
            </p>
          </div>
        </div>
        {videoState ? (
          selectedBranchId === "global" ? (
            <Badge tone="info">Standar Pusat</Badge>
          ) : videoState.is_branch_override ? (
            <Badge tone="gold">Khusus Cabang Ini</Badge>
          ) : (
            <Badge tone="success">Mengikuti Pusat</Badge>
          )
        ) : null}
      </div>

      <div className="mt-4 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div className="w-full sm:max-w-sm">
          <Field label="Target Pengaturan Video TV" htmlFor="superadmin-tv-video-scope">
            <Select
              id="superadmin-tv-video-scope"
              value={selectedBranchId}
              onChange={(event) => {
                setNotice(null);
                setSelectedBranchId(event.target.value);
              }}
            >
              <option value="global">Pusat (Berlaku Semua Cabang)</option>
              {branches.map((branch) => (
                <option key={branch.branch_id} value={String(branch.branch_id)}>
                  {formatBranchDisplayName(branch.branch_name)} ({branch.branch_code})
                </option>
              ))}
            </Select>
          </Field>
        </div>
        <Button
          type="button"
          variant="outline"
          loading={resetting}
          disabled={loading || saving || deleting}
          onClick={() => void handleReset()}
        >
          {selectedBranchId === "global" ? "Kembalikan ke Standar" : "Ikuti Standar Pusat"}
        </Button>
      </div>

      {notice ? (
        <div className="mt-4">
          <Alert tone={notice.tone}>{notice.message}</Alert>
        </div>
      ) : null}

      {loading ? (
        <div className="mt-5">
          <LoadingState label="Memuat pengaturan video TV..." />
        </div>
      ) : error ? (
        <div className="mt-5">
          <ErrorState error={error} onRetry={() => void loadVideo(selectedBranchId)} />
        </div>
      ) : (
        <form className="mt-5 space-y-5" onSubmit={handleSave}>
          <label className="flex items-start gap-3 rounded-xl border border-line bg-slate-50/70 p-4">
            <input
              type="checkbox"
              checked={enabled}
              onChange={(event) => setEnabled(event.target.checked)}
              className="mt-0.5 h-4 w-4 rounded border-line text-brand focus:ring-brand"
            />
            <span>
              <span className="block text-sm font-extrabold text-ink">Tampilkan video di TV</span>
              <span className="mt-0.5 block text-xs text-muted">
                Video diputar berulang pada layar TV.
              </span>
            </span>
          </label>

          <div className="space-y-2">
            <Field label="URL video YouTube" htmlFor="superadmin-tv-video-url" required={enabled}>
              <Input
                id="superadmin-tv-video-url"
                value={url}
                onChange={(event) => setUrl(event.target.value)}
                placeholder="https://www.youtube.com/watch?v=..."
                maxLength={2048}
                required={enabled}
              />
            </Field>
            <p className="text-xs leading-relaxed text-muted">
              Gunakan video publik atau tidak terdaftar dan pastikan pemilik mengizinkan penyematan (embed).
            </p>
            {hasVideoSource ? (
              <Button
                type="button"
                variant="outline"
                loading={deleting}
                disabled={saving || resetting || deleting}
                className="border-red-300 text-red-700 hover:bg-red-50"
                onClick={() => void handleDeleteVideo()}
              >
                {deleting ? "Menghapus" : "Hapus video"}
              </Button>
            ) : null}
          </div>

          <Field label="Judul video" htmlFor="superadmin-tv-video-title" required>
            <Input
              id="superadmin-tv-video-title"
              value={title}
              onChange={(event) => setTitle(event.target.value)}
              placeholder="Informasi Raja Emas Indonesia"
              maxLength={120}
              required
            />
          </Field>

          {youtubeVideoId ? (
            <div className="overflow-hidden rounded-2xl border border-line bg-navy">
              <iframe
                key={youtubeVideoId}
                src={youtubeEmbedUrl(youtubeVideoId)}
                title="Pratinjau video TV"
                allow="autoplay; encrypted-media; picture-in-picture"
                referrerPolicy="strict-origin-when-cross-origin"
                loading="lazy"
                className="aspect-video max-h-72 w-full bg-navy"
              />
            </div>
          ) : hasUploadedVideo ? (
            <div className="overflow-hidden rounded-2xl border border-line bg-navy">
              <video
                key={url}
                src={mediaUrl(url)}
                controls
                preload="metadata"
                className="aspect-video max-h-72 w-full bg-navy object-contain"
                aria-label="Pratinjau video TV"
              />
            </div>
          ) : null}

          <div className="flex justify-end">
            <Button type="submit" icon="check" loading={saving} disabled={resetting || deleting}>
              Simpan Video TV
            </Button>
          </div>
        </form>
      )}
    </Card>
  );
}

export function QueueAutomationEditorCard({ branches }: { branches: Array<{ branch_id: Id; branch_code: string; branch_name: string }> }) {
  const [selectedBranchId, setSelectedBranchId] = useState<string>("global");
  const [state, setState] = useState<SuperadminQueueAutomation | null>(null);
  const [reminderEnabled, setReminderEnabled] = useState(true);
  const [reminderThreshold, setReminderThreshold] = useState("3");
  const [qrTtlSeconds, setQrTtlSeconds] = useState("300");
  const [sessionTtlSeconds, setSessionTtlSeconds] = useState("600");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [resetting, setResetting] = useState(false);
  const [error, setError] = useState<unknown>(null);
  const [notice, setNotice] = useState<Notice | null>(null);

  const loadAutomation = useCallback(async (target: string) => {
    setLoading(true);
    setError(null);
    try {
      const result = await api.superadminQueueAutomation(target === "global" ? null : target);
      setState(result);
      setReminderEnabled(result.reminder_enabled);
      setReminderThreshold(String(result.reminder_threshold));
      setQrTtlSeconds(String(result.qr_ttl_seconds));
      setSessionTtlSeconds(String(result.session_ttl_seconds));
    } catch (err) {
      setError(err);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadAutomation(selectedBranchId);
  }, [loadAutomation, selectedBranchId]);

  const handleSave = async (event: FormEvent) => {
    event.preventDefault();
    const threshold = Number(reminderThreshold);
    const qrTtl = Number(qrTtlSeconds);
    const sessionTtl = Number(sessionTtlSeconds);
    if (!Number.isInteger(threshold) || threshold < 1 || threshold > 20) {
      setNotice({ tone: "danger", message: "Ambang pengingat harus berupa angka bulat 1-20." });
      return;
    }
    if (!Number.isInteger(qrTtl) || qrTtl < 30 || qrTtl > 3600) {
      setNotice({ tone: "danger", message: "Masa berlaku QR harus berupa angka bulat 30-3.600 detik." });
      return;
    }
    if (!Number.isInteger(sessionTtl) || sessionTtl < 60 || sessionTtl > 3600) {
      setNotice({ tone: "danger", message: "Masa berlaku sesi harus berupa angka bulat 60-3.600 detik." });
      return;
    }
    setSaving(true);
    setNotice(null);
    try {
      const updated = await api.updateSuperadminQueueAutomation({
        branch_id: selectedBranchId === "global" ? null : selectedBranchId,
        reminder_enabled: reminderEnabled,
        reminder_threshold: threshold,
        qr_ttl_seconds: qrTtl,
        session_ttl_seconds: sessionTtl,
      });
      setState(updated);
      setReminderEnabled(updated.reminder_enabled);
      setReminderThreshold(String(updated.reminder_threshold));
      setQrTtlSeconds(String(updated.qr_ttl_seconds));
      setSessionTtlSeconds(String(updated.session_ttl_seconds));
      setNotice({
        tone: "success",
        message:
          selectedBranchId === "global"
            ? "Pengaturan otomasi & masa berlaku QR/sesi global berhasil disimpan."
            : "Pengaturan otomasi & masa berlaku QR/sesi cabang berhasil disimpan.",
      });
    } catch (err) {
      setNotice({ tone: "danger", message: errorMessage(err) });
    } finally {
      setSaving(false);
    }
  };

  const handleReset = async () => {
    setResetting(true);
    setNotice(null);
    try {
      const updated = await api.updateSuperadminQueueAutomation({
        branch_id: selectedBranchId === "global" ? null : selectedBranchId,
        reset_to_default: true,
      });
      setState(updated);
      setReminderEnabled(updated.reminder_enabled);
      setReminderThreshold(String(updated.reminder_threshold));
      setQrTtlSeconds(String(updated.qr_ttl_seconds));
      setSessionTtlSeconds(String(updated.session_ttl_seconds));
      setNotice({
        tone: "success",
        message:
          selectedBranchId === "global"
            ? "Pengaturan otomasi global dikembalikan ke bawaan sistem."
            : "Pengaturan otomasi cabang dikembalikan mengikuti default global.",
      });
    } catch (err) {
      setNotice({ tone: "danger", message: errorMessage(err) });
    } finally {
      setResetting(false);
    }
  };

  return (
    <Card className="p-5 sm:p-6">
      <div className="flex flex-wrap items-start justify-between gap-4 border-b border-line pb-4">
        <div className="flex items-start gap-3">
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-blue-50 text-blue-600">
            <Icon name="clock" size="lg" />
          </span>
          <div>
            <h2 className="text-base font-black text-ink">Otomasi Pengingat &amp; Masa Berlaku Sesi</h2>
            <p className="mt-0.5 text-xs leading-relaxed text-muted">
              Atur pengingat WhatsApp, ambang pengingat antrian, dan batas waktu sesi untuk seluruh cabang atau cabang tertentu.
            </p>
          </div>
        </div>
        {state ? (
          selectedBranchId === "global" ? (
            <Badge tone="info">Standar Pusat</Badge>
          ) : state.is_branch_override ? (
            <Badge tone="gold">Khusus Cabang Ini</Badge>
          ) : (
            <Badge tone="success">Mengikuti Pusat</Badge>
          )
        ) : null}
      </div>

      <div className="mt-4 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div className="w-full sm:max-w-sm">
          <Field label="Target Pengaturan Otomasi" htmlFor="superadmin-automation-scope">
            <Select
              id="superadmin-automation-scope"
              value={selectedBranchId}
              onChange={(event) => {
                setNotice(null);
                setSelectedBranchId(event.target.value);
              }}
            >
              <option value="global">Pusat (Berlaku Semua Cabang)</option>
              {branches.map((branch) => (
                <option key={branch.branch_id} value={String(branch.branch_id)}>
                  {formatBranchDisplayName(branch.branch_name)} ({branch.branch_code})
                </option>
              ))}
            </Select>
          </Field>
        </div>
        <Button
          type="button"
          variant="outline"
          loading={resetting}
          disabled={loading || saving}
          onClick={() => void handleReset()}
        >
          {selectedBranchId === "global" ? "Kembalikan ke Standar" : "Ikuti Standar Pusat"}
        </Button>
      </div>

      {notice ? (
        <div className="mt-4">
          <Alert tone={notice.tone}>{notice.message}</Alert>
        </div>
      ) : null}

      {loading ? (
        <div className="mt-5">
          <LoadingState label="Memuat pengaturan otomasi..." />
        </div>
      ) : error ? (
        <div className="mt-5">
          <ErrorState error={error} onRetry={() => void loadAutomation(selectedBranchId)} />
        </div>
      ) : (
        <form className="mt-5 space-y-5" onSubmit={handleSave}>
          <label className="flex items-start gap-3 rounded-xl border border-line bg-slate-50/70 p-4">
            <input
              type="checkbox"
              checked={reminderEnabled}
              onChange={(event) => setReminderEnabled(event.target.checked)}
              className="mt-0.5 h-4 w-4 rounded border-line text-brand focus:ring-brand"
            />
            <span>
              <span className="block text-sm font-extrabold text-ink">Aktifkan pengingat WhatsApp</span>
              <span className="mt-0.5 block text-xs text-muted">
                Kirim pengingat otomatis ketika posisi antrian mencapai ambang yang ditentukan.
              </span>
            </span>
          </label>

          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Ambang pengingat" htmlFor="superadmin-reminder-threshold" required hint="1-20 antrian sebelum dipanggil.">
              <Input
                id="superadmin-reminder-threshold"
                type="number"
                min={1}
                max={20}
                step={1}
                value={reminderThreshold}
                onChange={(event) => setReminderThreshold(event.target.value)}
                required
              />
            </Field>
            <Field label="Masa berlaku sesi" htmlFor="superadmin-session-ttl" required hint="60-3.600 detik.">
              <Input
                id="superadmin-session-ttl"
                type="number"
                min={60}
                max={3600}
                step={1}
                value={sessionTtlSeconds}
                onChange={(event) => setSessionTtlSeconds(event.target.value)}
                required
              />
            </Field>
          </div>

          <div className="flex justify-end">
            <Button type="submit" icon="check" loading={saving} disabled={resetting}>
              Simpan Otomasi
            </Button>
          </div>
        </form>
      )}
    </Card>
  );
}
