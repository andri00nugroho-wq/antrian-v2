"use client";

import { useCallback, useEffect, useRef, useState, type FormEvent } from "react";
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
  Checkbox,
  NoticeAlert,
  RefreshButton,
  TABLE_CELL,
  TABLE_HEAD,
  TICKET_STATUSES,
  businessDateInputValue,
  sameId,
  useAdminSession,
  useRemoteData,
  type Notice,
  type StaffRole,
} from "@/components/admin/admin-shell";
import { api, setStoredUser } from "@/lib/api";
import { errorMessage, formatBranchDisplayName, formatDate, formatDateTime, formatTime } from "@/lib/format";
import type {
  AdminDashboard,
  AdminStaff,
  AdminTicketList,
  BranchIdentity,
  Counter,
  GoldPriceData,
  Id,
  Service,
  Setting,
  Ticket,
  TicketStatus,
  User,
} from "@/lib/types";


type SettingsDraft = {
  business_name: string;
  business_address: string;
  opening_time: string;
  closing_time: string;
  booking_slot_capacity: string;
};

function settingMap(settings: Setting[]): Record<string, unknown> {
  return Object.fromEntries(settings.map((setting) => [setting.key, setting.value]));
}

function stringSetting(values: Record<string, unknown>, key: string, fallback: string): string {
  return typeof values[key] === "string" ? values[key] as string : fallback;
}

function numberSetting(values: Record<string, unknown>, key: string, fallback: number): string {
  const value = values[key];
  return typeof value === "number" || typeof value === "string" ? String(value) : String(fallback);
}

function settingsDraft(settings: Setting[]): SettingsDraft {
  const values = settingMap(settings);
  return {
    business_name: stringSetting(values, "business_name", "Sistem Antrian Emas"),
    business_address: stringSetting(values, "business_address", ""),
    opening_time: stringSetting(values, "opening_time", "08:00").slice(0, 5),
    closing_time: stringSetting(values, "closing_time", "17:00").slice(0, 5),
    booking_slot_capacity: numberSetting(values, "booking_slot_capacity", 10),
  };
}


export function SettingsSection({ branch, currentUser }: { branch?: BranchIdentity | null; currentUser: User }) {
  const resource = useRemoteData<Setting[]>(() => api.adminSettings(), []);
  const [draft, setDraft] = useState<SettingsDraft | null>(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<Notice | null>(null);
  const dirtyRef = useRef(false);

  const [passwordChangeCount, setPasswordChangeCount] = useState<number>(currentUser.password_change_count ?? 0);
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [changingPassword, setChangingPassword] = useState(false);
  const [passwordError, setPasswordError] = useState<string | null>(null);
  const [passwordNotice, setPasswordNotice] = useState<string | null>(null);

  useEffect(() => {
    setPasswordChangeCount(currentUser.password_change_count ?? 0);
  }, [currentUser.password_change_count]);

  const maxPasswordChanges = 3;
  const remainingPasswordChanges = Math.max(0, maxPasswordChanges - passwordChangeCount);
  const passwordLimitReached = passwordChangeCount >= maxPasswordChanges;

  useEffect(() => {
    if (!resource.data) return;
    if (!dirtyRef.current) setDraft(settingsDraft(resource.data));
  }, [resource.data]);

  const update = <K extends keyof SettingsDraft>(key: K, value: SettingsDraft[K]) => {
    dirtyRef.current = true;
    setDraft((current) => current ? { ...current, [key]: value } : current);
  };

  const save = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!draft) return;
    if (!/^\d{2}:\d{2}$/.test(draft.opening_time) || !/^\d{2}:\d{2}$/.test(draft.closing_time)) {
      setError("Jam buka dan jam tutup harus menggunakan format HH:MM.");
      return;
    }
    if (draft.opening_time >= draft.closing_time) {
      setError("Jam tutup harus setelah jam buka.");
      return;
    }
    setSaving(true);
    setError(null);
    setNotice(null);
    const payload: Record<string, unknown> = {
      business_name: branch?.name ? formatBranchDisplayName(branch.name) : draft.business_name.trim(),
      business_address: draft.business_address.trim(),
      opening_time: draft.opening_time,
      closing_time: draft.closing_time,
    };
    try {
      const result = await api.updateSettings(payload);
      dirtyRef.current = false;
      setDraft(settingsDraft(result));
      setNotice({ tone: "success", message: "Pengaturan cabang berhasil disimpan." });
      await resource.reload(true);
    } catch (failure) {
      setError(errorMessage(failure));
    } finally {
      setSaving(false);
    }
  };

  const submitPasswordChange = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (passwordLimitReached) return;
    if (!currentPassword) {
      setPasswordError("Masukkan password saat ini.");
      return;
    }
    if (newPassword.length < 8) {
      setPasswordError("Password baru minimal 8 karakter.");
      return;
    }
    if (newPassword !== confirmPassword) {
      setPasswordError("Konfirmasi password baru tidak sama.");
      return;
    }
    setChangingPassword(true);
    setPasswordError(null);
    setPasswordNotice(null);
    try {
      const updatedUser = await api.changePassword(currentPassword, newPassword);
      setStoredUser(updatedUser);
      const nextCount = updatedUser.password_change_count ?? passwordChangeCount + 1;
      setPasswordChangeCount(nextCount);
      setCurrentPassword("");
      setNewPassword("");
      setConfirmPassword("");
      const sisa = Math.max(0, maxPasswordChanges - nextCount);
      setPasswordNotice(
        sisa > 0
          ? `Password berhasil diubah. Sisa kesempatan ubah password: ${sisa} dari ${maxPasswordChanges} kali.`
          : "Password berhasil diubah. Batas 3 kali ubah password kini telah tercapai.",
      );
    } catch (failure) {
      setPasswordError(errorMessage(failure));
    } finally {
      setChangingPassword(false);
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader eyebrow="Konfigurasi sistem" title="Pengaturan" description="Atur identitas cabang, jam operasional, dan keamanan password akun." actions={<RefreshButton loading={resource.refreshing} onClick={() => void resource.reload(true)} />} />
      {notice ? <NoticeAlert notice={notice} onDismiss={() => setNotice(null)} /> : null}
      {resource.loading ? <Card><LoadingState label="Memuat pengaturan..." /></Card> : resource.error && !draft ? <Card className="p-6"><ErrorState error={resource.error} onRetry={() => void resource.reload()} /></Card> : draft ? (
        <form onSubmit={save} className="space-y-5">
          {resource.error ? <Alert tone="danger">Pengaturan terakhir masih ditampilkan. {errorMessage(resource.error)}</Alert> : null}
          {error ? <Alert tone="danger">{error}</Alert> : null}
          <Card className="p-5 sm:p-6">
            <div className="mb-5 flex items-start gap-3"><span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-brand-soft text-brand"><Icon name="store" size="lg" /></span><div><h2 className="font-black">Identitas dan jam operasional</h2><p className="mt-1 text-xs text-muted">Informasi ini digunakan pada tampilan publik dan aturan waktu layanan.</p></div></div>
            <div className="grid gap-5 lg:grid-cols-2">
              <Field label="Nama cabang" htmlFor="setting-business-name" hint="Otomatis mengikuti nama cabang yang aktif."><Input id="setting-business-name" value={branch?.name ? formatBranchDisplayName(branch.name) : draft.business_name} disabled className="cursor-not-allowed bg-slate-100 text-muted" /></Field>
              <Field label="Alamat" htmlFor="setting-business-address"><Textarea id="setting-business-address" value={draft.business_address} onChange={(event) => update("business_address", event.target.value)} rows={3} placeholder="Alamat lengkap" /></Field>
              <Field label="Jam buka" htmlFor="setting-opening" required><Input id="setting-opening" type="time" value={draft.opening_time} onChange={(event) => update("opening_time", event.target.value)} required /></Field>
              <Field label="Jam tutup" htmlFor="setting-closing" required hint="Harus setelah jam buka."><Input id="setting-closing" type="time" value={draft.closing_time} onChange={(event) => update("closing_time", event.target.value)} required /></Field>
            </div>
          </Card>
          <div className="sticky bottom-4 z-20 flex flex-col gap-3 rounded-2xl border border-line bg-white/95 p-4 shadow-lg backdrop-blur sm:flex-row sm:items-center sm:justify-between">
            <p className="text-xs font-semibold text-muted">Simpan pengaturan operasional cabang.</p>
            <Button type="submit" icon="check" loading={saving} disabled={resource.loading} className="sm:min-w-44">Simpan pengaturan</Button>
          </div>
        </form>
      ) : null}

      <Card className="p-5 sm:p-6">
        <div className="mb-5 flex flex-wrap items-start justify-between gap-3">
          <div className="flex items-start gap-3">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-amber-50 text-amber-700"><Icon name="lock" size="lg" /></span>
            <div>
              <h2 className="font-black">Ubah Password</h2>
              <p className="mt-1 text-xs text-muted">Maksimal 3 kali perubahan password mandiri. Setelah 3 kali, hubungi Admin IT untuk mengubah password.</p>
            </div>
          </div>
          <Badge tone={passwordLimitReached ? "danger" : "info"}>
            {passwordLimitReached ? `Batas tercapai (${maxPasswordChanges}/${maxPasswordChanges})` : `Sisa ${remainingPasswordChanges} dari ${maxPasswordChanges} kali`}
          </Badge>
        </div>

        {passwordNotice ? <Alert tone="success" className="mb-4">{passwordNotice}</Alert> : null}
        {passwordError ? <Alert tone="danger" className="mb-4">{passwordError}</Alert> : null}

        {passwordLimitReached ? (
          <Alert tone="warning" title="Batas ubah password tercapai">
            Anda sudah mengubah password sebanyak 3 kali. Jika ingin mengubah password lebih dari 3 kali, silakan hubungi Admin IT untuk membuka batas atau mereset password Anda.
          </Alert>
        ) : (
          <form onSubmit={submitPasswordChange} className="space-y-4">
            <div className="grid gap-4 lg:grid-cols-3">
              <Field label="Password saat ini" htmlFor="current-password" required>
                <Input id="current-password" type="password" value={currentPassword} onChange={(event) => setCurrentPassword(event.target.value)} autoComplete="current-password" placeholder="Masukkan password saat ini" required />
              </Field>
              <Field label="Password baru" htmlFor="new-password" required hint="Minimal 8 karakter.">
                <Input id="new-password" type="password" value={newPassword} onChange={(event) => setNewPassword(event.target.value)} autoComplete="new-password" placeholder="Masukkan password baru" required />
              </Field>
              <Field label="Konfirmasi password baru" htmlFor="confirm-password" required>
                <Input id="confirm-password" type="password" value={confirmPassword} onChange={(event) => setConfirmPassword(event.target.value)} autoComplete="new-password" placeholder="Ulangi password baru" required />
              </Field>
            </div>
            <div className="flex justify-end">
              <Button type="submit" icon="lock" loading={changingPassword}>Ubah password</Button>
            </div>
          </form>
        )}
      </Card>
    </div>
  );
}
