"use client";

import { useAdminSession } from "@/components/admin/admin-shell";
import { SettingsSection } from "@/components/admin/settings-section";

export default function AdminPengaturanPage() {
  const { session } = useAdminSession();
  return <SettingsSection branch={session.branch} currentUser={session} />;
}
