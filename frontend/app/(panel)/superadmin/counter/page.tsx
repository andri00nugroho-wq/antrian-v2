"use client";

import { SuperadminCountersSection } from "@/components/superadmin/counters-section";
import { useSuperadminSession } from "@/components/superadmin/superadmin-shell";

export default function SuperadminCounterPage() {
  const { session } = useSuperadminSession();
  if (!session) return null;
  return <SuperadminCountersSection currentUser={session} />;
}
