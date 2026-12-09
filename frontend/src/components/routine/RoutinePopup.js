import React, { useEffect, useRef } from "react";
import { createPortal } from "react-dom";
import { X } from "lucide-react";
import { cx } from "../ui/cx";

// The routine pop-ups' shell (design: docs/superpowers/specs/2026-12-10-routine-folders.md): a card with a
// folder tab, a tinted header (icon, eyebrow, title, one line), the body and a footer. The pop-up never
// scrolls inside: its content is sized to fit, and on a very short screen the backdrop scrolls instead.
// Escape and a tap on the backdrop close it; focus moves into it and comes back where it was.
const TONES = {
  coral: { head: "color-mix(in srgb, rgb(var(--brand)) 26%, rgb(var(--surface)))", tile: "bg-brand text-on-brand" },
  info: { head: "color-mix(in srgb, rgb(var(--info)) 24%, rgb(var(--surface)))", tile: "bg-info text-on-info" },
  danger: { head: "color-mix(in srgb, rgb(var(--focus)) 22%, rgb(var(--surface)))", tile: "bg-focus text-on-focus" },
};
const FOCUSABLE = 'button:not([disabled]):not([tabindex="-1"]), input:not([disabled]):not([hidden]):not([type="hidden"]), textarea:not([disabled]), summary, [tabindex="0"]';
const TAB = "M0 16V12Q0 0 12 0H84Q90 0 93.5 4.5L99 12Q102 16 108 16Z";

export default function RoutinePopup({ open, onClose, tone = "coral", icon: Icon, eyebrow, title, subtitle, footer, children, width = "max-w-[660px]", testId }) {
  const boxRef = useRef(null);
  const t = TONES[tone] || TONES.coral;

  useEffect(() => {
    if (!open) return undefined;
    const before = document.activeElement;
    const onKey = (e) => {
      if (e.key === "Escape") return onClose();
      if (e.key !== "Tab" || !boxRef.current) return;
      // Tab and Shift+Tab stay inside the pop-up.
      const items = Array.from(boxRef.current.querySelectorAll(FOCUSABLE));
      if (!items.length) return;
      const first = items[0];
      const last = items[items.length - 1];
      const inside = boxRef.current.contains(document.activeElement);
      if (e.shiftKey && (!inside || document.activeElement === first)) { e.preventDefault(); last.focus(); }
      else if (!e.shiftKey && (!inside || document.activeElement === last)) { e.preventDefault(); first.focus(); }
    };
    document.addEventListener("keydown", onKey);
    const first = boxRef.current?.querySelector("input:not([hidden]), button:not([data-close])");
    first?.focus();
    const overflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = overflow;
      // Back where it was; if that is gone (the activity was removed), to the page's Add button.
      if (before && before.isConnected && before.focus) before.focus();
      else document.querySelector("[data-routine-home]")?.focus();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  if (!open) return null;
  // Drawn on <body>, above the app bar (z 900) and the phone tab bar (z 1000).
  return createPortal(
    <div className="fixed inset-0 z-[1100] overflow-y-auto bg-[rgb(var(--shadow-color)/0.38)] backdrop-blur-[2px] animate-[fadeIn_0.2s_ease-out]"
      onMouseDown={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <div className="min-h-full flex items-center justify-center p-3 sm:p-6" onMouseDown={(e) => { if (e.target === e.currentTarget) onClose(); }}>
        <div ref={boxRef} role="dialog" aria-modal="true" aria-labelledby="routine-popup-title" data-testid={testId}
          className={cx("relative w-full mt-4 rounded-[28px] bg-surface shadow-glass animate-[fadeInUp_0.25s_ease-out]", width)}>
          <svg aria-hidden="true" width="150" height="18" viewBox="0 0 112 16" preserveAspectRatio="none" className="absolute -top-[17px] left-0 block">
            <path d={TAB} style={{ fill: t.head }} />
          </svg>
          <header className="flex items-center gap-3.5 rounded-[0_28px_0_0] px-4 sm:px-6 py-4" style={{ background: t.head }}>
            {Icon && <span className={cx("w-11 h-11 rounded-[15px] flex items-center justify-center shrink-0 shadow-neu-sm", t.tile)}><Icon size={20} strokeWidth={2.3} aria-hidden="true" /></span>}
            <div className="flex-1 min-w-0">
              {eyebrow && <p className="text-[10px] font-black uppercase tracking-[0.08em] text-muted-ink">{eyebrow}</p>}
              <h2 id="routine-popup-title" className="text-xl font-black text-ink leading-tight truncate">{title}</h2>
              {subtitle && <p className="text-xs font-bold text-muted-ink">{subtitle}</p>}
            </div>
            <button type="button" data-close onClick={onClose} aria-label="Close"
              className="w-9 h-9 shrink-0 rounded-full bg-surface text-muted hover:text-ink flex items-center justify-center focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus-ring">
              <X size={15} strokeWidth={2.6} />
            </button>
          </header>
          <div className="px-4 sm:px-6 pt-5">{children}</div>
          {footer && <footer className="flex flex-wrap items-center gap-2.5 px-4 sm:px-6 pt-4 pb-5">{footer}</footer>}
        </div>
      </div>
    </div>,
    document.body

  );
}

// Small pieces the three pop-ups share.
export const FieldLabel = ({ children, right, htmlFor, id }) => (
  <div className="flex items-center justify-between mb-2">
    {htmlFor ? (
      <label htmlFor={htmlFor} className="text-[10.5px] font-black uppercase tracking-[0.08em] text-muted">{children}</label>
    ) : (
      <p id={id} className="text-[10.5px] font-black uppercase tracking-[0.08em] text-muted">{children}</p>
    )}
    {right}
  </div>
);

export function Chip({ on, onClick, children, label, disabled }) {
  return (
    <button type="button" onClick={onClick} aria-pressed={on} aria-label={label} disabled={disabled}
      className={cx("rounded-full px-3 py-1.5 text-[11px] font-black transition-colors disabled:opacity-40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus-ring",
        on ? "bg-[rgb(var(--brand)/0.16)] text-brand-ink shadow-[inset_0_0_0_1.5px_rgb(var(--brand)/0.45)]" : "bg-surface-2 text-muted-ink hover:text-ink")}>
      {children}
    </button>
  );
}

// The seven round day buttons. `allowed` limits which can be picked (the others are dimmed).
export function DayCircles({ days, onToggle, allowed, tone = "brand", labelledBy }) {
  const on = { brand: "bg-brand text-on-brand", info: "bg-info text-on-info", focus: "bg-focus text-on-focus" }[tone];
  return (
    <div role="group" aria-labelledby={labelledBy} className="flex justify-between gap-0.5 sm:gap-1">
      {["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"].map((d) => {
        const picked = days.includes(d);
        const off = allowed && !allowed.includes(d);
        return (
          <button key={d} type="button" onClick={() => onToggle(d)} disabled={off} aria-pressed={picked} aria-label={d} title={d}
            className={cx("w-8 h-8 shrink-0 min-[360px]:w-9 min-[360px]:h-9 sm:w-[38px] sm:h-[38px] rounded-full text-[13px] font-black transition-colors disabled:opacity-35 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus-ring",
              picked ? `${on} shadow-neu-sm` : "bg-surface-2 text-muted-ink hover:text-ink")}>
            {d[0]}
          </button>
        );
      })}
    </div>
  );
}

// The twelve colour swatches (routine colours are data). `value` is the chosen hex.
// A radio group: one Tab stop, arrow keys move the choice.
export function Swatches({ colors, value, onPick, labelledBy }) {
  const at = colors.findIndex((c) => c.color.toLowerCase() === String(value || "").toLowerCase());
  const onKeyDown = (e) => {
    const step = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key];
    if (!step) return;
    e.preventDefault();
    const next = (Math.max(at, 0) + step + colors.length) % colors.length;
    onPick(colors[next].color);
    e.currentTarget.parentElement?.children[next]?.focus();
  };
  return (
    <div role="radiogroup" aria-labelledby={labelledBy} className="grid grid-cols-6 gap-2.5 sm:gap-3 justify-items-center">
      {colors.map((c, i) => {
        const picked = i === at;
        return (
          <button key={c.color} type="button" role="radio" aria-checked={picked} aria-label={c.name} title={c.name} onClick={() => onPick(c.color)}
            onKeyDown={onKeyDown} tabIndex={picked || (at < 0 && i === 0) ? 0 : -1}
            className={cx("w-9 h-9 sm:w-[38px] sm:h-[38px] rounded-full flex items-center justify-center transition-transform hover:scale-105 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus-ring",
              picked && "ring-2 ring-focus-ring ring-offset-2 ring-offset-surface")}
            style={{ background: c.color }}>
            {picked && <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="rgb(var(--surface))" strokeWidth="3.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="m5 12 4.5 4.5L19 7" /></svg>}
          </button>
        );
      })}
    </div>
  );
}

export function PopupButton({ kind = "ghost", className, ...props }) {
  const k = {
    ghost: "bg-surface-2 text-muted-ink hover:text-ink",
    primary: "bg-brand text-on-brand shadow-clay-brand",
    info: "bg-info text-on-info shadow-neu-sm",
    danger: "bg-focus text-on-focus shadow-neu-sm",
  }[kind];
  return <button type="button" {...props} className={cx("inline-flex items-center gap-1.5 rounded-full px-5 py-3 text-[13px] font-black transition-transform hover:-translate-y-0.5 disabled:opacity-50 disabled:hover:translate-y-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus-ring", k, className)} />;
}
