"use client";

import { useSuperadminSession } from "@/components/superadmin/superadmin-shell";
import { UsersSection } from "@/components/superadmin/users-section";

export default function SuperadminPenggunaPage() {
  const { session } = useSuperadminSession();
  return <UsersSection currentUserId={session.id} />;
}
