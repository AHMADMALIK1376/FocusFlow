import React from "react";
import { BookOpen, FlaskConical, Clock, MapPin, User, Award } from "lucide-react";
import { fmtRange } from "../../features/schedule/todayClasses";
import { isLabSubject } from "../../features/subjects/subjectStats";
import { classesToRecover } from "../../features/attendance/skylineRules";
import { subjectPalette } from "./subjectPalette";
import { DAY_SHORT, subjectSymbol } from "./subjectInfo";

// The card that pops up beside a class on the Subjects timetable: what it is, when and where every
// class meets, who teaches it, and its attendance. Information only; the class itself opens the subject.

export const POP_W = 300;
const POP_H = 330; // a typical height, to decide left or right and to keep it on screen

// Beside the class (right, or left), kept inside the screen. When neither side has room (a phone, where the
// class is full width) it goes under the class, or over it near the bottom of the screen, never on top of it.
export function popBeside(rect, viewW, viewH) {
  const w = Math.min(POP_W, viewW - 16);
  if (rect.right + 12 + w <= viewW - 8 || rect.left - 12 - w >= 8) {
    const left = rect.right + 12 + w <= viewW - 8 ? rect.right + 12 : rect.left - 12 - w;
    const top = Math.min(Math.max(8, rect.top), Math.max(8, viewH - POP_H - 8));
    return { left, top, width: w };
  }
  const left = Math.min(Math.max(8, rect.left), viewW - w - 8);
  return rect.bottom + 8 + POP_H <= viewH || rect.top < viewH / 2
    ? { left, top: rect.bottom + 8, width: w }
    : { left, bottom: viewH - rect.top + 8, width: w };
}

export function Ring({ pct }) {
  const r = 22;
  const c = 2 * Math.PI * r;
  const tone = pct == null ? "text-muted" : pct < 75 ? "text-focus-ink" : pct >= 90 ? "text-success-ink" : "text-warn-ink";
  return (
    <svg width="56" height="56" viewBox="0 0 56 56" className={`shrink-0 ${tone}`} aria-hidden="true">
      <circle cx="28" cy="28" r={r} fill="none" stroke="rgb(var(--ink) / 0.08)" strokeWidth="6" />
      {pct != null && (
        <circle cx="28" cy="28" r={r} fill="none" stroke="currentColor" strokeWidth="6" strokeLinecap="round"
          strokeDasharray={`${(c * pct) / 100} ${c}`} transform="rotate(-90 28 28)" />
      )}
      <text x="28" y="32" textAnchor="middle" style={{ fill: "rgb(var(--ink))", fontSize: 12, fontWeight: 900 }}>{pct == null ? "—" : `${Math.round(pct)}%`}</text>
    </svg>
  );
}

export default function SubjectPop({ subject, attendance, at }) {
  const pal = subjectPalette(subject.color);
  const lab = isLabSubject(subject);
  const a = attendance || { attended: 0, total: 0, pct: null };
  const need = a.total ? classesToRecover({ present: a.attended, absent: a.total - a.attended }) : null;
  const slots = (subject.schedule || []).filter((x) => x.day && x.start);
  const rooms = [...new Set(slots.map((x) => x.room).filter(Boolean))];
  const Type = lab ? FlaskConical : BookOpen;
  return (
    <div id="subject-pop" role="tooltip" className="subject-pop fixed z-[9999] pointer-events-none rounded-2xl bg-surface shadow-lg border border-ink/10 px-4 py-3.5 max-h-[calc(100vh-16px)] overflow-hidden" style={at}>
      <div className="flex items-start gap-3">
        <div className="min-w-0 flex-1">
          <p className="flex flex-wrap gap-1.5">
            <span className="inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-black tracking-wide" style={{ background: pal.cardBg, color: pal.deep }}>
              <Type size={11} aria-hidden="true" /> {lab ? "LAB" : "THEORY"}
            </span>
            <span className="rounded-full px-2 py-0.5 text-[10px] font-black tracking-wide bg-[rgb(var(--ink)/0.06)] text-muted">{subjectSymbol(subject)}</span>
          </p>
          <p className="mt-1.5 text-base font-black text-ink leading-tight">{subject.name}</p>
        </div>
        <Ring pct={a.pct} />
      </div>
      <ul className="mt-3 space-y-1.5 text-xs font-bold text-ink">
        {slots.map((x, i) => (
          <li key={i} className="flex items-center gap-2"><Clock size={13} className="shrink-0" style={{ color: pal.deep }} aria-hidden="true" />{DAY_SHORT[x.day] || x.day} {fmtRange(x.start, x.end)}</li>
        ))}
        {rooms.length > 0 && <li className="flex items-center gap-2"><MapPin size={13} className="shrink-0" style={{ color: pal.deep }} aria-hidden="true" />{rooms.join(", ")}</li>}
        <li className="flex items-center gap-2"><User size={13} className="shrink-0" style={{ color: pal.deep }} aria-hidden="true" />{subject.instructor || "Teacher not set"}</li>
        <li className="flex items-center gap-2"><Award size={13} className="shrink-0" style={{ color: pal.deep }} aria-hidden="true" />{Number(subject.creditHours) || 0} credit hour{Number(subject.creditHours) === 1 ? "" : "s"}</li>
      </ul>
      <p className="mt-2.5 text-[11px] font-bold text-muted">{a.total ? `${a.attended} of ${a.total} classes attended` : "No attendance marked yet"}</p>
      {need ? (
        <p className="mt-2 rounded-lg bg-[rgb(var(--focus)/0.1)] text-focus-ink px-2.5 py-1.5 text-[11px] font-bold">
          Below 75%: attend the next {need} in a row to get back.
        </p>
      ) : null}
      <p className="mt-2 text-[10px] font-bold text-muted">Click the class to open the subject.</p>
    </div>
  );
}
