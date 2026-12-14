"use client";

import { useAdminSession } from "@/components/admin/admin-shell";
import { StaffSection } from "@/components/admin/staff-section";

export default function AdminStafPage() {
  const { session } = useAdminSession();
  return <StaffSection currentUser={session} />;
}
