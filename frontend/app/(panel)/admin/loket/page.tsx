"use client";

import { useAdminSession } from "@/components/admin/admin-shell";
import { CountersSection } from "@/components/admin/counters-section";

export default function AdminLoketPage() {
  const { session } = useAdminSession();
  return <CountersSection currentUser={session} />;
}
