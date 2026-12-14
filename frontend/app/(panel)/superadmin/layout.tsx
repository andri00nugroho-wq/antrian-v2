import type { Metadata } from "next";
import type { ReactNode } from "react";
import { SuperadminShellLayout } from "@/components/superadmin/superadmin-shell";

export const metadata: Metadata = {
  title: "Superadmin · Antrian REI",
};

export default function SuperadminLayout({ children }: { children: ReactNode }) {
  return <SuperadminShellLayout>{children}</SuperadminShellLayout>;
}
