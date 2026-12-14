"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Image from "next/image";
import { BranchDeviceGate } from "@/components/branch-device-gate";
import { KioskBackground } from "@/components/kiosk-background";
import { Icon } from "@/components/icon";
import { TvGoldChart } from "@/components/tv-gold-chart";
import { ErrorState, LoadingState, cx } from "@/components/ui";
import { api, mediaUrl } from "@/lib/api";
import { errorMessage, formatClock, formatDate, formatGoldProductName, formatTime } from "@/lib/format";
import { getYouTubeVideoId, youtubeEmbedUrl } from "@/lib/video";
import type { CalledTicket, DisplayData } from "@/lib/types";
import { useQueueSocket } from "@/lib/ws";

function callSignature(call: CalledTicket): string {
  return `${call.id}:${call.call_count}`;
}

export default function TvPage() {
  return (
    <BranchDeviceGate label="TV Display">
      {({ branchCode }) => <TvContent branchCode={branchCode} />}
    </BranchDeviceGate>
  );
}

function TvContent({ branchCode }: { branchCode: string }) {
  const [display, setDisplay] = useState<DisplayData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<unknown>(null);
  const [now, setNow] = useState<Date | null>(null);
  const [lastUpdated, setLastUpdated] = useState<string | null>(null);
  const [muted, setMuted] = useState(false);
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [fullscreen, setFullscreen] = useState(false);
  const [announcement, setAnnouncement] = useState("");
  const [speechError, setSpeechError] = useState<string | null>(null);
  const [failedVideoUrl, setFailedVideoUrl] = useState<string | null>(null);
  const [rightPanelMode, setRightPanelMode] = useState<"video" | "chart">("video");
  const [callFlash, setCallFlash] = useState<CalledTicket | null>(null);
  const callFlashTimer = useRef<number | null>(null);
  const speakTimer = useRef<number | null>(null);
  const initialized = useRef(false);
  const previousCalls = useRef<Set<string>>(new Set());
  const mutedRef = useRef(false);
  const serverOffset = useRef(0);
  const audioCtxRef = useRef<AudioContext | null>(null);
  const callAudioRef = useRef<HTMLAudioElement | null>(null);
  const speechQueueRef = useRef<CalledTicket[]>([]);
  const isSpeakingRef = useRef(false);
  const videoElRef = useRef<HTMLVideoElement>(null);

  const loadDisplay = useCallback(async (background = false) => {
    if (!background) setLoading(true);
    setError(null);
    try {
      const result = await api.display(branchCode);
      if (!initialized.current) serverOffset.current = new Date(result.server_time).getTime() - Date.now();
      setDisplay(result);
      setLastUpdated(result.server_time);
    } catch (loadError) {
      setError(loadError);
    } finally {
      setLoading(false);
    }
  }, [branchCode]);

  useEffect(() => {
    initialized.current = false;
    previousCalls.current.clear();
    if (callFlashTimer.current) window.clearTimeout(callFlashTimer.current);
    if (speakTimer.current) window.clearTimeout(speakTimer.current);
    speechQueueRef.current = [];
    isSpeakingRef.current = false;
    callAudioRef.current?.pause();
    callAudioRef.current = null;
    setCallFlash(null);
    setIsSpeaking(false);
    setAnnouncement("");
    setDisplay(null);
    void loadDisplay();
    setNow(new Date());
    const timer = setInterval(() => setNow(new Date(Date.now() + serverOffset.current)), 1000);
    const refreshTimer = setInterval(() => void loadDisplay(true), 300000);
    window.localStorage.removeItem("antrian_tv_muted");
    mutedRef.current = false;
    setMuted(false);

    const unlockAudio = () => {
      try {
        const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
        if (AudioCtx) {
          if (!audioCtxRef.current) audioCtxRef.current = new AudioCtx();
          if (audioCtxRef.current.state === "suspended") void audioCtxRef.current.resume();
        }
      } catch {
        // Ignore autoplay unlock errors until user interaction.
      }
    };
    unlockAudio();
    window.addEventListener("pointerdown", unlockAudio, { passive: true });
    window.addEventListener("touchstart", unlockAudio, { passive: true });
    window.addEventListener("keydown", unlockAudio, { passive: true });

    return () => {
      clearInterval(timer);
      clearInterval(refreshTimer);
      window.removeEventListener("pointerdown", unlockAudio);
      window.removeEventListener("touchstart", unlockAudio);
      window.removeEventListener("keydown", unlockAudio);
      if (speakTimer.current) window.clearTimeout(speakTimer.current);
      speechQueueRef.current = [];
      isSpeakingRef.current = false;
      callAudioRef.current?.pause();
      callAudioRef.current = null;
    };
  }, [loadDisplay]);

  useQueueSocket<DisplayData>(
    `display.${branchCode}`,
    (message) => {
      if (["connected", "pong"].includes(message.event)) return;
      if (message.data && Array.isArray(message.data.called) && Array.isArray(message.data.next)) {
        if (!initialized.current) serverOffset.current = new Date(message.data.server_time).getTime() - Date.now();
        setDisplay(message.data);
        setLastUpdated(message.data.server_time);
      } else {
        void loadDisplay(true);
      }
    },
    { pollInterval: 5000, fallback: () => loadDisplay(true) },
  );

  const playCallChime = useCallback(async () => {
    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;
    if (!audioCtxRef.current) audioCtxRef.current = new AudioCtx();
    const ctx = audioCtxRef.current;
    if (ctx.state === "suspended") {
      await ctx.resume();
    }
    if (ctx.state !== "running") {
      return;
    }
    const nowTime = ctx.currentTime;
    const notes = [
      { freq: 587.33, start: 0, duration: 0.22 },
      { freq: 880, start: 0.18, duration: 0.36 },
    ];
    notes.forEach(({ freq, start, duration }) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = "sine";
      osc.frequency.setValueAtTime(freq, nowTime + start);
      gain.gain.setValueAtTime(0.001, nowTime + start);
      gain.gain.exponentialRampToValueAtTime(0.18, nowTime + start + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.001, nowTime + start + duration);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(nowTime + start);
      osc.stop(nowTime + start + duration + 0.02);
    });
  }, []);

  const playNextQueuedCall = useCallback(() => {
    if (mutedRef.current || isSpeakingRef.current) return;
    const nextCall = speechQueueRef.current.shift();
    if (!nextCall) {
      setIsSpeaking(false);
      return;
    }
    isSpeakingRef.current = true;
    setIsSpeaking(true);
    setSpeechError(null);
    void playCallChime().catch(() => setSpeechError("Nada panggilan awal tidak dapat diputar."));

    const spokenCode = nextCall.ticket_code
      .replace(/-/g, " ")
      .split("")
      .filter((char) => char.trim().length > 0)
      .join(", ");
    const text = `Nomor antrean ${spokenCode}, layanan ${nextCall.service_name}, silakan menuju ${nextCall.counter_name}.`;
    setAnnouncement(text);

    if (speakTimer.current) window.clearTimeout(speakTimer.current);
    speakTimer.current = window.setTimeout(() => {
      if (mutedRef.current) {
        speechQueueRef.current = [];
        isSpeakingRef.current = false;
        setIsSpeaking(false);
        return;
      }
      const audio = new Audio(api.displayTtsUrl(text));
      audio.preload = "auto";
      callAudioRef.current = audio;
      let finished = false;
      const finishCurrent = () => {
        if (finished) return;
        finished = true;
        if (callAudioRef.current === audio) callAudioRef.current = null;
        isSpeakingRef.current = false;
        setIsSpeaking(false);
        playNextQueuedCall();
      };
      const failPlayback = () => {
        if (finished) return;
        setSpeechError("Audio panggilan tidak dapat diputar. Periksa koneksi ke server.");
        finishCurrent();
      };
      audio.addEventListener("ended", finishCurrent, { once: true });
      audio.addEventListener("error", failPlayback, { once: true });
      void audio.play().catch(failPlayback);
    }, 350);
  }, [playCallChime]);

  const speakCalls = useCallback((calls: CalledTicket[]) => {
    if (!calls.length || mutedRef.current) return;
    const sorted = [...calls].sort((a, b) => new Date(a.called_at ?? 0).getTime() - new Date(b.called_at ?? 0).getTime());
    const existingSigs = new Set(speechQueueRef.current.map(callSignature));
    for (const call of sorted) {
      const sig = callSignature(call);
      if (!existingSigs.has(sig)) {
        speechQueueRef.current.push(call);
        existingSigs.add(sig);
      }
    }
    if (speechQueueRef.current.length > 6) {
      speechQueueRef.current = speechQueueRef.current.slice(-6);
    }
    playNextQueuedCall();
  }, [playNextQueuedCall]);

  useEffect(() => {
    if (!display) return;
    const signatures = new Set(display.called.map(callSignature));
    if (!initialized.current) {
      initialized.current = true;
      previousCalls.current = signatures;
      return;
    }
    const newCalls = display.called
      .filter((call) => !previousCalls.current.has(callSignature(call)))
      .sort((a, b) => new Date(b.called_at ?? 0).getTime() - new Date(a.called_at ?? 0).getTime());
    if (newCalls.length) {
      setAnnouncement(newCalls.map((call) => `${call.ticket_code} menuju ${call.counter_name}`).join(". "));
      speakCalls(newCalls);
      setCallFlash(newCalls[0]);
      if (callFlashTimer.current) window.clearTimeout(callFlashTimer.current);
      callFlashTimer.current = window.setTimeout(() => setCallFlash(null), 6500);
    } else {
      setCallFlash((current) => (current && display.called.some((call) => call.id === current.id) ? current : null));
    }
    previousCalls.current = signatures;
  }, [display, speakCalls]);

  useEffect(() => () => {
    if (callFlashTimer.current) window.clearTimeout(callFlashTimer.current);
    if (speakTimer.current) window.clearTimeout(speakTimer.current);
  }, []);

  useEffect(() => {
    const onChange = () => setFullscreen(Boolean(document.fullscreenElement));
    document.addEventListener("fullscreenchange", onChange);
    return () => document.removeEventListener("fullscreenchange", onChange);
  }, []);

  const videoUrl = display?.tv_video.url ?? "";
  const youtubeVideoId = getYouTubeVideoId(videoUrl);
  const videoError = failedVideoUrl === videoUrl ? "Video tidak dapat diputar. Periksa file video di Superadmin." : null;

  useEffect(() => {
    if (videoElRef.current) {
      videoElRef.current.muted = true;
      videoElRef.current.defaultMuted = true;
    }
  }, [rightPanelMode]);

  const toggleFullscreen = async () => {
    try {
      if (document.fullscreenElement) await document.exitFullscreen();
      else await document.documentElement.requestFullscreen();
    } catch {
      setSpeechError("Mode layar penuh tidak tersedia pada browser ini.");
    }
  };

  const calls = [...(display?.called ?? [])].sort((a, b) => new Date(b.called_at ?? 0).getTime() - new Date(a.called_at ?? 0).getTime());
  const serving = display?.serving ?? [];
  const activeCall = calls[0] ?? serving[0] ?? null;
  const recentCalls = calls.filter((c) => c.id !== activeCall?.id).slice(0, 3);
  const nextTickets = display?.next.slice(0, 5) ?? [];
  const hasChartHistory = Boolean(display?.gold_price_history?.length);
  const hasLmReiPrices = Boolean(display?.lm_rei_prices?.items?.length);
  const hasVideo = Boolean(display?.tv_video.enabled && videoUrl);

  const canShowSecondPhase = hasChartHistory || hasLmReiPrices;

  useEffect(() => {
    if (!canShowSecondPhase) {
      setRightPanelMode("video");
      return;
    }
    const delayMs = rightPanelMode === "video" ? 5 * 60 * 1000 : 3 * 60 * 1000;
    const timer = window.setTimeout(() => {
      setRightPanelMode((prev) => (prev === "video" ? "chart" : "video"));
    }, delayMs);
    return () => window.clearTimeout(timer);
  }, [canShowSecondPhase, rightPanelMode]);

  useEffect(() => {
    if (rightPanelMode === "video" && videoElRef.current) {
      videoElRef.current.currentTime = 0;
      void videoElRef.current.play().catch(() => {});
    }
  }, [rightPanelMode]);

  const showChartSlide = rightPanelMode === "chart" && hasChartHistory;
  const activeBottomTab: "karat" | "lm_rei" = rightPanelMode === "chart" && hasLmReiPrices ? "lm_rei" : "karat";

  const goldTables = display?.gold_prices ? Object.entries(display.gold_prices.tabel) : [];
  const karatEntry = goldTables.find(([, t]) => !t.kolom.includes("kadar")) ?? goldTables[0];
  const buybackEntry = goldTables.find(([, t]) => t.kolom.includes("kadar")) ?? goldTables[1];
  const goldCurrency = new Intl.NumberFormat("id-ID", {
    style: "currency",
    currency: display?.gold_prices?.mata_uang || "IDR",
    maximumFractionDigits: 0,
  });
  const formatKaratPrice = (value: string) => value.replace(/^Rp\s*/i, "");
  const formatRpPrice = (value: string | null | undefined, raw: number) => {
    const base = value || goldCurrency.format(raw);
    return base.replace(/^Rp\s+/i, "Rp");
  };
  const karatItems = karatEntry?.[1]?.wilayah?.[0]?.harga ?? [];
  const karatRows: Array<typeof karatItems> = [];
  for (let i = 0; i < karatItems.length; i += 7) {
    karatRows.push(karatItems.slice(i, i + 7));
  }
  const lmReiItems = display?.lm_rei_prices?.items ?? [];
  const lmReiRows: Array<typeof lmReiItems> = [];
  for (let i = 0; i < lmReiItems.length; i += 5) {
    lmReiRows.push(lmReiItems.slice(i, i + 5));
  }
  const formatLmReiLabel = (item: (typeof lmReiItems)[number]) => {
    const formattedWeight = item.weight_grams.toLocaleString("id-ID", { maximumFractionDigits: 2 });
    return item.code === "LMK-20" ? `Kitkat Gold ${formattedWeight} gr` : `${formattedWeight} gr`;
  };
  const buybackItems = buybackEntry?.[1]?.wilayah?.[0]?.harga.slice(0, 6) ?? [];

  return (
    <main
      className="tv-target-root relative flex min-h-dvh flex-col overflow-x-hidden overflow-y-auto bg-[#f6f6ff] text-[#0f052c] tabular-nums md:h-dvh md:overflow-hidden"
    >
      <KioskBackground />
      <style>{`
        @keyframes tvCallIn { 0% { opacity: 0; transform: translateY(14px) scale(0.96); } 60% { opacity: 1; } 100% { opacity: 1; transform: none; } }
        @keyframes tvRingPulse { 0% { box-shadow: 0 0 0 0 rgba(114,85,215,0.35), 0 16px 48px rgba(15,5,44,0.06); } 100% { box-shadow: 0 0 0 24px rgba(114,85,215,0), 0 16px 48px rgba(15,5,44,0.06); } }
        .tv-v1-glass { background: rgba(255,255,255,0.6); -webkit-backdrop-filter: blur(32px) saturate(160%); backdrop-filter: blur(32px) saturate(160%); border: 1px solid rgba(255,255,255,0.85); box-shadow: 0 16px 48px rgba(15,5,44,0.06), inset 0 1px 0 rgba(255,255,255,0.9); }
        .tv-v1-navbar { background: rgba(255,255,255,0.28); -webkit-backdrop-filter: blur(16px) saturate(140%); backdrop-filter: blur(16px) saturate(140%); }
        .tv-v1-ring { animation: tvRingPulse 1.4s ease-out 2; }
        .tv-v1-call { animation: tvCallIn 0.7s cubic-bezier(0.2,0.8,0.2,1) both; }
        @keyframes tvRowIn { from { opacity: 0; transform: translateY(14px); } to { opacity: 1; transform: none; } }
        @keyframes tvChartDraw { from { stroke-dashoffset: 1000; } to { stroke-dashoffset: 0; } }
        @keyframes tvSwapGold { 0% { box-shadow: 0 0 0 0 rgba(225,193,98,0.55), 0 16px 48px rgba(15,5,44,0.06), inset 0 1px 0 rgba(255,255,255,0.9); } 100% { box-shadow: 0 0 0 20px rgba(225,193,98,0), 0 16px 48px rgba(15,5,44,0.06), inset 0 1px 0 rgba(255,255,255,0.9); } }
        .tv-row-in { animation: tvRowIn 0.55s cubic-bezier(0.2,0.8,0.2,1) both; }
        .tv-chart-draw { stroke-dasharray: 1000; animation: tvChartDraw 1.6s cubic-bezier(0.4,0,0.2,1) 0.55s both; }
        .tv-v1-swap { animation: tvSwapGold 1.2s ease-out 0.2s both; }
        @media (prefers-reduced-motion: reduce) { .tv-v1-ring, .tv-v1-call, .tv-row-in, .tv-chart-draw, .tv-v1-swap { animation: none; } }
        @media (min-width: 768px) {
          .tv-target-root { height: 100dvh; min-height: 0; }
          .tv-target-header { min-height: clamp(48px, 7.2dvh, 104px); padding-block: clamp(4px, 0.75dvh, 14px); }
          .tv-target-header-inner { max-width: none; padding-inline: clamp(16px, 2.5vw, 64px); }
          .tv-target-brand { gap: clamp(6px, 0.7vw, 12px); }
          .tv-target-brand-mark { height: clamp(26px, 3.8dvh, 56px); width: clamp(26px, 3.8dvh, 56px); }
          .tv-target-brand-name { font-size: clamp(11px, 1.5dvh, 22px); }
          .tv-target-header-tools { gap: clamp(8px, 1vw, 20px); }
          .tv-target-clock { gap: clamp(8px, 1vw, 20px); font-size: clamp(10px, 1.35dvh, 18px); }
          .tv-target-time { font-size: clamp(16px, 2.45dvh, 40px); }
          .tv-target-content { max-width: none; gap: clamp(8px, 1.25dvh, 24px); padding: clamp(8px, 1.35dvh, 32px) clamp(16px, 2.5vw, 64px) clamp(10px, 1.6dvh, 40px); }
          .tv-target-title-row h1 { font-size: clamp(14px, 2.2dvh, 32px); line-height: 1.25; }
          .tv-target-title-row p { font-size: clamp(10px, 1.35dvh, 18px); line-height: 1.35; }
          .tv-target-grid { grid-template-columns: clamp(250px, 31vw, 600px) minmax(0, 1fr); gap: clamp(12px, 1.75vw, 40px); min-height: 0; }
          .tv-target-left { display: grid; grid-template-rows: minmax(0, 1fr) clamp(210px, 28dvh, 330px); gap: clamp(8px, 1.3dvh, 20px); min-height: 0; }
          .tv-target-right { display: grid; grid-template-rows: minmax(0, 1fr) clamp(210px, 28dvh, 330px); gap: clamp(8px, 1.3dvh, 20px); min-height: 0; }
          .tv-target-queue { min-height: 0; gap: clamp(8px, 1.35dvh, 24px); padding: clamp(12px, 1.65dvh, 28px) clamp(14px, 1.6vw, 36px); border-radius: clamp(16px, 2.2dvh, 32px); }
          .tv-target-ticket-label { font-size: clamp(12px, 1.7dvh, 22px); }
          .tv-target-ticket-code { margin-top: clamp(2px, 0.35dvh, 6px); font-size: clamp(3.3rem, 9.8dvh, 9.5rem); }
          .tv-target-counter { margin-top: clamp(4px, 0.55dvh, 10px); gap: clamp(6px, 0.8vw, 14px); font-size: clamp(1.1rem, 2.5dvh, 2.5rem); }
          .tv-target-empty-call { margin-top: clamp(4px, 0.5dvh, 8px); font-size: clamp(0.8rem, 1.55dvh, 1.25rem); }
          .tv-target-counter-rule { width: clamp(14px, 1.6vw, 32px); }
          .tv-target-queue-list { gap: clamp(12px, 1.9dvh, 26px); padding-top: clamp(14px, 2.2dvh, 30px); padding-bottom: clamp(4px, 0.8dvh, 14px); }
          .tv-target-section-title { font-size: clamp(10px, 1.2dvh, 15px); }
          .tv-target-waiting-badge { height: clamp(20px, 2.2dvh, 28px); padding-inline: clamp(8px, 0.7vw, 12px); font-size: clamp(10px, 1.15dvh, 15px); }
          .tv-target-ticket-list { gap: clamp(10px, 1.4vw, 32px); }
          .tv-target-queue-code { font-size: clamp(0.95rem, 2.05dvh, 1.75rem); }
          .tv-target-buyback { height: 100%; min-height: 0; overflow: hidden; gap: clamp(4px, 0.65dvh, 10px); padding: clamp(12px, 1.65dvh, 26px) clamp(14px, 1.5vw, 32px); border-radius: clamp(14px, 1.8dvh, 24px); }
          .tv-target-buyback-title { font-size: clamp(0.9rem, 1.65dvh, 1.35rem); }
          .tv-target-buyback-list { flex: 1; min-height: 0; justify-content: space-between; }
          .tv-target-buyback-row { padding-block: clamp(2px, 0.4dvh, 8px); }
          .tv-target-buyback-name { font-size: clamp(0.75rem, 1.45dvh, 1.15rem); line-height: 1.25; }
          .tv-target-buyback-value { font-size: clamp(0.78rem, 1.55dvh, 1.25rem); line-height: 1.25; }
          .tv-target-video { min-height: 0; height: 100%; border-radius: clamp(16px, 2.2dvh, 32px); }
          .tv-target-karat { height: 100%; min-height: 0; gap: clamp(6px, 1.05dvh, 16px); padding: clamp(12px, 1.65dvh, 26px) clamp(14px, 1.6vw, 36px); border-radius: clamp(14px, 1.8dvh, 24px); }
          .tv-target-karat-title { font-size: clamp(0.85rem, 1.65dvh, 1.3rem); }
          .tv-target-updated { height: clamp(22px, 2.6dvh, 32px); padding-inline: clamp(8px, 0.75vw, 14px); font-size: clamp(10px, 1.15dvh, 14px); }
          .tv-target-karat-cell { padding: clamp(3px, 0.45dvh, 7px) clamp(6px, 0.6vw, 10px); border-radius: clamp(8px, 1dvh, 12px); }
          .tv-target-karat-name { font-size: clamp(0.65rem, 1.25dvh, 0.95rem); line-height: 1.3; }
          .tv-target-karat-value { font-size: clamp(0.75rem, 1.6dvh, 1.25rem); line-height: 1.3; }
        }
      `}</style>

      <a href="#tv-content" className="skip-link">Lewati ke informasi antrian</a>

      <header className="tv-target-header tv-v1-navbar relative z-10 min-h-[76px] shrink-0 py-3">
        <div className="tv-target-header-inner mx-auto flex h-full w-full max-w-[1920px] items-center justify-between gap-2 px-4 sm:px-6 lg:px-10">
          <div className="tv-target-brand inline-flex min-w-0 items-center gap-2.5">
            <Image
              src="/logo-rei-2.webp"
              alt="Logo Raja Emas Indonesia"
              width={32}
              height={32}
              sizes="32px"
              className="tv-target-brand-mark h-8 w-8 shrink-0 object-contain"
              priority
            />
            <span
              className="tv-target-brand-name whitespace-nowrap text-sm font-bold uppercase tracking-[0.01em] text-[#966e0e] sm:text-base"
              style={{ fontFamily: "var(--font-open-sans), 'Open Sans', sans-serif" }}
            >
              Raja Emas Indonesia
            </span>
          </div>

          <div className="tv-target-header-tools flex flex-wrap items-center justify-end gap-2.5 sm:gap-3.5">
            {!fullscreen ? (
              <button
                type="button"
                onClick={() => void toggleFullscreen()}
                className="inline-flex h-8 w-8 items-center justify-center rounded-full border border-[#d4d4d4] bg-white/70 text-[#525252] transition hover:bg-white"
                aria-label="Tampilkan layar penuh"
                title="Layar penuh"
              >
                <Icon name="expand" />
              </button>
            ) : null}
            <p className="tv-target-clock flex items-baseline gap-2.5 text-xs text-[#525252] sm:gap-3 sm:text-sm">
              <span>{now ? formatDate(now.toISOString(), { weekday: "long", day: "numeric", month: "long", year: "numeric" }) : "Memuat tanggal"}</span>
              <span className="tv-target-time text-xl font-medium tracking-tight text-[#0f052c] tabular-nums sm:text-2xl">
                {now ? formatClock(now).slice(0, 5).replace(":", ".") : "--.--"}
              </span>
            </p>
          </div>
        </div>
      </header>

      <div id="tv-content" className="tv-target-content relative z-10 mx-auto flex w-full max-w-[1920px] flex-1 flex-col gap-2.5 px-4 py-2.5 sm:px-6 md:min-h-0 md:px-6 md:py-3 lg:px-10">
        {loading ? (
          <div className="flex flex-1 items-center justify-center">
            <LoadingState label="Menghubungkan ke layanan antrian..." />
          </div>
        ) : error && !display ? (
          <div className="mx-auto w-full max-w-xl">
            <ErrorState error={error} onRetry={() => void loadDisplay()} />
          </div>
        ) : (
          <>
            {error ? (
              <div className="shrink-0 rounded-xl border border-amber-300/70 bg-amber-50 px-4 py-1.5 text-xs font-bold text-amber-800" role="status">
                Menampilkan data terakhir. {errorMessage(error)}
              </div>
            ) : null}
            {speechError ? (
              <div className="shrink-0 rounded-xl border border-amber-300/70 bg-amber-50 px-4 py-1.5 text-xs font-bold text-amber-800" role="status">
                {speechError}
              </div>
            ) : null}

            <div className="tv-target-title-row shrink-0 flex flex-wrap items-center justify-between gap-2">
              <div>
                <h1 className="text-xl font-bold tracking-tight text-[#371f76] sm:text-2xl">
                  Selamat datang di Raja Emas Indonesia
                </h1>
                <p className="mt-1 flex items-center gap-1.5 text-xs leading-none text-[#525252] sm:text-sm">
                  <svg className="h-[1.15em] w-[1.15em] shrink-0 text-[#525252]" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                    <path d="M12 21s-6-5.686-6-10a6 6 0 1 1 12 0c0 4.314-6 10-6 10z" />
                    <circle cx="12" cy="11" r="2.5" />
                  </svg>
                  <span className="leading-none">{(display?.branch?.name ?? branchCode).replace(/^raja\s+emas(?:\s+indonesia)?\s*[-–—]\s*/i, "").replace(/\s*-\s*/g, " \u2013 ")}</span>
                </p>
              </div>
            </div>

            <div className="tv-target-grid grid flex-1 gap-4 md:min-h-0 md:grid-cols-[minmax(220px,0.47fr)_minmax(0,1fr)] lg:grid-cols-[minmax(330px,430px)_minmax(0,1fr)]">
              {/* LEFT COLUMN: Antrian + Harga Beli */}
              <div className="tv-target-left flex flex-col gap-3.5 md:min-h-0">
                <section
                  aria-label="Antrian"
                  aria-live="polite"
                  className={cx(
                    "tv-target-queue tv-v1-glass relative flex flex-1 flex-col justify-between gap-4 overflow-hidden rounded-[2rem] px-5 py-5 sm:px-8 sm:py-6",
                    callFlash && "tv-v1-ring border-[#b78e1a]"
                  )}
                >
                  <div className="tv-target-queue-main flex flex-1 flex-col items-center justify-center gap-1.5 text-center">
                    <span className="tv-target-ticket-label text-xs font-normal tracking-normal text-[#525252] sm:text-base">
                      Nomor antrian
                    </span>
                    {activeCall ? (
                      <>
                        <p
                          key={`${activeCall.id}-${activeCall.call_count}`}
                          className={cx(
                            "tv-target-ticket-code text-6xl font-semibold leading-none tracking-[-0.03em] text-[#371f76] tabular-nums sm:text-[5.5rem] xl:text-[6.75rem]",
                            callFlash && "tv-v1-call"
                          )}
                        >
                          {activeCall.ticket_code}
                        </p>
                        <p className={cx("tv-target-counter mt-1 inline-flex items-center gap-3 text-xl font-bold text-[#724f10] sm:text-2xl", callFlash && "tv-v1-call")}>
                          <span aria-hidden="true" className="tv-target-counter-rule h-[3px] w-7 rounded-full bg-[#724f10]" />
                          <span>{activeCall.counter_name || "Counter"}</span>
                          <span aria-hidden="true" className="tv-target-counter-rule h-[3px] w-7 rounded-full bg-[#724f10]" />
                        </p>
                      </>
                    ) : (
                      <>
                        <p className="tv-target-ticket-code text-6xl font-semibold leading-none tracking-[-0.03em] text-[#d7d4fc] tabular-nums sm:text-[5.5rem] xl:text-[6.75rem]">
                          ---
                        </p>
                        <p className="tv-target-empty-call mt-1 text-sm font-medium text-[#737373] sm:text-base">
                          Belum ada nomor yang dipanggil
                        </p>
                      </>
                    )}
                  </div>

                  <div className="tv-target-queue-list flex flex-col gap-4 border-t border-[#eceafe] pt-5 pb-1">
                    <div className="tv-target-queue-next flex flex-col gap-2">
                      <div className="flex flex-wrap items-center gap-2.5">
                        <h2 className="tv-target-section-title text-xs font-normal text-[#525252] sm:text-sm">Antrian berikutnya</h2>
                        <span className="tv-target-waiting-badge inline-flex h-7 items-center whitespace-nowrap rounded-full border border-[#d7d4fc] bg-[#eceafe] px-3 text-xs font-medium text-[#371f76] sm:text-sm">
                          {display?.next.length ?? 0} antrian menunggu
                        </span>
                      </div>
                      {nextTickets.length ? (
                        <ul className="tv-target-ticket-list flex flex-wrap items-center gap-6 sm:gap-8">
                          {nextTickets.map((item, idx) => (
                            <li key={`${item.service_code}-${idx}`}>
                              <span className="tv-target-queue-code whitespace-nowrap text-xl font-medium text-[#0f052c] tabular-nums sm:text-2xl">
                                {item.ticket_code}
                              </span>
                            </li>
                          ))}
                        </ul>
                      ) : (
                        <p className="tv-target-queue-code text-xl font-medium text-[#0f052c] sm:text-2xl">-</p>
                      )}
                    </div>
                    <div role="presentation" className="h-px bg-[#eceafe]" />
                    <div className="tv-target-queue-recent flex flex-col gap-2">
                      <h2 className="tv-target-section-title text-xs font-normal text-[#525252] sm:text-sm">Panggilan terakhir</h2>
                      {recentCalls.length ? (
                        <ul className="tv-target-ticket-list flex flex-wrap items-center gap-6 sm:gap-8">
                          {recentCalls.map((item) => (
                            <li key={item.id}>
                              <span className="tv-target-queue-code whitespace-nowrap text-xl font-medium text-[#0f052c] tabular-nums sm:text-2xl">
                                {item.ticket_code}
                              </span>
                            </li>
                          ))}
                        </ul>
                      ) : (
                        <p className="tv-target-queue-code text-xl font-medium text-[#0f052c] sm:text-2xl">-</p>
                      )}
                    </div>
                  </div>
                </section>

                <section
                  aria-label="Harga beli per gram"
                  className="tv-target-buyback tv-v1-glass flex shrink-0 flex-col gap-2 rounded-[1.5rem] px-5 py-4 sm:px-7 sm:py-5 md:min-h-0"
                >
                  <div className="flex shrink-0 items-baseline justify-between gap-2">
                    <h2 className="tv-target-buyback-title text-base font-bold text-[#0f052c] sm:text-lg">
                      Harga beli <span className="text-xs font-normal text-[#737373]">(per gram)</span>
                    </h2>
                  </div>
                  {buybackItems.length ? (
                    <ul className="tv-target-buyback-list flex flex-col divide-y divide-[#eceafe]">
                      {buybackItems.map((row, idx) => (
                        <li key={`${row.produk}-${idx}`} className="tv-target-buyback-row flex items-baseline justify-between gap-3 py-1.5">
                          <span className="tv-target-buyback-name truncate text-sm font-normal text-[#525252] sm:text-base" title={row.produk}>
                            {formatGoldProductName(row.produk)}
                          </span>
                          <span className="tv-target-buyback-value shrink-0 text-sm font-medium text-[#0f052c] tabular-nums sm:text-lg">
                            {formatRpPrice(row.harga_format, row.harga)}
                          </span>
                        </li>
                      ))}
                    </ul>
                  ) : (
                    <p className="my-auto text-center text-sm font-semibold text-[#737373]">
                      Data harga jual belum tersedia.
                    </p>
                  )}
                </section>
              </div>

              {/* RIGHT COLUMN: Video Perusahaan + Harga Emas Per Karat / LM REI */}
              <div className="tv-target-right flex min-w-0 flex-col gap-3.5 md:min-h-0">
                <section
                  aria-label={showChartSlide ? "Grafik harga LM Raja Emas Indonesia" : "Video perusahaan"}
                  className={cx(
                    "tv-target-video relative flex aspect-video min-h-[200px] flex-1 overflow-hidden rounded-[2rem] md:aspect-auto md:min-h-0",
                    showChartSlide && "tv-v1-swap"
                  )}
                >
                  <div
                    className={cx(
                      "flex h-full w-[200%] shrink-0 transition-transform duration-[900ms] ease-[cubic-bezier(0.65,0,0.35,1)]",
                      showChartSlide ? "-translate-x-1/2" : "translate-x-0",
                    )}
                  >
                    <div className="h-full w-1/2 shrink-0 overflow-hidden rounded-[2rem] bg-[rgba(39,19,88,0.9)] text-[#eceafe]">
                      {display && hasVideo ? (
                        videoError ? (
                          <div className="flex h-full w-full items-center justify-center px-6 text-center text-sm font-bold text-amber-200" role="status">
                            {videoError}
                          </div>
                        ) : youtubeVideoId ? (
                          showChartSlide ? null : (
                            <iframe
                              key={videoUrl}
                              src={youtubeEmbedUrl(youtubeVideoId, { autoplay: true, controls: false, loop: true })}
                              title={display.tv_video.title || "Video perusahaan"}
                              allow="autoplay; encrypted-media; picture-in-picture"
                              referrerPolicy="strict-origin-when-cross-origin"
                              className="h-full w-full border-0 bg-[#120729]"
                            />
                          )
                        ) : (
                          <video
                            ref={videoElRef}
                            key={videoUrl}
                            src={mediaUrl(videoUrl)}
                            autoPlay
                            muted
                            loop={!canShowSecondPhase}
                            playsInline
                            preload="auto"
                            onCanPlay={(event) => {
                              const el = event.currentTarget;
                              el.muted = true;
                              if (!showChartSlide && el.paused) {
                                void el.play().catch(() => {});
                              }
                            }}
                            onError={() => setFailedVideoUrl(videoUrl)}
                            onEnded={() => {
                              if (canShowSecondPhase) {
                                setRightPanelMode("chart");
                                return;
                              }
                              const el = videoElRef.current;
                              if (el) {
                                el.currentTime = 0;
                                void el.play().catch(() => {});
                              }
                            }}
                            id={`tv-video-${videoUrl}`}
                            className="h-full w-full bg-[#120729] object-contain"
                          />
                        )
                      ) : (
                        <div className="tv-target-video-empty flex h-full w-full flex-col items-center justify-center gap-3.5 bg-[rgba(39,19,88,0.9)] px-6 text-center text-[#eceafe]">
                          <span className="tv-target-play-icon flex h-[72px] w-[72px] items-center justify-center rounded-full border border-white/30 bg-white/[0.16] text-white">
                            <Icon name="play" size="lg" />
                          </span>
                          <span className="tv-target-video-title text-base font-normal text-[#eceafe]">Video perusahaan</span>
                        </div>
                      )}
                    </div>
                    <div className="h-full w-1/2 shrink-0 overflow-hidden rounded-[2rem]">
                      <TvGoldChart history={display?.gold_price_history ?? []} active={showChartSlide} />
                    </div>
                  </div>
                </section>

                <section
                  aria-label="Informasi harga"
                  className={cx(
                    "tv-target-karat tv-v1-glass flex shrink-0 flex-col gap-3 rounded-[1.5rem] px-5 py-4 sm:px-8 sm:py-5",
                    activeBottomTab === "lm_rei" && "tv-v1-swap"
                  )}
                >
                  <div className="tv-target-karat-header flex flex-wrap items-center justify-between gap-2">
                    <ul className="flex items-center gap-8" aria-label="Kategori harga">
                      <li className="relative pb-2">
                        <span
                          className={cx(
                            "tv-target-karat-title text-base font-bold transition-colors duration-300 sm:text-xl",
                            activeBottomTab === "karat" ? "text-[#0f052c]" : "text-[#737373]",
                          )}
                        >
                          Harga emas per karat
                        </span>
                        <span
                          aria-hidden="true"
                          className={cx(
                            "absolute bottom-0 left-0 right-0 h-[2px] origin-left rounded-full bg-[#371f76] transition-transform duration-500",
                            activeBottomTab === "karat" ? "scale-x-100" : "scale-x-0",
                          )}
                        />
                      </li>
                      {hasLmReiPrices ? (
                        <li className="relative pb-2">
                          <span
                            className={cx(
                              "tv-target-karat-title text-base font-bold transition-colors duration-300 sm:text-xl",
                              activeBottomTab === "lm_rei" ? "text-[#0f052c]" : "text-[#737373]",
                            )}
                          >
                            Harga LM Raja Emas
                          </span>
                          <span
                            aria-hidden="true"
                            className={cx(
                              "absolute bottom-0 left-0 right-0 h-[2px] origin-left rounded-full bg-[#371f76] transition-transform duration-500",
                              activeBottomTab === "lm_rei" ? "scale-x-100" : "scale-x-0",
                            )}
                          />
                        </li>
                      ) : null}
                    </ul>
                    {(activeBottomTab === "lm_rei" ? display?.lm_rei_prices?.updated_at : display?.gold_prices?.diperbarui) ? (
                      <span className="tv-target-updated inline-flex h-8 items-center gap-1.5 rounded-full border border-[#ead48e] bg-[rgba(246,239,217,0.85)] px-3 text-xs font-medium text-[#4a2f0c] sm:text-sm">
                        <Icon name="refresh" className="text-[#4a2f0c]" />
                        Diperbarui{" "}
                        {formatTime(
                          (activeBottomTab === "lm_rei" ? display?.lm_rei_prices?.updated_at : display?.gold_prices?.diperbarui) ?? "",
                        ).replace(":", ".")}
                      </span>
                    ) : null}
                  </div>

                  {activeBottomTab === "lm_rei" ? (
                    <div key="lm-tab" className="tv-target-karat-rows flex flex-1 flex-col justify-between">
                      {lmReiRows.map((rowGroup, rowIdx) => (
                        <div
                          key={`lm-row-${rowIdx}`}
                          className="tv-target-karat-row tv-row-in flex flex-col"
                          style={{ animationDelay: `${(rowIdx * 0.09 + 0.15).toFixed(2)}s` }}
                        >
                          {rowIdx > 0 ? <div role="presentation" aria-hidden="true" className="my-1 h-px bg-[#eceafe]" /> : null}
                          <div className="grid grid-cols-2 gap-x-4 gap-y-1.5 sm:grid-cols-3 md:grid-cols-5 md:gap-x-6">
                            {rowGroup.map((item) => {
                              const isKitkat = item.code === "LMK-20";
                              return (
                                <div
                                  key={item.code}
                                  className={cx(
                                    "tv-target-karat-cell flex min-w-0 flex-col justify-center rounded-xl px-2.5 py-1",
                                    isKitkat
                                      ? "border border-[#ead48e] bg-[rgba(246,239,217,0.85)]"
                                      : "border border-transparent",
                                  )}
                                >
                                  <span
                                    className={cx(
                                      "tv-target-karat-name truncate text-xs sm:text-[0.9375rem]",
                                      isKitkat ? "font-semibold text-[#724f10]" : "font-normal text-[#525252]",
                                    )}
                                  >
                                    {formatLmReiLabel(item)}
                                  </span>
                                  <span className="tv-target-karat-value whitespace-nowrap text-sm font-medium text-[#0f052c] tabular-nums sm:text-xl">
                                    {formatRpPrice(item.price_format, item.price)}
                                  </span>
                                </div>
                              );
                            })}
                          </div>
                        </div>
                      ))}
                    </div>
                  ) : karatRows.length ? (
                    <div key="karat-tab" className="tv-target-karat-rows flex flex-1 flex-col justify-between">
                      {karatRows.map((rowGroup, rowIdx) => (
                        <div
                          key={`karat-row-${rowIdx}`}
                          className="tv-target-karat-row tv-row-in flex flex-col"
                          style={{ animationDelay: `${(rowIdx * 0.09 + 0.15).toFixed(2)}s` }}
                        >
                          {rowIdx > 0 ? <div role="presentation" aria-hidden="true" className="my-1 h-px bg-[#eceafe]" /> : null}
                          <div className="tv-target-karat-items grid grid-cols-3 gap-x-3 gap-y-1.5 sm:grid-cols-4 md:grid-cols-7 md:gap-x-4">
                            {rowGroup.map((row, idx) => {
                              const isFirst = rowIdx === 0 && idx === 0;
                              return (
                                <div
                                  key={`${row.produk}-${idx}`}
                                  className={cx(
                                    "tv-target-karat-cell flex min-w-0 flex-col justify-center rounded-xl px-2.5 py-1",
                                    isFirst
                                      ? "border border-[#ead48e] bg-[rgba(246,239,217,0.85)]"
                                      : "border border-transparent"
                                  )}
                                >
                                  <span
                                    className={cx(
                                      "tv-target-karat-name truncate text-xs sm:text-[0.9375rem]",
                                      isFirst ? "font-semibold text-[#724f10]" : "font-normal text-[#525252]"
                                    )}
                                    title={formatGoldProductName(row.produk)}
                                  >
                                    {formatGoldProductName(row.produk)}
                                  </span>
                                  <span className="tv-target-karat-value whitespace-nowrap text-sm font-medium text-[#0f052c] tabular-nums sm:text-xl">
                                    {formatRpPrice(row.harga_format, row.harga)}
                                  </span>
                                </div>
                              );
                            })}
                          </div>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <p className="py-3 text-center text-sm font-semibold text-[#737373]">
                      Data harga emas per karat belum tersedia.
                    </p>
                  )}
                </section>
              </div>
            </div>
          </>
        )}
      </div>
      <div className="sr-only" aria-live="assertive" aria-atomic="true">{announcement}</div>
    </main>
  );
}
