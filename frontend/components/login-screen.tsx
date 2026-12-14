"use client";

import { useState, type FormEventHandler } from "react";
import { BrandLogo, BrandMark } from "@/components/public-shell";
import { Alert, Button, Field, Input } from "@/components/ui";

type LoginMode = "portal" | "counter" | "superadmin";
export type LoginAuthMethod = "local" | "monitor_cs";

type LoginScreenProps = {
  mode: LoginMode;
  authMethod?: LoginAuthMethod;
  onAuthMethodChange?: (method: LoginAuthMethod) => void;
  email: string;
  password: string;
  error: string | null;
  submitting: boolean;
  onEmailChange: (email: string) => void;
  onPasswordChange: (password: string) => void;
  onSubmit: FormEventHandler<HTMLFormElement>;
};

const copy: Record<LoginMode, { title: string; description: string; submitLabel: string }> = {
  portal: {
    title: "Sistem Manajemen",
    description: "Masuk dengan Username & PIN Monitoring CS untuk mengakses dashboard cabang atau loket.",
    submitLabel: "Masuk",
  },
  counter: {
    title: "Layanan Pemanggilan",
    description: "Masuk dengan Username & PIN Monitoring CS untuk mengelola antrian pada counter Anda.",
    submitLabel: "Masuk ke Counter",
  },
  superadmin: {
    title: "Portal Superadmin",
    description: "Masukkan email dan kata sandi Superadmin untuk mengelola seluruh cabang dan pengaturan sistem.",
    submitLabel: "Masuk Superadmin",
  },
};

export function LoginScreen({
  mode,
  authMethod = "local",
  onAuthMethodChange,
  email,
  password,
  error,
  submitting,
  onEmailChange,
  onPasswordChange,
  onSubmit,
}: LoginScreenProps) {
  const [showPassword, setShowPassword] = useState(false);
  const text = copy[mode];
  const isMonitorCs = authMethod === "monitor_cs";

  return (
    <main className="grid min-h-dvh w-full md:grid-cols-[52%_48%]">
      <section
        className="relative hidden min-h-dvh flex-col justify-between overflow-hidden bg-[#160c3d] p-8 text-white md:flex lg:p-12 xl:p-16"
        style={{
          backgroundImage:
            "linear-gradient(180deg, rgba(21,12,61,0.45) 0%, rgba(18,7,49,0.48) 45%, rgba(13,4,38,0.9) 100%), url('/login-background-685055ff3366.webp')",
          backgroundSize: "cover",
          backgroundPosition: "center",
        }}
      >
        <div
          aria-hidden="true"
          className="absolute inset-0 bg-[radial-gradient(circle_at_78%_18%,rgba(228,187,75,0.16),transparent_18rem),linear-gradient(125deg,rgba(49,33,125,0.42),transparent_55%)]"
        />
        <div className="relative flex items-start justify-between">
          <BrandLogo className="w-[210px] max-w-[210px] brightness-0 invert" />
        </div>

        <div className="relative max-w-xl pb-4 lg:pb-10">
          <h1 className="text-[clamp(2rem,3vw,3.5rem)] font-black leading-[0.98] tracking-tight">
            {text.title}
            <span className="mt-2 block text-[#f5bd24]">
              {mode === "counter" ? "Antrian, cepat & tertib." : "Layanan & Antrian."}
            </span>
          </h1>
          <p className="mt-6 max-w-lg text-sm font-semibold leading-relaxed text-white/80 lg:text-base">
            {mode === "counter"
              ? "Panel kerja petugas untuk memanggil pelanggan, memantau daftar tunggu, dan mencatat hasil layanan dengan mudah."
              : "Portal terintegrasi Raja Emas Indonesia untuk memantau antrian cabang, laporan harian, manajemen tiket, dan operasional staf."}
          </p>
          <div className="mt-7 inline-flex items-center gap-2.5 text-sm font-bold text-white/85">
            <span className="h-2.5 w-2.5 rounded-full bg-emerald-400 shadow-[0_0_14px_rgba(52,211,153,0.9)]" />
            {mode === "counter" ? "Panel Counter Siap Digunakan" : "Sistem Online & Siap Digunakan"}
          </div>
        </div>
      </section>

      <section className="flex min-h-dvh items-center justify-center bg-[#f7f7fb] px-5 py-8 sm:px-10 md:px-8 lg:px-12">
        <div className="w-full max-w-[430px]">
          <div className="mb-8 flex items-center gap-3 md:hidden">
            <BrandMark className="h-12 w-12 rounded-2xl" priority />
            <div>
              <p className="text-lg font-black text-ink">Antrian REI</p>
              <p className="text-[10px] font-extrabold uppercase tracking-[0.18em] text-muted">Raja Emas Indonesia</p>
            </div>
          </div>

          <div className="rounded-2xl border border-[#d9d6e4] bg-white px-6 py-7 shadow-[0_18px_45px_-28px_rgba(26,12,70,0.35)] sm:px-8 sm:py-8">
            <h2 className="text-[2rem] font-black tracking-tight text-ink">Login</h2>
            <p className="mt-1 text-xs leading-relaxed text-muted">{text.description}</p>

            {onAuthMethodChange ? (
              <div className="mt-5 grid grid-cols-2 gap-1.5 rounded-xl bg-[#f1eff8] p-1" role="tablist" aria-label="Metode login">
                <button
                  type="button"
                  role="tab"
                  aria-selected={isMonitorCs}
                  onClick={() => onAuthMethodChange("monitor_cs")}
                  className={`rounded-lg px-3 py-2 text-xs font-extrabold transition ${
                    isMonitorCs ? "bg-white text-brand shadow-sm" : "text-muted hover:text-ink"
                  }`}
                >
                  Username & PIN
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={!isMonitorCs}
                  onClick={() => onAuthMethodChange("local")}
                  className={`rounded-lg px-3 py-2 text-xs font-extrabold transition ${
                    !isMonitorCs ? "bg-white text-brand shadow-sm" : "text-muted hover:text-ink"
                  }`}
                >
                  Superadmin (Email)
                </button>
              </div>
            ) : null}

            <form onSubmit={onSubmit} className="mt-5 space-y-5" noValidate>
              <Field
                label={isMonitorCs ? "Username" : "Email Address"}
                htmlFor={`${mode}-login-email`}
                required
              >
                <Input
                  id={`${mode}-login-email`}
                  type={isMonitorCs ? "text" : "email"}
                  value={email}
                  onChange={(event) => onEmailChange(event.target.value)}
                  placeholder={isMonitorCs ? "Masukkan username Monitoring CS" : "nama@rajaemasindonesia.co.id"}
                  autoComplete="username"
                  required
                />
              </Field>
              <div>
                <div className="mb-2 flex items-center justify-between">
                  <label htmlFor={`${mode}-login-password`} className="text-sm font-extrabold text-ink">
                    {isMonitorCs ? "PIN" : "Password"}
                  </label>
                  {!isMonitorCs ? <span className="text-xs font-extrabold text-brand">Lupa password?</span> : null}
                </div>
                <div className="relative">
                  <Input
                    id={`${mode}-login-password`}
                    type={showPassword ? "text" : "password"}
                    value={password}
                    onChange={(event) => onPasswordChange(event.target.value)}
                    placeholder={isMonitorCs ? "Masukkan PIN Monitoring CS" : "Masukkan kata sandi"}
                    autoComplete="current-password"
                    inputMode={isMonitorCs ? "numeric" : undefined}
                    className="pr-24"
                    required
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((value) => !value)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 rounded-md px-2 py-1 text-xs font-extrabold text-brand"
                    aria-label={showPassword ? "Sembunyikan" : "Tampilkan"}
                  >
                    {showPassword ? "Sembunyikan" : "Tampilkan"}
                  </button>
                </div>
              </div>
              {error ? <Alert tone="danger">{error}</Alert> : null}
              <Button type="submit" size="lg" icon="lock" loading={submitting} className="mt-1 w-full">
                {text.submitLabel}
              </Button>
            </form>

            <p className="mt-5 text-center text-[11px] leading-relaxed text-muted">
              Mengalami kendala login? Hubungi Tim IT Raja Emas.
            </p>
          </div>

          <p className="mt-5 text-center text-[11px] text-muted md:hidden">© 2026 Raja Emas Indonesia</p>
        </div>
      </section>
    </main>
  );
}
