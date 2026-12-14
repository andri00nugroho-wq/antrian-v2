"use client";

import { useAdminSession } from "@/components/admin/admin-shell";
import { CustomersSection } from "@/components/admin/customers-section";

export default function AdminPelangganPage() {
  const { session } = useAdminSession();
  return <CustomersSection branch={session.branch} />;
}
