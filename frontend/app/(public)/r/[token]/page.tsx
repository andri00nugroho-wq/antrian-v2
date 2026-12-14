import type { Metadata } from "next";
import TicketRating from "@/components/ticket-rating";

export const metadata: Metadata = {
  title: "Penilaian Pelayanan",
  description: "Berikan penilaian pelayanan Raja Emas Indonesia.",
};

export default async function RatingPage({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  return <TicketRating token={token} />;
}
