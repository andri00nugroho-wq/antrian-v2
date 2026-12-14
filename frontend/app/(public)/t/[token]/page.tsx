import type { Metadata } from "next";
import TicketStatus from "@/components/ticket-status";

export const metadata: Metadata = {
  title: "Status Antrian",
  description: "Pantau posisi, estimasi waktu, dan status tiket antrian Anda secara langsung.",
};

export default async function ShortTicketPage({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  return <TicketStatus token={token} />;
}
