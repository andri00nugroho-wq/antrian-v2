import type { Metadata, Viewport } from "next";
import { Nunito, Open_Sans } from "next/font/google";
import "@fortawesome/fontawesome-svg-core/styles.css";
import { TopLoader } from "@/components/top-loader";
import { BuildVersionWatcher } from "@/components/build-version-watcher";
import "./globals.css";

const nunito = Nunito({
  subsets: ["latin"],
  variable: "--font-nunito",
  display: "swap",
});

const openSans = Open_Sans({
  subsets: ["latin"],
  weight: ["600", "700", "800"],
  variable: "--font-open-sans",
  display: "swap",
});

export const metadata: Metadata = {
  title: { default: "Antrian REI — Raja Emas Indonesia", template: "%s | Antrian REI" },
  description: "Layanan antrian Raja Emas Indonesia untuk kiosk, booking, counter, dan TV.",
  applicationName: "Antrian REI",
  icons: {
    icon: "/logo-rei-2.webp",
    shortcut: "/logo-rei-2.webp",
    apple: "/logo-rei-2.webp",
  },
  robots: { index: false, follow: false },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: "#371f76",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="id" className={`${nunito.variable} ${openSans.variable}`} data-scroll-behavior="smooth" suppressHydrationWarning>
      <body className="min-h-dvh antialiased">
        <TopLoader />
        <BuildVersionWatcher />
        {children}
      </body>
    </html>
  );
}
