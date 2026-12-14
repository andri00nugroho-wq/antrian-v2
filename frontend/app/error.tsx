"use client";

import { Button } from "@/components/ui";
import { Icon } from "@/components/icon";

export default function GlobalError({ reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <main className="public-pattern flex min-h-dvh items-center justify-center px-4 py-12">
      <div className="w-full max-w-lg rounded-3xl border border-line bg-white p-8 text-center shadow-xl sm:p-10">
        <span className="mx-auto flex h-16 w-16 items-center justify-center rounded-2xl bg-red-50 text-2xl text-red-600"><Icon name="warning" size="xl" /></span>
        <h1 className="mt-6 text-2xl font-black text-ink">Halaman belum dapat dibuka</h1>
        <p className="mt-2 text-sm leading-relaxed text-muted">Terjadi kesalahan yang tidak terduga. Silakan muat ulang halaman atau kembali ke beranda.</p>
        <div className="mt-6 flex flex-col justify-center gap-2 sm:flex-row"><Button icon="refresh" onClick={reset}>Coba lagi</Button><Button variant="outline" onClick={() => { window.location.href = "/"; }}>Kembali ke beranda</Button></div>
      </div>
    </main>
  );
}
