"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { BranchDeviceGate } from "@/components/branch-device-gate";
import { KioskBackground } from "@/components/kiosk-background";
import { DisplayBrand } from "@/components/public-shell";
import { Icon } from "@/components/icon";
import { Alert, ErrorState, LoadingState, cx } from "@/components/ui";
import { api } from "@/lib/api";
import { errorMessage, formatBranchShortName, formatDateTime } from "@/lib/format";
import type { KioskTicketReceipt, Service } from "@/lib/types";
import { useQueueSocket } from "@/lib/ws";

const glassCardClass =
  "rounded-3xl border border-white/85 bg-white/65 backdrop-blur-2xl shadow-[0_12px_40px_rgba(15,5,44,0.06),inset_0_1px_0_rgba(255,255,255,0.9)]";

function getServiceIconPath(service: Service): string {
  const name = service.name.toLowerCase();
  if (name.includes("beli")) {
    return "M6.331 8h11.339a2 2 0 0 1 1.977 2.304l-1.255 8.152a3 3 0 0 1 -2.966 2.544h-6.852a3 3 0 0 1 -2.965 -2.544l-1.255 -8.152a2 2 0 0 1 1.977 -2.304z M9 11v-5a3 3 0 0 1 6 0v5";
  }
  if (name.includes("jual") || name.includes("gadai") || name.includes("buyback")) {
    return "M7 15h-3a1 1 0 0 1 -1 -1v-8a1 1 0 0 1 1 -1h12a1 1 0 0 1 1 1v3 M7 10a1 1 0 0 1 1 -1h12a1 1 0 0 1 1 1v8a1 1 0 0 1 -1 1h-12a1 1 0 0 1 -1 -1l0 -8 M12 14a2 2 0 1 0 4 0a2 2 0 0 0 -4 0";
  }
  if (name.includes("cek") || name.includes("uji") || name.includes("taksir")) {
    return "M3 10a7 7 0 1 0 14 0a7 7 0 1 0 -14 0 M21 21l-6 -6 M7 10l2 2l4 -4";
  }
  return "M3 12a9 9 0 1 0 18 0a9 9 0 1 0 -18 0 M12 16v.01 M12 13a2 2 0 0 0 .914 -3.782a1.98 1.98 0 0 0 -2.414 .483";
}

function formatKioskServiceName(name: string): string {
  const trimmed = name.trim();
  if (trimmed !== trimmed.toLocaleUpperCase("id-ID")) return trimmed;
  return trimmed
    .toLocaleLowerCase("id-ID")
    .replace(/(^|\s)\S/g, (letter) => letter.toLocaleUpperCase("id-ID"));
}

function formatWaDisplay(phone: string): string {
  const digits = phone.replace(/\D/g, "");
  if (digits.length >= 10) {
    return digits.replace(/^(\d{4})(\d{4})(\d+)$/, "$1-$2-$3");
  }
  return phone;
}

export default function KioskPage() {
  return (
    <BranchDeviceGate label="Kiosk">
      {({ branchCode }) => <KioskContent branchCode={branchCode} />}
    </BranchDeviceGate>
  );
}

function KioskContent({ branchCode }: { branchCode: string }) {
  const branchReady = true;
  const [services, setServices] = useState<Service[]>([]);
  const [branchLabel, setBranchLabel] = useState<string>("");
  const [loadingServices, setLoadingServices] = useState(true);
  const [servicesError, setServicesError] = useState<unknown>(null);
  const [ticketError, setTicketError] = useState<string | null>(null);
  const [issuedTicket, setIssuedTicket] = useState<KioskTicketReceipt | null>(null);
  const [issuedEstimateMinutes, setIssuedEstimateMinutes] = useState<number | null>(null);
  const [issuing, setIssuing] = useState(false);
  const [selectedServiceId, setSelectedServiceId] = useState<string | null>(null);
  const [customerName, setCustomerName] = useState("");
  const [customerPhone, setCustomerPhone] = useState("");
  const [touchedPhone, setTouchedPhone] = useState(false);
  const [touchedName, setTouchedName] = useState(false);
  const [lookupFound, setLookupFound] = useState(false);
  const [online, setOnline] = useState(true);
  const idempotencyKeyRef = useRef<string | null>(null);

  const loadServices = useCallback(async () => {
    setLoadingServices(true);
    setServicesError(null);
    try {
      const display = await api.display(branchCode);
      setBranchLabel(display.branch.name);
      setServices(display.services.filter((service) => service.active));
    } catch (error) {
      setServicesError(error);
    } finally {
      setLoadingServices(false);
    }
  }, [branchCode]);

  useEffect(() => {
    setIssuedTicket(null);
    setSelectedServiceId(null);
    void loadServices();
    const onOnline = () => setOnline(true);
    const onOffline = () => setOnline(false);
    setOnline(navigator.onLine);
    window.addEventListener("online", onOnline);
    window.addEventListener("offline", onOffline);
    return () => {
      window.removeEventListener("online", onOnline);
      window.removeEventListener("offline", onOffline);
    };
  }, [branchCode, loadServices]);

  useQueueSocket(
    branchReady ? `display.${branchCode}` : null,
    () => {
      // keep realtime connection alive
    },
    { pollInterval: 30000, fallback: async () => undefined },
  );

  useEffect(() => {
    if (!branchReady) {
      setLookupFound(false);
      return;
    }
    const digits = customerPhone.replace(/\D/g, "");
    if (digits.length < 8) {
      setLookupFound(false);
      return;
    }
    let cancelled = false;
    const timer = window.setTimeout(async () => {
      try {
        const res = await api.kioskCustomerLookup(digits, branchCode);
        if (cancelled) return;
        if (res.found && res.customer_name) {
          setCustomerName(res.customer_name);
          setLookupFound(true);
        } else {
          setLookupFound(false);
        }
      } catch {
        if (!cancelled) setLookupFound(false);
      }
    }, 350);
    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [customerPhone, branchCode, branchReady]);

  const normalizePhoneDigits = (raw: string): string => {
    const digits = raw.replace(/\D/g, "");
    return digits.startsWith("0") ? `62${digits.slice(1)}` : digits;
  };
  const hasInvalidPhoneChars = /[^\d\s+\-()]/.test(customerPhone);
  const phoneDigits = normalizePhoneDigits(customerPhone);
  const isPhoneValid =
    !hasInvalidPhoneChars &&
    phoneDigits.startsWith("62") &&
    phoneDigits.length >= 10 &&
    phoneDigits.length <= 15;
  const phoneError = useMemo(() => {
    if (!touchedPhone) return "";
    if (!customerPhone.trim()) return "Nomor HP wajib diisi";
    if (!isPhoneValid) return "Format nomor HP belum sesuai (10-15 digit nomor Indonesia)";
    return "";
  }, [touchedPhone, customerPhone, isPhoneValid]);

  const nameError = useMemo(() => {
    if (!touchedName) return "";
    if (!customerName.trim()) return "Nama lengkap wajib diisi";
    return "";
  }, [touchedName, customerName]);

  const selectedService = useMemo(
    () => services.find((service) => String(service.id) === selectedServiceId) ?? null,
    [services, selectedServiceId],
  );

  const canSubmit =
    online &&
    !issuing &&
    isPhoneValid &&
    customerName.trim().length > 0 &&
    selectedService !== null;

  const submitTicket = async (event: React.FormEvent) => {
    event.preventDefault();
    setTouchedPhone(true);
    setTouchedName(true);
    if (!online || !selectedService || issuing) return;
    const trimmedName = customerName.trim();
    const trimmedPhone = customerPhone.trim();
    if (!trimmedName || !isPhoneValid) {
      return;
    }
    setIssuing(true);
    setTicketError(null);
    if (!idempotencyKeyRef.current) {
      idempotencyKeyRef.current =
        typeof crypto !== "undefined" && typeof crypto.randomUUID === "function"
          ? crypto.randomUUID()
          : `${Date.now()}-${Math.random().toString(36).slice(2)}`;
    }
    try {
      const receipt = await api.createKioskTicket(
        selectedService.id,
        branchCode,
        trimmedName,
        trimmedPhone,
        idempotencyKeyRef.current,
      );
      idempotencyKeyRef.current = null;
      setIssuedEstimateMinutes(selectedService.avg_duration_minutes);
      setIssuedTicket(receipt);
    } catch (error) {
      setTicketError(errorMessage(error));
    } finally {
      setIssuing(false);
    }
  };

  const [printing, setPrinting] = useState(false);
  const printResetTimerRef = useRef<number | null>(null);
  const afterPrintHandlerRef = useRef<(() => void) | null>(null);

  const clearPrintListeners = useCallback(() => {
    if (printResetTimerRef.current) {
      window.clearTimeout(printResetTimerRef.current);
      printResetTimerRef.current = null;
    }
    if (afterPrintHandlerRef.current) {
      window.removeEventListener("afterprint", afterPrintHandlerRef.current);
      afterPrintHandlerRef.current = null;
    }
  }, []);

  const resetKiosk = useCallback(() => {
    clearPrintListeners();
    idempotencyKeyRef.current = null;
    setIssuedTicket(null);
    setIssuedEstimateMinutes(null);
    setSelectedServiceId(null);
    setCustomerName("");
    setCustomerPhone("");
    setTouchedName(false);
    setTouchedPhone(false);
    setLookupFound(false);
    setTicketError(null);
    setPrinting(false);
  }, [clearPrintListeners]);

  useEffect(() => () => clearPrintListeners(), [clearPrintListeners]);

  const handlePrintTicket = () => {
    if (printing) return;
    setPrinting(true);
    clearPrintListeners();

    let completed = false;
    const finishPrint = () => {
      if (completed) return;
      completed = true;
      clearPrintListeners();
      printResetTimerRef.current = window.setTimeout(() => {
        resetKiosk();
      }, 150);
    };

    afterPrintHandlerRef.current = finishPrint;
    window.addEventListener("afterprint", finishPrint, { once: true });
    // Safety fallback if a browser/webview does not emit afterprint
    printResetTimerRef.current = window.setTimeout(finishPrint, 10000);

    try {
      window.print();
    } catch {
      finishPrint();
    }
  };

  useEffect(() => {
    if (!issuedTicket) return;
    let timer = window.setTimeout(() => resetKiosk(), 45000);
    const bumpIdle = () => {
      window.clearTimeout(timer);
      timer = window.setTimeout(() => resetKiosk(), 45000);
    };
    window.addEventListener("pointerdown", bumpIdle, { passive: true });
    window.addEventListener("keydown", bumpIdle, { passive: true });
    return () => {
      window.clearTimeout(timer);
      window.removeEventListener("pointerdown", bumpIdle);
      window.removeEventListener("keydown", bumpIdle);
    };
  }, [issuedTicket, resetKiosk]);

  const branchName = branchLabel ? formatBranchShortName(branchLabel) : branchCode;

  return (
    <div className="relative flex min-h-dvh flex-col overflow-x-hidden bg-[#f6f6ff] text-[#0f052c]">
      <KioskBackground />

      {/* Glass Navbar */}
      <header className="print-hidden sticky top-0 z-20 h-16 shrink-0 border-b border-white/60 bg-white/30 backdrop-blur-xl sm:h-20">
        <div className="mx-auto flex h-full w-full max-w-[1280px] items-center justify-between gap-3 px-4 sm:px-8 lg:px-12">
          <DisplayBrand />

          <div className="flex items-center gap-2.5">
            {online ? (
              <span className="inline-flex h-8 items-center gap-1.5 rounded-full border border-[#bbf7d0] bg-[#f0fdf4] px-3 text-[13px] font-medium text-[#166534]">
                <span aria-hidden="true" className="h-2 w-2 rounded-full bg-[#16a34a]" />
                Online
              </span>
            ) : (
              <span className="inline-flex h-8 items-center gap-1.5 rounded-full border border-[#fecaca] bg-[#fef2f2] px-3 text-[13px] font-medium text-[#b91c1c]">
                <span aria-hidden="true" className="h-2 w-2 rounded-full bg-[#dc2626]" />
                Offline
              </span>
            )}
          </div>
        </div>
      </header>

      {/* Main Content */}
      {!issuedTicket ? (
        <main className="print-hidden relative z-10 mx-auto grid w-full max-w-[1280px] flex-1 content-start items-start gap-6 px-4 py-6 sm:px-8 sm:py-8 lg:grid-cols-[340px_minmax(0,1fr)] lg:gap-8 lg:px-12 lg:py-10">
          {/* Welcome Card */}
          <section
            aria-labelledby="brand-title"
            className={cx(glassCardClass, "relative flex flex-col gap-6 overflow-hidden p-6 sm:p-8")}
          >
            <div className="relative flex flex-col gap-2.5">
              <h2
                id="brand-title"
                className="text-2xl font-bold leading-snug text-[#371f76] sm:text-[26px]"
              >
                Selamat datang di Raja Emas Indonesia
              </h2>
              <p className="flex items-start gap-2 text-base text-[#525252]">
                <svg
                  width="20"
                  height="20"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="#966e0e"
                  strokeWidth="1.75"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  aria-hidden="true"
                  className="mt-0.5 shrink-0"
                >
                  <path d="M9 11a3 3 0 1 0 6 0a3 3 0 0 0 -6 0" />
                  <path d="M17.657 16.657l-4.243 4.243a2 2 0 0 1 -2.827 0l-4.244 -4.243a8 8 0 1 1 11.314 0" />
                </svg>
                <span>{branchName}</span>
              </p>
            </div>

            <div className="relative flex items-center justify-center py-2">
              <div
                aria-hidden="true"
                className="absolute h-60 w-60 rounded-full"
                style={{
                  background:
                    "radial-gradient(circle, rgba(225,193,98,0.38) 0%, rgba(225,193,98,0.12) 45%, rgba(225,193,98,0) 70%)",
                }}
              />
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src="/kiosk-emas.webp"
                alt="Emas Raja Emas Indonesia"
                className="relative h-52 w-auto rounded-2xl object-contain drop-shadow-[0_16px_32px_rgba(150,110,14,0.28)]"
              />
            </div>
          </section>

          {/* Form / Offline Card */}
          {!online ? (
            <section
              role="alert"
              aria-labelledby="off-title"
              className={cx(
                glassCardClass,
                "flex min-h-[380px] flex-col items-center justify-center gap-5 p-8 text-center sm:p-12",
              )}
            >
              <span
                aria-hidden="true"
                className="flex h-20 w-20 items-center justify-center rounded-full border border-[#ffe2e2] bg-[#fef2f2] text-[#dc2626]"
              >
                <svg
                  width="40"
                  height="40"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1.75"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                >
                  <path d="M12 18l.01 0" />
                  <path d="M9.172 15.172a4 4 0 0 1 5.656 0" />
                  <path d="M6.343 12.343a7.963 7.963 0 0 1 3.864 -2.14m4.163 .155a7.965 7.965 0 0 1 3.287 2" />
                  <path d="M3.515 9.515a12 12 0 0 1 3.544 -2.455m3.101 -.92a12 12 0 0 1 10.325 3.374" />
                  <path d="M3 3l18 18" />
                </svg>
              </span>
              <div className="flex max-w-md flex-col gap-2">
                <h1 id="off-title" className="text-2xl font-bold text-[#0f052c]">
                  Koneksi terputus
                </h1>
                <p className="text-base leading-relaxed text-[#525252]">
                  Pengambilan nomor antrian sementara tidak tersedia. Silakan hubungi petugas di counter.
                </p>
              </div>
              <p className="inline-flex h-10 items-center gap-2.5 rounded-full border border-[#eceafe] bg-white/70 px-4 text-sm text-[#525252]">
                <svg
                  className="animate-spin"
                  width="18"
                  height="18"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="#5436aa"
                  strokeWidth="2"
                  strokeLinecap="round"
                  aria-hidden="true"
                >
                  <path d="M12 3a9 9 0 1 0 9 9" />
                </svg>
                Mencoba menghubungkan kembali…
              </p>
            </section>
          ) : (
            <section
              aria-labelledby="form-title"
              className={cx(glassCardClass, "flex flex-col gap-5 p-5 sm:p-7 lg:px-9 lg:py-6")}
            >
              <h1 id="form-title" className="text-xl font-bold text-[#0f052c]">
                Ambil nomor antrian
              </h1>
              <hr className="m-0 border-0 border-t border-dashed border-[#d7d4fc]" />

              <form onSubmit={submitTicket} className="flex flex-col gap-5">
                {/* Step 1: Data diri */}
                <div className="flex flex-col gap-3">
                  <h2 className="flex items-center gap-2.5 text-base font-normal text-[#0f052c]">
                    <span
                      aria-hidden="true"
                      className="inline-flex h-6 w-6 items-center justify-center rounded-full bg-[#eceafe] text-[13px] font-semibold text-[#371f76]"
                    >
                      1
                    </span>
                    Data diri
                  </h2>
                  <div className="grid gap-4 sm:grid-cols-2">
                    <div className="flex flex-col gap-1.5">
                      <label htmlFor="kiosk-phone" className="text-base font-medium text-[#525252]">
                        Nomor HP
                      </label>
                      <input
                        id="kiosk-phone"
                        type="tel"
                        inputMode="numeric"
                        required
                        value={customerPhone}
                        onChange={(e) => setCustomerPhone(e.target.value)}
                        onBlur={() => setTouchedPhone(true)}
                        placeholder="08xx-xxxx-xxxx"
                        className={cx(
                          "h-14 w-full rounded-xl border bg-white px-4 text-lg text-[#0f052c] placeholder:text-[#737373] focus:outline-none focus:ring-3 focus:ring-[#d7d4fc] [&:-webkit-autofill]:shadow-[inset_0_0_0_1000px_#ffffff] [&:-webkit-autofill]:[-webkit-text-fill-color:#0f052c]",
                          phoneError
                            ? "border-[#dc2626] focus:border-[#dc2626]"
                            : "border-[#d4d4d4] focus:border-[#371f76]",
                        )}
                      />
                      {phoneError ? (
                        <p className="flex items-center gap-1.5 text-xs font-medium text-[#dc2626]">
                          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" className="shrink-0"><circle cx="12" cy="12" r="9" /><path d="M12 8v4" /><path d="M12 16h.01" /></svg>
                          <span>{phoneError}</span>
                        </p>
                      ) : null}
                    </div>

                    <div className="flex flex-col gap-1.5">
                      <label htmlFor="kiosk-name" className="text-base font-medium text-[#525252]">
                        Nama lengkap
                      </label>
                      <input
                        id="kiosk-name"
                        type="text"
                        required
                        value={customerName}
                        onChange={(e) => setCustomerName(e.target.value)}
                        onBlur={() => setTouchedName(true)}
                        placeholder="Masukkan nama lengkap"
                        className={cx(
                          "h-14 w-full rounded-xl border bg-white px-4 text-lg text-[#0f052c] placeholder:text-[#737373] focus:outline-none focus:ring-3 focus:ring-[#d7d4fc] [&:-webkit-autofill]:shadow-[inset_0_0_0_1000px_#ffffff] [&:-webkit-autofill]:[-webkit-text-fill-color:#0f052c]",
                          nameError
                            ? "border-[#dc2626] focus:border-[#dc2626]"
                            : "border-[#d4d4d4] focus:border-[#371f76]",
                        )}
                      />
                      {nameError ? (
                        <p className="flex items-center gap-1.5 text-xs font-medium text-[#dc2626]">
                          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" className="shrink-0"><circle cx="12" cy="12" r="9" /><path d="M12 8v4" /><path d="M12 16h.01" /></svg>
                          <span>{nameError}</span>
                        </p>
                      ) : null}
                    </div>
                  </div>
                </div>

                <hr className="m-0 border-0 border-t border-dashed border-[#d7d4fc]" />

                {/* Step 2: Pilih layanan */}
                <div className="flex flex-col gap-3">
                  <h2 className="flex items-center gap-2.5 text-base font-normal text-[#0f052c]">
                    <span
                      aria-hidden="true"
                      className="inline-flex h-6 w-6 items-center justify-center rounded-full bg-[#eceafe] text-[13px] font-semibold text-[#371f76]"
                    >
                      2
                    </span>
                    Pilih layanan
                  </h2>

                  {loadingServices ? (
                    <LoadingState label="Memuat layanan..." />
                  ) : servicesError ? (
                    <ErrorState error={servicesError} onRetry={() => void loadServices()} />
                  ) : services.length ? (
                    <div role="group" aria-label="Pilih layanan" className="grid gap-3 sm:grid-cols-2">
                      {services.map((service) => {
                        const isSelected = String(service.id) === selectedServiceId;
                        return (
                          <button
                            key={service.id}
                            type="button"
                            aria-pressed={isSelected}
                            onClick={() => setSelectedServiceId(String(service.id))}
                            className={cx(
                              "flex h-[72px] w-full items-center gap-3.5 rounded-2xl px-4 text-left transition focus-visible:outline-none focus-visible:ring-3 focus-visible:ring-[#371f76]",
                              isSelected
                                ? "border-[1.5px] border-[#5436aa] bg-[#eceafe]/85"
                                : "border border-[#eceafe] bg-white/70 hover:border-[#b3abf2]",
                            )}
                          >
                            <span
                              aria-hidden="true"
                              className={cx(
                                "flex w-7 shrink-0 items-center justify-center",
                                isSelected ? "text-[#371f76]" : "text-[#724f10]",
                              )}
                            >
                              <svg
                                width="26"
                                height="26"
                                viewBox="0 0 24 24"
                                fill="none"
                                stroke="currentColor"
                                strokeWidth="1.75"
                                strokeLinecap="round"
                                strokeLinejoin="round"
                              >
                                <path d={getServiceIconPath(service)} />
                              </svg>
                            </span>
                            <span className="flex min-w-0 flex-1 flex-col">
                              <span className="truncate text-[17px] font-medium leading-tight text-[#0f052c]">
                                {formatKioskServiceName(service.name)}
                              </span>
                              <span className="text-sm text-[#525252]">
                                Estimasi waktu ± {service.avg_duration_minutes} menit
                              </span>
                            </span>
                            {isSelected ? (
                              <span className="flex shrink-0 text-[#371f76]">
                                <svg
                                  width="22"
                                  height="22"
                                  viewBox="0 0 24 24"
                                  fill="currentColor"
                                  aria-label="Dipilih"
                                >
                                  <path d="M12 2c5.523 0 10 4.477 10 10s-4.477 10 -10 10s-10 -4.477 -10 -10s4.477 -10 10 -10zm3.293 7.293a1 1 0 0 0 -1.414 0l-3.293 3.293l-1.293 -1.293a1 1 0 1 0 -1.414 1.414l2 2a1 1 0 0 0 1.414 0l4 -4a1 1 0 0 0 0 -1.414z" />
                                </svg>
                              </span>
                            ) : (
                              <span
                                aria-hidden="true"
                                className="m-[1px] h-5 w-5 shrink-0 rounded-full border-[1.5px] border-[#737373]"
                              />
                            )}
                          </button>
                        );
                      })}
                    </div>
                  ) : (
                    <div className="py-6 text-center">
                      <Icon name="store" className="text-2xl text-slate-400" />
                      <p className="mt-2 font-bold text-[#0f052c]">Belum ada layanan aktif</p>
                      <p className="mt-1 text-xs text-[#525252]">
                        Hubungi petugas untuk mengaktifkan layanan.
                      </p>
                    </div>
                  )}
                </div>

                {ticketError ? <Alert tone="danger">{ticketError}</Alert> : null}

                <hr className="m-0 border-0 border-t border-dashed border-[#d7d4fc]" />

                <button
                  type="submit"
                  disabled={!canSubmit}
                  className="inline-flex h-14 w-full items-center justify-center gap-2 rounded-full bg-[#371f76] px-7 text-lg font-semibold text-[#f6f6ff] transition hover:bg-[#5436aa] disabled:cursor-not-allowed disabled:bg-[#e5e5e5] disabled:text-[#525252]"
                >
                  {issuing ? (
                    <>
                      <Icon name="spinner" spin />
                      <span>Membuat nomor antrian...</span>
                    </>
                  ) : (
                    "Ambil nomor antrian"
                  )}
                </button>
              </form>
            </section>
          )}
        </main>
      ) : (
        <main className="print-hidden relative z-10 mx-auto flex w-full max-w-[1280px] flex-1 items-center justify-center px-4 py-8 sm:px-8 sm:pb-16">
          <section
            aria-live="polite"
            aria-labelledby="ok-title"
            className={cx(glassCardClass, "flex w-full max-w-[640px] flex-col gap-6 p-6 sm:px-10 sm:py-9")}
          >
            <h1 id="ok-title" className="text-center text-2xl font-bold text-[#0f052c] sm:text-[26px]">
              Nomor antrian kamu
            </h1>
            <div className="flex flex-col items-center gap-2 text-center">
              <p className="text-7xl font-semibold leading-none tracking-[-2px] text-[#371f76] tabular-nums sm:text-[112px]">
                {issuedTicket.ticket_code}
              </p>
              <p className="text-base text-[#525252]">
                {issuedTicket.service_name}
                {issuedEstimateMinutes ? ` · Estimasi waktu tunggu ± ${issuedEstimateMinutes} menit` : ""}
              </p>
            </div>

            <div className="flex items-center gap-4 rounded-2xl border border-[#bbf7d0] bg-[#f0fdf4] px-5 py-4">
              <span aria-hidden="true" className="flex shrink-0 text-[#15803d]">
                <svg
                  width="36"
                  height="36"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1.75"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                >
                  <path d="M3 21l1.65 -3.8a9 9 0 1 1 3.4 2.9l-5.05 .9" />
                  <path d="M9 10a.5 .5 0 0 0 1 0v-1a.5 .5 0 0 0 -1 0v1a5 5 0 0 0 5 5h1a.5 .5 0 0 0 0 -1h-1a.5 .5 0 0 0 0 1" />
                </svg>
              </span>
              <p className="text-base leading-relaxed text-[#14532d] sm:text-[17px]">
                Link untuk memantau antrian akan dikirim ke WhatsApp{" "}
                <span className="font-semibold tabular-nums whitespace-nowrap">
                  {issuedTicket.phone ? formatWaDisplay(issuedTicket.phone) : "-"}
                </span>
              </p>
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <button
                type="button"
                disabled={printing}
                onClick={handlePrintTicket}
                className="inline-flex h-14 w-full items-center justify-center gap-2 rounded-full border border-[#371f76] bg-white/70 px-7 text-lg font-semibold text-[#371f76] transition hover:bg-[#f6f6ff] disabled:opacity-50"
              >
                <svg
                  width="20"
                  height="20"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1.75"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  aria-hidden="true"
                >
                  <path d="M17 17h2a2 2 0 0 0 2 -2v-4a2 2 0 0 0 -2 -2h-14a2 2 0 0 0 -2 2v4a2 2 0 0 0 2 2h2" />
                  <path d="M17 9v-4a2 2 0 0 0 -2 -2h-6a2 2 0 0 0 -2 2v4" />
                  <path d="M7 15a2 2 0 0 1 2 -2h6a2 2 0 0 1 2 2v4a2 2 0 0 1 -2 2h-6a2 2 0 0 1 -2 -2l0 -4" />
                </svg>
                <span>Cetak tiket</span>
              </button>
              <button
                type="button"
                onClick={resetKiosk}
                className="inline-flex h-14 w-full items-center justify-center rounded-full bg-[#371f76] px-7 text-lg font-semibold text-[#f6f6ff] transition hover:bg-[#5436aa]"
              >
                Selesai
              </button>
            </div>
          </section>
        </main>
      )}

      {/* Hidden Thermal Print Layout (Blueprint BP-ECO58 / 58mm paper, 48mm print width) */}
      {issuedTicket ? (
        <div className="print-ticket kiosk-print-ticket hidden bg-white p-1.5 text-center text-black">
          <p className="text-xs font-extrabold uppercase tracking-wider">Raja Emas Indonesia</p>
          <p className="mt-0.5 text-xs font-semibold">{issuedTicket.branch_name}</p>
          {issuedTicket.customer_name ? (
            <p className="mt-0.5 text-xs font-bold text-black">{issuedTicket.customer_name}</p>
          ) : null}
          {issuedTicket.phone ? <p className="mt-0.5 text-[11px] text-black">{issuedTicket.phone}</p> : null}
          <div className="my-2 border-y border-dashed border-black py-2.5">
            <p className="text-xs font-bold uppercase tracking-wider">Nomor antrian</p>
            <p className="mt-1 text-[52px] font-black leading-none tracking-tight">{issuedTicket.ticket_code}</p>
          </div>
          <p className="text-base font-extrabold">{issuedTicket.service_name}</p>
          <p className="mt-1 text-xs font-medium">{formatDateTime(issuedTicket.queued_at)}</p>
          <p className="mt-2 border-t border-dashed border-black pt-2 text-[11px] font-medium">
            Mohon menunggu nomor dipanggil di layar.
          </p>
        </div>
      ) : null}
    </div>
  );
}
