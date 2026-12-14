"use client";

import {
  useEffect,
  useId,
  useRef,
  type ButtonHTMLAttributes,
  type HTMLAttributes,
  type InputHTMLAttributes,
  type ReactNode,
  type SelectHTMLAttributes,
  type TextareaHTMLAttributes,
} from "react";
import { createPortal } from "react-dom";
import Link from "next/link";
import { Icon, type IconName } from "./icon";
import { errorMessage, ticketStatusMeta } from "@/lib/format";
import type { TicketStatus } from "@/lib/types";

export function cx(...classes: Array<string | false | null | undefined>): string {
  return classes.filter(Boolean).join(" ");
}

type ButtonVariant = "primary" | "gold" | "secondary" | "outline" | "ghost" | "danger" | "dark";
type ButtonSize = "sm" | "md" | "lg" | "icon";

const buttonVariants: Record<ButtonVariant, string> = {
  primary: "bg-brand text-white shadow-sm shadow-brand/20 hover:bg-brand-dark",
  gold: "bg-gold text-navy shadow-sm shadow-gold/20 hover:bg-[#e1c162]",
  secondary: "bg-brand-soft text-brand-dark hover:bg-[#d7d4fc]",
  outline: "border border-line bg-white text-ink hover:border-brand/40 hover:bg-brand-soft/50",
  ghost: "text-ink hover:bg-slate-100",
  danger: "bg-red-600 text-white shadow-sm hover:bg-red-700",
  dark: "bg-navy text-white shadow-sm hover:bg-navy-soft",
};

const buttonSizes: Record<ButtonSize, string> = {
  sm: "min-h-9 gap-2 rounded-lg px-3 text-xs",
  md: "min-h-11 gap-2 rounded-xl px-4 text-sm",
  lg: "min-h-13 gap-2.5 rounded-xl px-6 text-base",
  icon: "h-10 w-10 rounded-xl",
};

interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  size?: ButtonSize;
  loading?: boolean;
  icon?: IconName;
}

export function Button({ variant = "primary", size = "md", loading, icon, className, children, disabled, ...props }: ButtonProps) {
  return (
    <button
      className={cx(
        "inline-flex items-center justify-center font-extrabold transition focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-brand/20 disabled:pointer-events-none disabled:opacity-50",
        buttonVariants[variant],
        buttonSizes[size],
        className,
      )}
      disabled={disabled || loading}
      aria-busy={loading || undefined}
      {...props}
    >
      {loading ? <Icon name="spinner" spin /> : icon ? <Icon name={icon} /> : null}
      {children}
    </button>
  );
}

interface ButtonLinkProps {
  href: string;
  variant?: ButtonVariant;
  size?: ButtonSize;
  icon?: IconName;
  className?: string;
  children: ReactNode;
  target?: string;
  rel?: string;
  "aria-label"?: string;
}

export function ButtonLink({ href, variant = "primary", size = "md", icon, className, children, ...props }: ButtonLinkProps) {
  return (
    <Link
      href={href}
      className={cx(
        "inline-flex items-center justify-center font-extrabold transition focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-brand/20",
        buttonVariants[variant],
        buttonSizes[size],
        className,
      )}
      {...props}
    >
      {icon ? <Icon name={icon} /> : null}
      {children}
    </Link>
  );
}

export function Card({ className, children, ...props }: HTMLAttributes<HTMLElement>) {
  return <section className={cx("rounded-2xl border border-line bg-white shadow-[0_12px_40px_-24px_rgba(15,5,44,0.28)]", className)} {...props}>{children}</section>;
}

export function Badge({ tone = "neutral", children, className }: { tone?: "neutral" | "info" | "warning" | "success" | "danger" | "gold"; children: ReactNode; className?: string }) {
  const tones = {
    neutral: "bg-slate-100 text-slate-600",
    info: "bg-blue-50 text-blue-700",
    warning: "bg-amber-50 text-amber-700",
    success: "bg-emerald-50 text-emerald-700",
    danger: "bg-red-50 text-red-700",
    gold: "bg-gold-soft text-gold-dark",
  };
  return <span className={cx("inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[11px] font-extrabold", tones[tone], className)}>{children}</span>;
}

export function TicketBadge({ status }: { status: TicketStatus }) {
  const meta = ticketStatusMeta(status);
  return <Badge tone={meta.tone}>{meta.label}</Badge>;
}

export function Field({ label, htmlFor, required, hint, error, children, className }: { label: string; htmlFor: string; required?: boolean; hint?: string; error?: string; children: ReactNode; className?: string }) {
  return (
    <div className={cx("space-y-2", className)}>
      <label htmlFor={htmlFor} className="flex items-center gap-1 text-sm font-extrabold text-ink">
        {label}
        {required ? <span className="text-red-500" aria-hidden="true">*</span> : <span className="text-xs font-semibold text-muted">(opsional)</span>}
      </label>
      {children}
      {error ? <p className="flex items-center gap-1.5 text-xs font-bold text-red-600"><Icon name="warning" />{error}</p> : hint ? <p className="text-xs leading-relaxed text-muted">{hint}</p> : null}
    </div>
  );
}

export function Input({ className, ...props }: InputHTMLAttributes<HTMLInputElement>) {
  return <input className={cx("form-control", className)} {...props} />;
}

export function Select({ className, children, ...props }: SelectHTMLAttributes<HTMLSelectElement>) {
  return <select className={cx("form-control appearance-none bg-[length:16px] bg-[right_1rem_center] bg-no-repeat pr-10", className)} {...props}>{children}</select>;
}

export function Textarea({ className, ...props }: TextareaHTMLAttributes<HTMLTextAreaElement>) {
  return <textarea className={cx("form-control min-h-24 resize-y", className)} {...props} />;
}

export function Alert({ tone = "info", title, children, className }: { tone?: "info" | "success" | "warning" | "danger"; title?: string; children: ReactNode; className?: string }) {
  const config = {
    info: { icon: "circleInfo" as IconName, style: "border-blue-100 bg-blue-50 text-blue-800" },
    success: { icon: "circleCheck" as IconName, style: "border-emerald-100 bg-emerald-50 text-emerald-800" },
    warning: { icon: "warning" as IconName, style: "border-amber-100 bg-amber-50 text-amber-800" },
    danger: { icon: "warning" as IconName, style: "border-red-100 bg-red-50 text-red-800" },
  }[tone];
  return (
    <div role={tone === "danger" ? "alert" : "status"} className={cx("flex gap-3 rounded-xl border px-4 py-3 text-sm", config.style, className)}>
      <Icon name={config.icon} className="mt-0.5 shrink-0" />
      <div className="min-w-0">{title ? <p className="font-extrabold">{title}</p> : null}<div className={title ? "mt-0.5 leading-relaxed" : "leading-relaxed"}>{children}</div></div>
    </div>
  );
}

export function LoadingState({ label = "Memuat data..." }: { label?: string }) {
  return (
    <div className="flex min-h-48 flex-col items-center justify-center gap-3 text-muted" role="status">
      <Icon name="spinner" spin size="xl" className="text-brand" />
      <p className="text-sm font-bold">{label}</p>
    </div>
  );
}

export function ErrorState({ error, onRetry }: { error: unknown; onRetry?: () => void }) {
  return (
    <Alert tone="danger" title="Data belum dapat dimuat">
      <p>{errorMessage(error)}</p>
      {onRetry ? <Button variant="outline" size="sm" icon="refresh" className="mt-3" onClick={onRetry}>Coba lagi</Button> : null}
    </Alert>
  );
}

export function EmptyState({ icon = "ticket", title, description, action }: { icon?: IconName; title: string; description: string; action?: ReactNode }) {
  return (
    <div className="flex min-h-52 flex-col items-center justify-center px-6 py-10 text-center">
      <span className="mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-brand-soft text-xl text-brand"><Icon name={icon} size="lg" /></span>
      <h3 className="font-extrabold text-ink">{title}</h3>
      <p className="mt-1 max-w-md text-sm leading-relaxed text-muted">{description}</p>
      {action ? <div className="mt-5">{action}</div> : null}
    </div>
  );
}

export function PageHeader({ eyebrow, title, description, actions }: { eyebrow?: string; title: string; description?: string; actions?: ReactNode }) {
  return (
    <div className="mb-6 flex flex-col justify-between gap-4 lg:flex-row lg:items-end">
      <div>
        {eyebrow ? <p className="mb-1 text-xs font-extrabold uppercase tracking-[0.16em] text-brand">{eyebrow}</p> : null}
        <h1 className="text-2xl font-black tracking-tight text-ink sm:text-3xl">{title}</h1>
        {description ? <p className="mt-1.5 max-w-2xl text-sm leading-relaxed text-muted">{description}</p> : null}
      </div>
      {actions ? <div className="flex flex-wrap items-center gap-2">{actions}</div> : null}
    </div>
  );
}

export function StatCard({ icon, label, value, detail, tone = "brand" }: { icon: IconName; label: string; value: string | number; detail?: string; tone?: "brand" | "gold" | "blue" | "navy" | "red" }) {
  const styles = {
    brand: "bg-brand-soft text-brand",
    gold: "bg-gold-soft text-gold-dark",
    blue: "bg-blue-50 text-blue-600",
    navy: "bg-slate-100 text-navy",
    red: "bg-red-50 text-red-600",
  }[tone];
  return (
    <Card className="p-5">
      <div className="flex items-start justify-between gap-3">
        <div><p className="text-xs font-extrabold uppercase tracking-wider text-muted">{label}</p><p className="mt-2 text-3xl font-black tracking-tight text-ink">{value}</p>{detail ? <p className="mt-1 text-xs text-muted">{detail}</p> : null}</div>
        <span className={cx("flex h-11 w-11 shrink-0 items-center justify-center rounded-xl text-lg", styles)}><Icon name={icon} size="lg" /></span>
      </div>
    </Card>
  );
}

interface ModalProps {
  open: boolean;
  onClose: () => void;
  title: string;
  description?: string;
  children: ReactNode;
  footer?: ReactNode;
  size?: "sm" | "md" | "lg";
  hideCloseButton?: boolean;
  hideHeaderDivider?: boolean;
}

export function Modal({
  open,
  onClose,
  title,
  description,
  children,
  footer,
  size = "md",
  hideCloseButton = false,
  hideHeaderDivider = false,
}: ModalProps) {
  const titleId = useId();
  const descriptionId = useId();
  const panelRef = useRef<HTMLDivElement>(null);
  const closeRef = useRef(onClose);
  closeRef.current = onClose;

  useEffect(() => {
    if (!open) return;
    const previousFocus = document.activeElement as HTMLElement | null;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const panel = panelRef.current;
    const focusable = () => Array.from(panel?.querySelectorAll<HTMLElement>('button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), a[href], [tabindex]:not([tabindex="-1"])') ?? []);
    focusable()[0]?.focus();
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") closeRef.current();
      if (event.key !== "Tab") return;
      const elements = focusable();
      if (!elements.length) return;
      const first = elements[0];
      const last = elements[elements.length - 1];
      if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last.focus(); }
      else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first.focus(); }
    };
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.body.style.overflow = previousOverflow;
      document.removeEventListener("keydown", onKeyDown);
      previousFocus?.focus();
    };
  }, [open]);

  if (!open || typeof document === "undefined") return null;
  const widths = { sm: "max-w-md", md: "max-w-xl", lg: "max-w-3xl" }[size];
  return createPortal(
    <div className="fixed inset-0 z-[100] flex items-end justify-center bg-navy/60 p-0 backdrop-blur-sm sm:items-center sm:p-4" onMouseDown={(event) => { if (event.target === event.currentTarget) onClose(); }}>
      <div ref={panelRef} role="dialog" aria-modal="true" aria-labelledby={titleId} aria-describedby={description ? descriptionId : undefined} className={cx("max-h-[92dvh] w-full overflow-y-auto rounded-t-3xl bg-white shadow-2xl sm:rounded-2xl", widths)}>
        <div className={cx("flex items-start justify-between gap-4 px-6 py-5", !hideHeaderDivider && "border-b border-line")}>
          <div><h2 id={titleId} className="text-lg font-black text-ink">{title}</h2>{description ? <p id={descriptionId} className="mt-1 text-sm leading-relaxed text-muted">{description}</p> : null}</div>
          {!hideCloseButton ? (
            <Button variant="ghost" size="icon" icon="xmark" onClick={onClose} aria-label="Tutup dialog" className="-mr-2 -mt-1 shrink-0" />
          ) : null}
        </div>
        <div className="px-6 py-5">{children}</div>
        {footer ? <div className="flex flex-wrap justify-end gap-2 border-t border-line bg-slate-50/70 px-6 py-4">{footer}</div> : null}
      </div>
    </div>,
    document.body,
  );
}

export function ConfirmDialog({ open, onClose, onConfirm, title, description, confirmLabel = "Hapus", loading }: { open: boolean; onClose: () => void; onConfirm: () => void; title: string; description: string; confirmLabel?: string; loading?: boolean }) {
  return (
    <Modal open={open} onClose={onClose} title={title} description={description} size="sm" footer={<><Button variant="outline" onClick={onClose} disabled={loading}>Batal</Button><Button variant="danger" icon="trash" onClick={onConfirm} loading={loading}>{confirmLabel}</Button></>}>
      <Alert tone="warning">Tindakan ini tidak dapat dibatalkan. Pastikan data yang dipilih sudah benar.</Alert>
    </Modal>
  );
}

export function ConnectionBadge({ status }: { status: "connecting" | "connected" | "reconnecting" | "offline" }) {
  const config = {
    connecting: { label: "Menghubungkan", style: "bg-amber-50 text-amber-700", dot: "bg-amber-500" },
    connected: { label: "Realtime", style: "bg-emerald-50 text-emerald-700", dot: "bg-emerald-500" },
    reconnecting: { label: "Menghubungkan ulang", style: "bg-amber-50 text-amber-700", dot: "bg-amber-500" },
    offline: { label: "Mode polling", style: "bg-slate-100 text-slate-600", dot: "bg-slate-400" },
  }[status];
  return <span className={cx("inline-flex items-center gap-2 rounded-full px-3 py-1.5 text-[11px] font-extrabold", config.style)}><span className={cx("h-1.5 w-1.5 rounded-full", config.dot, status === "connected" && "animate-pulse")} />{config.label}</span>;
}
