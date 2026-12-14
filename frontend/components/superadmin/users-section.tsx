"use client";

import { useRouter } from "next/navigation";
import { useCallback, useEffect, useState, type ChangeEvent, type FormEvent } from "react";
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
import { errorMessage, formatAccountSubtitle, formatBranchDisplayName, formatDate, formatDateTime, formatTime } from "@/lib/format";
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


export function UsersSection({ currentUserId }: { currentUserId: Id | null }) {
  const [branchFilter, setBranchFilter] = useState("all");
  const branches = useRemoteData<BranchListResponse>(() => api.superadminBranches(), []);
  const users = useRemoteData<User[]>(() => api.superadminUsers(branchFilter === "all" ? undefined : { branch_id: branchFilter }), [branchFilter]);
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<User | null>(null);
  const [deleting, setDeleting] = useState<User | null>(null);
  const [deleteLoading, setDeleteLoading] = useState(false);
  const [unblockingId, setUnblockingId] = useState<Id | null>(null);
  const [notice, setNotice] = useState<Notice | null>(null);

  const openCreate = () => {
    setEditing(null);
    setFormOpen(true);
  };
  const openEdit = (user: User) => {
    setEditing(user);
    setFormOpen(true);
  };
  const confirmDelete = async () => {
    if (!deleting) return;
    setDeleteLoading(true);
    try {
      await api.deleteManagedUser(deleting.id);
      setNotice({ tone: "success", message: `Pengguna ${deleting.name} berhasil dihapus.` });
      setDeleting(null);
      await users.reload(true);
    } catch (deleteError) {
      setNotice({ tone: "danger", message: errorMessage(deleteError) });
    } finally {
      setDeleteLoading(false);
    }
  };
  const unblockLogin = async (user: User) => {
    setUnblockingId(user.id);
    try {
      await api.unblockManagedUserLogin(user.id);
      setNotice({ tone: "success", message: `Blokir login ${user.name} berhasil dibuka.` });
      await users.reload(true);
    } catch (unblockError) {
      setNotice({ tone: "danger", message: errorMessage(unblockError) });
    } finally {
      setUnblockingId(null);
    }
  };

  const visibleUsers = (users.data ?? []).filter(
    (user) => user.role === "superadmin" || user.email.toLowerCase().endsWith("@monitor-cs.local"),
  );

  return (
    <div>
      <PageHeader eyebrow="Akses pusat & cabang" title="Pengguna" description="Kelola akun SUPERADMIN dan akun cabang dari Monitoring CS." actions={<><RefreshButton loading={users.refreshing} onClick={() => void users.reload(true)} /><Button icon="plus" onClick={openCreate}>Tambah pengguna</Button></>} />
      {notice ? <NoticeAlert notice={notice} onDismiss={() => setNotice(null)} /> : null}
      {users.error ? <ErrorState error={users.error} onRetry={() => void users.reload()} /> : null}
      <Card className="overflow-hidden">
        <div className="flex flex-col gap-3 border-b border-line p-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="w-full sm:max-w-xs"><Field label="Filter cabang" htmlFor="user-branch-filter"><Select id="user-branch-filter" value={branchFilter} onChange={(event) => setBranchFilter(event.target.value)}><option value="all">Semua cabang & SUPERADMIN</option>{branches.data?.items.map((branch) => <option key={branch.id} value={String(branch.id)}>{formatBranchDisplayName(branch.name)}</option>)}</Select></Field></div>
          <p className="text-xs font-bold text-muted">{visibleUsers.length} pengguna</p>
        </div>
        {users.loading ? <LoadingState label="Memuat pengguna..." /> : visibleUsers.length ? (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[920px]">
              <thead className="bg-slate-50"><tr><th className={TABLE_HEAD}>Pengguna</th><th className={TABLE_HEAD}>Username</th><th className={TABLE_HEAD}>Peran</th><th className={TABLE_HEAD}>Cabang</th><th className={TABLE_HEAD}>Status</th><th className={TABLE_HEAD}>Aksi</th></tr></thead>
              <tbody className="divide-y divide-line">
                {visibleUsers.map((user) => (
                  <tr key={user.id} className="hover:bg-slate-50/70">
                    <td className={TABLE_CELL}><div className="flex items-center gap-3"><span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-slate-100 text-navy"><Icon name={user.role === "superadmin" ? "userShield" : "user"} size="lg" /></span><div><p className="font-extrabold">{user.name}</p></div></div></td>
                    <td className={cx(TABLE_CELL, "text-xs font-bold text-brand")}>{formatAccountSubtitle(user.email)}</td>
                    <td className={TABLE_CELL}><RoleBadge role={user.role} /></td>
                    <td className={TABLE_CELL}>{user.branch ? <><p className="text-xs font-bold">{formatBranchDisplayName(user.branch.name)}</p><p className="mt-0.5 text-[11px] text-muted">{user.branch.code}</p></> : <span className="text-xs font-semibold text-muted">Akses seluruh cabang</span>}</td>
                    <td className={TABLE_CELL}><div className="flex flex-col items-start gap-1"><ActiveBadge active={user.active} />{user.login_blocked ? <Badge tone="danger">Login diblokir</Badge> : null}{user.login_locked_until && Date.parse(user.login_locked_until) > Date.now() ? <Badge tone="warning">Jeda hingga {formatDateTime(user.login_locked_until)}</Badge> : null}</div></td>
                    <td className={TABLE_CELL}><div className="flex flex-wrap gap-2">{user.login_blocked ? <Button variant="secondary" size="sm" loading={unblockingId === user.id} onClick={() => void unblockLogin(user)}>Buka blokir</Button> : null}<Button variant="outline" size="sm" icon="edit" onClick={() => openEdit(user)}>Ubah</Button><Button variant="ghost" size="sm" icon="trash" onClick={() => setDeleting(user)} className="text-red-600 hover:bg-red-50">Hapus</Button></div></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : <EmptyState icon="users" title="Belum ada pengguna" description="Tambahkan admin untuk cabang atau SUPERADMIN baru." action={<Button icon="plus" onClick={openCreate}>Tambah pengguna</Button>} />}
      </Card>
      {formOpen ? <UserFormModal user={editing} branches={branches.data?.items ?? []} currentUserId={currentUserId} onClose={() => setFormOpen(false)} onSaved={async (message) => { setFormOpen(false); setNotice({ tone: "success", message }); await users.reload(true); }} /> : null}
      <ConfirmDialog open={Boolean(deleting)} onClose={() => setDeleting(null)} onConfirm={() => void confirmDelete()} title="Hapus pengguna" description={deleting ? `Akun ${deleting.name} akan dihapus. Akun sendiri dan admin aktif terakhir tidak dapat dihapus.` : ""} loading={deleteLoading} />
    </div>
  );
}

function UserFormModal({ user, branches, currentUserId, onClose, onSaved }: { user: User | null; branches: Branch[]; currentUserId: Id | null; onClose: () => void; onSaved: (message: string) => Promise<void> }) {
  const [draft, setDraft] = useState<ManagedUserInput>({
    name: user?.name ?? "",
    email: user?.email ?? "",
    password: "",
    role: (user?.role as ManagedUserInput["role"]) ?? "staff",
    branch_id: user?.branch_id ?? (branchFilterDefault(branches)),
    counter_id: user?.counter_id ?? null,
    active: user?.active ?? true,
  });
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const self = user ? String(user.id) === String(currentUserId) : false;

  const updateRole = (role: ManagedUserInput["role"]) => {
    setDraft((current) => ({ ...current, role, branch_id: role === "superadmin" ? null : current.branch_id, counter_id: null }));
  };

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!user && (!draft.password || draft.password.length < 10)) {
      setError("Kata sandi minimal 10 karakter.");
      return;
    }
    if (draft.password && draft.password.length < 10) {
      setError("Kata sandi minimal 10 karakter.");
      return;
    }
    if (draft.role !== "superadmin" && !draft.branch_id) {
      setError("Pilih cabang untuk admin atau staff.");
      return;
    }
    setSaving(true);
    setError(null);
    try {
      if (user) {
        await api.updateManagedUser(user.id, {
          name: draft.name.trim(),
          password: draft.password || undefined,
          role: draft.role,
          branch_id: draft.branch_id,
          counter_id: draft.role === "staff" && String(draft.branch_id) === String(user.branch_id) ? user.counter_id : null,
          active: draft.active,
        });
        await onSaved(`Akun ${draft.name.trim()} berhasil diperbarui.`);
      } else {
        await api.createManagedUser({ ...draft, name: draft.name.trim(), email: draft.email.trim().toLowerCase(), password: draft.password });
        await onSaved(`Akun ${draft.name.trim()} berhasil dibuat.`);
      }
    } catch (failure) {
      setError(errorMessage(failure));
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal open onClose={onClose} title={user ? "Ubah pengguna" : "Tambah pengguna"} description="Atur peran dan cabang dengan cermat. Admin tidak dapat berpindah cabang sendiri." size="lg" footer={<><Button variant="outline" onClick={onClose} disabled={saving}>Batal</Button><Button type="submit" form="user-form" icon="check" loading={saving}>{user ? "Simpan perubahan" : "Buat pengguna"}</Button></>}>
      <form id="user-form" onSubmit={submit} className="space-y-5">
        {error ? <Alert tone="danger">{error}</Alert> : null}
        {self ? <Alert tone="info">Anda sedang mengubah akun sendiri. Sistem memastikan minimal satu SUPERADMIN aktif tetap tersedia.</Alert> : null}
        <div className="grid gap-5 sm:grid-cols-2">
          <Field label="Nama lengkap" htmlFor="managed-user-name" required><Input id="managed-user-name" value={draft.name} onChange={(event) => setDraft({ ...draft, name: event.target.value })} placeholder="Nama pengguna" maxLength={120} required /></Field>
          <Field label="Email" htmlFor="managed-user-email" required><Input id="managed-user-email" type="email" value={draft.email} onChange={(event) => setDraft({ ...draft, email: event.target.value })} placeholder="nama@rajaemas.id" disabled={Boolean(user)} autoComplete="off" required /></Field>
        </div>
        <Field label={user ? "Kata sandi baru" : "Kata sandi"} htmlFor="managed-user-password" required={!user} hint={user ? "Kosongkan jika tidak ingin mengganti kata sandi." : "Minimal 10 karakter."}><Input id="managed-user-password" type="password" value={draft.password} onChange={(event) => setDraft({ ...draft, password: event.target.value })} placeholder={user ? "Biarkan kosong untuk mempertahankan" : "Minimal 10 karakter"} autoComplete="new-password" maxLength={200} required={!user} /></Field>
        <div className="grid gap-5 sm:grid-cols-2">
          <Field label="Peran" htmlFor="managed-user-role" required><Select id="managed-user-role" value={draft.role} onChange={(event) => updateRole(event.target.value as ManagedUserInput["role"])}><option value="superadmin">SUPERADMIN</option><option value="admin">Admin cabang</option><option value="staff">Staff</option></Select></Field>
          {draft.role !== "superadmin" ? <Field label="Cabang" htmlFor="managed-user-branch" required><Select id="managed-user-branch" value={draft.branch_id ? String(draft.branch_id) : ""} onChange={(event) => setDraft({ ...draft, branch_id: event.target.value || null, counter_id: null })} required><option value="">Pilih cabang</option>{branches.map((branch) => <option key={branch.id} value={String(branch.id)}>{formatBranchDisplayName(branch.name)} ({branch.code})</option>)}</Select></Field> : <div className="flex items-end"><Alert tone="warning" className="w-full">SUPERADMIN memiliki akses pusat dan tidak terikat cabang.</Alert></div>}
        </div>
        {draft.role === "staff" ? <Alert tone="info">Penugasan counter dapat diatur oleh admin cabang setelah akun staff dibuat.</Alert> : null}
        <label className="flex items-start gap-3 rounded-xl border border-line bg-slate-50/70 p-4"><input type="checkbox" checked={draft.active} onChange={(event) => setDraft({ ...draft, active: event.target.checked })} className="mt-0.5 h-4 w-4 rounded border-line text-brand focus:ring-brand" /><span><span className="text-sm font-extrabold text-ink">Akun aktif</span><span className="mt-0.5 block text-xs text-muted">Akun nonaktif tidak dapat masuk ke sistem.</span></span></label>
      </form>
    </Modal>
  );
}

function branchFilterDefault(branches: Branch[]): Id | null {
  return branches[0]?.id ?? null;
}

