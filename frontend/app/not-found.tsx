import { ButtonLink, EmptyState } from "@/components/ui";

export default function NotFound() {
  return (
    <main className="public-pattern flex min-h-dvh items-center justify-center px-4 py-12">
      <div className="w-full max-w-xl rounded-3xl border border-line bg-white p-4 shadow-xl sm:p-8">
        <EmptyState icon="route" title="Halaman tidak ditemukan" description="Tautan mungkin telah berubah atau tiket sudah tidak tersedia. Kembali ke beranda untuk memulai layanan." action={<ButtonLink href="/" icon="building">Kembali ke beranda</ButtonLink>} />
      </div>
    </main>
  );
}
