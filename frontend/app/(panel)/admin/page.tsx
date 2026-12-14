"use client";

import { useAdminSession } from "@/components/admin/admin-shell";
import { DashboardSection } from "@/components/admin/dashboard-section";

export default function AdminDashboardPage() {
  const { session } = useAdminSession();
  return <DashboardSection branch={session.branch} />;
}
