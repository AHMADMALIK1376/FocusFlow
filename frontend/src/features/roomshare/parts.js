import React from 'react';
import qrcode from 'qrcode-generator';
import { CalendarDays, ChevronLeft, FileText, Image as ImageIcon, Layers } from 'lucide-react';
import { IconButton, cx } from '../../components/ui';
import { PageHeader } from '../../components/dashboard/DashKit';
import PageMascot from '../../components/common/PageMascot';

export function Head({ onBack, ...rest }) {
  return (
    <div className="flex items-start gap-3 sm:gap-4">
      <IconButton label="Back" onClick={onBack} className="shrink-0 text-brand-ink"><ChevronLeft size={20} /></IconButton>
      <div className="flex-1 min-w-0"><PageHeader {...rest} /></div>
    </div>
  );
}

// A page that only says one thing: waiting, closed, not let in.
export function Message({ title, children, actions, rings }) {
  return (
    <div className="min-h-[60vh] flex flex-col items-center justify-center text-center gap-2 px-4">
      <div className="relative grid place-items-center w-36 h-36">
        {rings && [0, 1].map((i) => (
          <span key={i} aria-hidden="true" className={cx('absolute rounded-full border-2 border-brand/30 animate-pulse motion-reduce:animate-none', i ? '-inset-4' : 'inset-0')} />
        ))}
        <PageMascot />
      </div>
      <h1 className="mt-5 text-2xl sm:text-3xl font-black text-ink break-words max-w-full">{title}</h1>
      <div role="status" className="max-w-md text-muted space-y-2">{children}</div>
      <div className="flex flex-col sm:flex-row gap-3 mt-4 w-full sm:w-auto">{actions}</div>
    </div>
  );
}

// Lined paper with a margin and holes. The lines are 32 px apart, like the text on it.
export function Paper({ children, className, ...rest }) {
  return (
    <div {...rest} className={cx('relative rounded-token-lg shadow-neu bg-surface overflow-hidden min-h-[20rem] lg:min-h-[27rem] pl-14 pr-4 pt-3 pb-5', className)}
      style={{ backgroundImage: 'repeating-linear-gradient(to bottom, transparent 0 31px, rgb(var(--info) / 0.22) 31px 32px)', backgroundPosition: '0 12px' }}>
      <span aria-hidden="true" className="absolute inset-y-0 left-10 w-0.5 bg-brand/35" />
      <span aria-hidden="true" className="absolute inset-y-0 left-3.5 w-3" style={{ backgroundImage: 'radial-gradient(circle at 6px 28px, rgb(var(--shade)) 5.5px, transparent 6px)', backgroundSize: '12px 64px' }} />
      {children}
    </div>
  );
}

const KINDS = {
  file: [FileText, 'bg-focus/15 text-focus-ink'], picture: [ImageIcon, 'bg-success/15 text-success-ink'],
  cards: [Layers, 'bg-info/15 text-info-ink'], timetable: [CalendarDays, 'bg-warn/20 text-warn-ink'],
};
export function ItemRow({ item, text, children, className }) {
  const [Icon, tone] = KINDS[item.picture ? 'picture' : item.kind];
  return (
    <div className={cx('flex items-center gap-3 p-3 min-w-0', className)}>
      <span className={cx('w-10 h-10 shrink-0 rounded-2xl grid place-items-center', tone)}><Icon size={18} aria-hidden="true" /></span>
      <div className="flex-1 min-w-0">
        <p className="text-sm font-black text-ink break-words">{item.name}</p>
        <p className="text-xs text-muted">{text}</p>
      </div>
      {children}
    </div>
  );
}

// Dark squares on white whatever the theme: a camera has to read it.
export function QrCode({ text, label }) {
  const qr = qrcode(0, 'M');
  qr.addData(text);
  qr.make();
  const n = qr.getModuleCount();
  let d = '';
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) if (qr.isDark(y, x)) d += `M${x} ${y}h1v1h-1z`;
  return (
    <svg role="img" aria-label={label} viewBox={`0 0 ${n} ${n}`} shapeRendering="crispEdges" className="block w-full h-auto">
      <path d={d} style={{ fill: 'rgb(var(--ink-strong))' }} />
    </svg>
  );
}

export const outline = 'inline-flex items-center justify-center gap-2 min-h-[40px] px-4 rounded-full border-[1.5px] border-brand/50 text-brand-ink text-sm font-bold whitespace-nowrap transition hover:bg-brand/10 disabled:opacity-60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus-ring';
export const Outline = ({ className, ...rest }) => <button type="button" {...rest} className={cx(outline, className)} />;
