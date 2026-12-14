"use client";

import { useRouter } from "next/navigation";
import { OverviewSection } from "@/components/superadmin/overview-section";
import { SUPERADMIN_ROUTES } from "@/components/superadmin/superadmin-shell";

export default function SuperadminOverviewPage() {
  const router = useRouter();
  return <OverviewSection onNavigate={(section) => router.push(SUPERADMIN_ROUTES[section])} />;
}
