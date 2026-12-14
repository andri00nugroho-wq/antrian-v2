import type { Metadata } from "next";
import type { ReactNode } from "react";
import { AdminShellLayout } from "@/components/admin/admin-shell";

export const metadata: Metadata = {
  title: "Admin Cabang · Antrian REI",
};

export default function AdminLayout({ children }: { children: ReactNode }) {
  return <AdminShellLayout>{children}</AdminShellLayout>;
}
