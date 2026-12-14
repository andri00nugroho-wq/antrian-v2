"use client";

import { useEffect, useState, type ReactNode } from "react";
import Image from "next/image";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Icon, type IconName } from "./icon";
import { cx } from "./ui";

const navigation: Array<{ href: string; label: string; icon: IconName }> = [
  { href: "/", label: "Beranda", icon: "building" },
  { href: "/kiosk", label: "Kiosk Cabang", icon: "ticket" },
  { href: "/loket", label: "Counter Layanan", icon: "desktop" },
  { href: "/tv", label: "Layar TV Display", icon: "chart" },
];

export function BrandMark({ className, priority = false }: { className?: string; priority?: boolean }) {
  return (
    <span className={cx("relative flex shrink-0 items-center justify-center overflow-hidden rounded-xl bg-[#0f052c]/65 backdrop-blur-sm", className)}>
      <Image src="/logo-rei-2.webp" alt="Logo Raja Emas Indonesia" fill sizes="44px" className="object-contain p-1" priority={priority} />
    </span>
  );
}

export function BrandLogo({ className }: { className?: string }) {
  return <Image src="/logo-rei.webp" alt="Raja Emas Indonesia" width={240} height={51} sizes="240px" className={cx("h-auto w-full max-w-60", className)} />;
}

export function DisplayBrand() {
  return (
    <div className="inline-flex min-w-0 items-center gap-2.5">
      <Image
        src="/logo-rei-2.webp"
        alt=""
        width={48}
        height={48}
        sizes="48px"
        className="h-10 w-10 shrink-0 object-contain sm:h-11 sm:w-11"
      />
      <span
        className="whitespace-nowrap text-sm font-bold uppercase text-[#8f670c] sm:text-base"
        style={{ fontFamily: "var(--font-open-sans), 'Open Sans', ui-sans-serif, system-ui, sans-serif" }}
      >
        Raja Emas Indonesia
      </span>
    </div>
  );
}

export function Brand({ inverse = false, linked = true }: { inverse?: boolean; linked?: boolean }) {
  const content = (
    <>
      <BrandMark className="h-11 w-11 transition group-hover:-rotate-3" priority />
      <span><span className={cx("block text-lg font-black leading-none tracking-tight", inverse ? "text-white" : "text-ink")}>Antrian<span className="text-gold-dark">.</span></span><span className={cx("mt-1 block text-[9px] font-extrabold uppercase tracking-[0.22em]", inverse ? "text-slate-300" : "text-muted")}>Raja Emas Indonesia</span></span>
    </>
  );
  if (!linked) {
    return (
      <div className={cx("inline-flex items-center gap-3 rounded-xl", inverse && "text-white")}>
        {content}
      </div>
    );
  }
  return (
    <Link href="/" className={cx("group inline-flex items-center gap-3 rounded-xl focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-gold/30", inverse && "text-white")} aria-label="Antrian Raja Emas Indonesia, kembali ke beranda">
      {content}
    </Link>
  );
}

export function PublicHeader({ kioskMode = false, bookingMode = false, trackingMode = false }: { kioskMode?: boolean; bookingMode?: boolean; trackingMode?: boolean }) {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  useEffect(() => setOpen(false), [pathname]);
  const hideNav = kioskMode || bookingMode || trackingMode;
  return (
    <header className={cx("backdrop-blur-xl", kioskMode ? "kiosk-public-header border-b border-white/10 bg-[#140833]/90 text-white" : bookingMode ? "sticky top-0 z-50 border-b border-purple-100/70 bg-white/95" : "sticky top-0 z-50 border-b border-white/70 bg-[#f6f6ff]/90")}>
      <div className="mx-auto flex h-[76px] max-w-7xl items-center justify-between gap-4 px-4 sm:px-6 lg:px-8">
        <Brand inverse={kioskMode} linked={!trackingMode} />
        {hideNav ? null : <>
          <nav className="hidden items-center gap-1 lg:flex" aria-label="Navigasi utama">
            {navigation.map((item) => <Link key={item.href} href={item.href} className={cx("inline-flex min-h-10 items-center gap-1.5 rounded-xl px-3 text-[13px] font-extrabold transition focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-brand/20", pathname === item.href ? "bg-brand-soft text-brand-dark" : "text-muted hover:bg-slate-100 hover:text-ink")}>{item.label}</Link>)}
          </nav>
          <div className="hidden items-center gap-2.5 lg:flex">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-200 bg-emerald-50 px-3 py-1.5 text-[11px] font-extrabold text-emerald-700"><span className="h-2 w-2 rounded-full bg-emerald-500" />Semua Aktif</span>
            <Link href="/admin" className="inline-flex min-h-10 items-center gap-2 rounded-xl bg-navy px-4 text-xs font-black uppercase tracking-wider text-white shadow-sm transition hover:bg-brand-dark focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-brand/20"><Icon name="user" />Portal Petugas</Link>
          </div>
          <ButtonMobile open={open} onClick={() => setOpen((value) => !value)} />
        </>}
      </div>
      {!hideNav && open ? <nav className="border-t border-line bg-white px-4 py-3 lg:hidden" aria-label="Navigasi seluler">{navigation.map((item) => <Link key={item.href} href={item.href} className={cx("flex min-h-12 items-center gap-3 rounded-xl px-3 text-sm font-extrabold", pathname === item.href ? "bg-brand-soft text-brand-dark" : "text-ink")}><Icon name={item.icon} />{item.label}</Link>)}<Link href="/admin" className="flex min-h-12 items-center gap-3 rounded-xl px-3 text-sm font-extrabold text-ink"><Icon name="user" />Portal Petugas</Link></nav> : null}
    </header>
  );
}

function ButtonMobile({ open, onClick }: { open: boolean; onClick: () => void }) {
  return <button type="button" onClick={onClick} className="inline-flex h-11 w-11 items-center justify-center rounded-xl border border-line bg-white text-ink focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-brand/20 lg:hidden" aria-expanded={open} aria-controls="mobile-navigation" aria-label={open ? "Tutup menu" : "Buka menu"}><Icon name={open ? "xmark" : "bars"} size="lg" /></button>;
}

export function PublicFooter({ bookingMode = false, trackingMode = false }: { bookingMode?: boolean; trackingMode?: boolean }) {
  const hideLinks = bookingMode || trackingMode;
  return (
    <footer className={cx("border-t bg-white", bookingMode ? "border-purple-100/70" : "border-line")}>
      <div className={cx("mx-auto flex max-w-7xl flex-col gap-4 px-4 py-6 text-xs font-semibold text-muted sm:px-6 md:flex-row md:items-center lg:px-8", hideLinks ? "items-center justify-center text-center md:justify-center" : "md:justify-between")}>
        <div className="flex items-center gap-3">
          <BrandMark className="h-8 w-8 rounded-lg" />
          <p>© 2026 <span className="font-black text-[#1E1035]">Raja Emas Indonesia</span> · Seluruh hak cipta dilindungi.</p>
        </div>
        {hideLinks ? null : (
          <div className="flex flex-wrap items-center gap-5">
            <span className="inline-flex items-center gap-1.5 font-extrabold text-emerald-700"><span className="h-2 w-2 rounded-full bg-emerald-500" />Sistem Antrian Berjalan Normal</span>
            <Link href="/kiosk" className="hover:text-brand">Kiosk Antrian</Link>
            <Link href="/admin" className="hover:text-brand">Portal Cabang</Link>
          </div>
        )}
      </div>
    </footer>
  );
}

export default function PublicShell({ children, kioskMode = false, bookingMode = false, trackingMode = false }: { children: ReactNode; kioskMode?: boolean; bookingMode?: boolean; trackingMode?: boolean }) {
  return <div className={cx("flex min-h-dvh flex-col", kioskMode && "kiosk-shell")}><a href="#main-content" className="skip-link">Lewati ke konten utama</a><PublicHeader kioskMode={kioskMode} bookingMode={bookingMode} trackingMode={trackingMode} /><main id="main-content" className={cx("flex-1", kioskMode && "kiosk-main")}>{children}</main>{kioskMode ? null : <PublicFooter bookingMode={bookingMode} trackingMode={trackingMode} />}</div>;
}
