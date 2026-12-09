import React from 'react';
import { cx } from '../../ui/cx';

// The dashboard's folder cards (design: docs/superpowers/specs/2026-12-09-dashboard-folders.md).
// A folder is a back panel with a slanted tab, a white sheet of paper tucked inside (its top edge shows
// above the pocket and carries the card's label), and a front pocket holding the content. Hovering the
// folder slides the paper up a little.
//
// Tone colours are mixed from tokens with the card colour, so they are opaque (the paper must not show
// through the pocket) and follow the student's theme. `text` is for body text, `accent` for big numbers
// and labels (the -ink tokens read 4.5:1 on their own tint).
const mix = (token, pct) => `color-mix(in srgb, rgb(var(${token})) ${pct}%, rgb(var(--surface)))`;
export const FOLDER_TONES = {
  coral: { back: mix('--brand', 22), front: mix('--brand', 34), text: 'rgb(var(--ink))', accent: 'rgb(var(--brand-ink))' },
  info: { back: mix('--info', 16), front: mix('--info', 28), text: 'rgb(var(--ink))', accent: 'rgb(var(--info-ink))' },
  sage: { back: mix('--success', 14), front: mix('--success', 26), text: 'rgb(var(--ink))', accent: 'rgb(var(--success-ink))' },
  sun: { back: mix('--warn', 26), front: mix('--warn', 14), text: 'rgb(var(--ink))', accent: 'rgb(var(--warn-ink))' },
  neutral: { back: mix('--shade', 50), front: 'rgb(var(--surface))', text: 'rgb(var(--ink))', accent: 'rgb(var(--brand-ink))' },
  brand: { back: mix('--brand', 58), front: 'rgb(var(--brand))', text: 'rgb(var(--on-brand))', accent: 'rgb(var(--on-brand))' },
  danger: { back: mix('--focus', 58), front: 'rgb(var(--focus))', text: 'rgb(var(--on-focus))', accent: 'rgb(var(--on-focus))' },
};
export const toneOf = (tone) => FOLDER_TONES[tone] || FOLDER_TONES.coral;

// The tab: fixed size, so its slanted edge never stretches with the card.
const TAB_PATH = 'M0 16V12Q0 0 12 0H84Q90 0 93.5 4.5L99 12Q102 16 108 16Z';
function Tab({ fill, width = 112, height = 16 }) {
  return (
    <svg aria-hidden="true" width={width} height={height} viewBox="0 0 112 16" preserveAspectRatio="none"
      className="absolute top-0 left-0 block">
      <path d={TAB_PATH} style={{ fill, transition: 'fill var(--dur) ease' }} />
    </svg>
  );
}

// Card-sized folder. `icon` and `label` sit on the paper's visible strip, `badge` at its right end.
// The pocket grows with its content; a folder that is a grid or flex item stretches to the row (its pocket fills it).
// A folder with somewhere to go gets a transparent button laid over the whole card (named by `actionLabel`),
// rather than being a button itself: a button may only hold inline content, and a screen reader would
// otherwise read the whole card as its name. Other props (hover / focus handlers) go on the root.
// `colors` ({ back, front }) overrides the tone's panel and pocket, for a folder in a data colour (a subject's own).
// Sizes: `sm` for a row of small number folders, `md` for cards, `lg` for a page's header folder.
const SIZES = {
  sm: { tabW: 96, tab: 14, back: 'top-[13px] rounded-[0_18px_18px_18px]', paper: 'top-[21px] left-2.5 right-2.5 h-[50px] py-1.5', pocket: 'mt-[44px] rounded-2xl' },
  md: { tabW: 112, tab: 16, back: 'top-[15px] rounded-[0_20px_20px_20px]', paper: 'top-6 left-3 right-3 h-[60px] py-[7px]', pocket: 'mt-[52px] rounded-[18px]' },
  lg: { tabW: 190, tab: 20, back: 'top-[19px] rounded-[0_26px_26px_26px]', paper: 'top-[30px] left-4 right-4 h-[70px] py-[9px] !px-3.5', pocket: 'mt-[62px] rounded-[22px]' },
};
export function Folder({ tone = 'coral', colors, size = 'md', icon, label, badge, children, className, pocketClassName, onClick, actionLabel, testId, ...rest }) {
  const z = SIZES[size] || SIZES.md;
  const t = colors ? { ...toneOf(tone), ...colors } : toneOf(tone);
  return (
    <div
      {...rest}
      data-testid={testId}
      data-tone={tone}
      className={cx('group relative flex flex-col w-full text-left', className)}
    >
      <Tab fill={t.back} width={z.tabW} height={z.tab} />
      <div aria-hidden="true" className={cx('absolute inset-x-0 bottom-0', z.back)}
        style={{ background: t.back, transition: 'background var(--dur) ease' }} />
      <div className={cx('absolute rounded-[10px] bg-highlight px-2.5 flex items-start gap-1.5', z.paper, 'transition-transform duration-300 ease-spring group-hover:-translate-y-1.5 motion-reduce:transition-none motion-reduce:group-hover:translate-y-0')}>
        {icon && <span className="shrink-0 mt-px" style={{ color: tone === 'brand' || tone === 'danger' ? t.back : t.accent }}>{icon}</span>}
        <span className="flex-1 min-w-0 truncate text-[10px] font-black uppercase tracking-[0.07em] text-ink">{label}</span>
        {badge}
      </div>
      <div
        className={cx('relative flex-1 px-4 py-3.5', z.pocket, pocketClassName)}
        style={{
          background: t.front,
          color: t.text,
          boxShadow: '0 -3px 6px -4px rgb(var(--ink) / 0.16), 0 12px 20px -12px rgb(var(--shadow-color) / 0.6)',
          transition: 'background var(--dur) ease',
        }}
      >
        {children}
      </div>
      {onClick && (
        <button type="button" onClick={onClick} aria-label={actionLabel || label}
          className="absolute inset-0 z-10 rounded-[20px] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus-ring" />
      )}
    </div>
  );
}

// Small fixed-size folder for a list row: the outline is one SVG, the content sits on the pocket.
export function MiniFolder({ tone = 'coral', children, testId }) {
  const t = toneOf(tone);
  return (
    <div data-testid={testId} data-tone={tone} className="group relative w-[100px] h-[90px] shrink-0">
      <svg aria-hidden="true" width="100" height="90" viewBox="0 0 100 90" className="block overflow-visible">
        <path d="M0 10Q0 2 8 2H31Q35 2 37.5 5.5L40 9Q41.5 11 45 11H92Q100 11 100 19V82Q100 90 92 90H8Q0 90 0 82Z" style={{ fill: t.back }} />
        <rect x="8" y="17" width="84" height="44" rx="5"
          className="transition-transform duration-300 ease-spring group-hover:-translate-y-1.5 motion-reduce:transition-none motion-reduce:group-hover:translate-y-0"
          style={{ fill: 'rgb(var(--highlight))' }} />
        <rect x="0" y="28" width="100" height="62" rx="10" style={{ fill: 'rgb(var(--ink) / 0.07)' }} />
        <rect x="0" y="30" width="100" height="60" rx="10" style={{ fill: t.front }} />
      </svg>
      <div className="absolute left-[11px] right-2 top-[39px]" style={{ color: t.accent }}>{children}</div>
    </div>
  );
}

// One dot per credit hour.
export function CreditDots({ count, color }) {
  if (!count) return null;
  return (
    <span className="flex gap-[2px]" aria-label={`${count} credit hour${count === 1 ? '' : 's'}`} title={`${count} credit hour${count === 1 ? '' : 's'}`}>
      {Array.from({ length: count }, (_, i) => (
        <span key={i} className="w-1 h-1 rounded-full" style={{ background: color }} />
      ))}
    </span>
  );
}

export default Folder;
