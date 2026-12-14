import { QueueSummaryWidget } from "./components/QueueSummaryWidget";

export default function App() {
  return (
    <main className="public-pattern min-h-screen text-ink">
      <div className="mx-auto max-w-6xl px-4 py-7 sm:px-6 sm:py-10 lg:px-8">
        <header className="mb-7 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-3">
            <span className="flex h-12 w-12 items-center justify-center overflow-hidden rounded-2xl bg-navy p-1.5 shadow-lg shadow-gold/10">
              <img src="/logo-rei-2.png" alt="Logo Raja Emas Indonesia" className="h-full w-full object-contain" />
            </span>
            <div>
              <p className="text-xl font-black leading-none tracking-tight">antrian<span className="text-gold-dark">.</span></p>
              <p className="mt-1 text-[9px] font-extrabold uppercase tracking-[0.22em] text-muted">Raja Emas Indonesia</p>
            </div>
          </div>
          <span className="self-start rounded-full border border-brand/15 bg-white px-3 py-1.5 text-xs font-extrabold text-brand shadow-sm sm:self-auto">Raja Emas Indonesia</span>
        </header>
        <QueueSummaryWidget />
        <p className="mt-4 text-center text-xs font-semibold text-muted">Widget antrian Raja Emas Indonesia dengan pembaruan otomatis setiap 10 detik.</p>
      </div>
    </main>
  );
}
