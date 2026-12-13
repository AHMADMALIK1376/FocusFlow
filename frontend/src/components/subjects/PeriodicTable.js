import React, { useEffect, useMemo, useRef, useState } from "react";
import { Pencil, Trash2, ArrowUpRight, BookOpen, FlaskConical, Clock, MapPin, User, Award } from "lucide-react";
import Folder from "../dashboard/folder/Folder";
import { Ring } from "./SubjectPop";
import { fmtRange } from "../../features/schedule/todayClasses";
import { isLabSubject } from "../../features/subjects/subjectStats";
import { subjectPalette } from "./subjectPalette";

// The table view of the Subjects page (the timetable is the other view). The semester as a periodic table: every
// subject an element — its course code is the symbol, a dot per class a week in the corner, its credits and an
// attendance bar along the bottom (labs have a dashed edge) — and one element opened large in the gap as a folder
// (only its back in the subject's colour): whichever is pointed at, or each in turn. The key lights up the
// subjects that meet on a day, or the labs.

const DAYS = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"];
const DAY_SHORT = { Monday: "Mon", Tuesday: "Tue", Wednesday: "Wed", Thursday: "Thu", Friday: "Fri", Saturday: "Sat", Sunday: "Sun" };
const CYCLE_MS = 3200;

export const isLab = isLabSubject;
const symbolOf = (s) => (s.code || (s.name || "?").split(/\s+/).map((w) => w[0]).join("").slice(0, 4)).toUpperCase();
const daysOf = (s) => new Set((s.schedule || []).map((x) => x.day));

const KEYS = [
  { id: "theory", label: "Theory", test: (s) => !isLab(s) },
  { id: "lab", label: "Labs", test: (s) => isLab(s) },
];

export default function PeriodicTable({ subjects, attendance = {}, onOpen, onEdit, onDelete }) {
  const root = useRef(null);
  const [active, setActive] = useState(0);
  const [pointing, setPointing] = useState(false);
  const [inView, setInView] = useState(true);
  const [lit, setLit] = useState(null);
  const [pinned, setPinned] = useState(null);
  const key = lit ?? pinned;

  // the days that actually have a class become part of the key
  const dayKeys = useMemo(() => {
    const present = new Set(subjects.flatMap((s) => [...daysOf(s)]));
    return DAYS.filter((d) => present.has(d)).map((d) => ({ id: d, label: DAY_SHORT[d], test: (s) => daysOf(s).has(d) }));
  }, [subjects]);
  const allKeys = useMemo(() => [...KEYS.filter((k) => subjects.some(k.test)), ...dayKeys], [subjects, dayKeys]);
  const keyTest = allKeys.find((k) => k.id === key)?.test;
  const shows = (s) => !keyTest || keyTest(s);

  // keep the selection valid when subjects change
  useEffect(() => { if (active >= subjects.length) setActive(0); }, [subjects.length, active]);

  useEffect(() => {
    const el = root.current;
    if (!el || typeof IntersectionObserver === "undefined") return undefined;
    const watch = new IntersectionObserver(([e]) => setInView(e.isIntersecting), { threshold: 0.15 });
    watch.observe(el);
    return () => watch.disconnect();
  }, []);

  // while nothing is pointed at, the large element goes through the subjects in turn
  useEffect(() => {
    const calm = typeof window !== "undefined" && window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
    if (!inView || pointing || calm || subjects.length < 2) return undefined;
    const t = setInterval(() => {
      setActive((i) => {
        for (let k = 1; k <= subjects.length; k++) {
          const next = (i + k) % subjects.length;
          if (shows(subjects[next])) return next;
        }
        return i;
      });
    }, CYCLE_MS);
    return () => clearInterval(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [inView, pointing, subjects, key]);

  if (!subjects.length) return null;
  const s = subjects[Math.min(active, subjects.length - 1)];
  const pal = subjectPalette(s.color);
  const slots = (s.schedule || []).map((x) => ({
    when: `${DAY_SHORT[x.day] || x.day}${x.start ? " " + fmtRange(x.start, x.end) : ""}`,
    room: x.room || "",
  }));
  const featuredAt = Math.min(2, subjects.length);

  const att = attendance[s.id] || { attended: 0, total: 0, pct: null };
  const Type = isLab(s) ? FlaskConical : BookOpen;
  const featured = (
    <Folder
      key="featured"
      tone="neutral"
      colors={{ back: pal.badgeBg, front: "rgb(var(--surface))" }}
      icon={<Type size={13} aria-hidden="true" />}
      label={`OPEN · ${symbolOf(s)}`}
      testId="featured"
      className="order-first md:order-none col-span-3 sm:col-span-4 md:col-span-3 xl:col-span-4 md:row-span-2 min-w-0"
    >
      <div aria-live="polite">
      <div key={s.id} className="grid gap-4 grid-cols-[6.5rem_minmax(0,1fr)] sm:grid-cols-[7.5rem_minmax(0,1fr)_auto] xl:grid-cols-[6rem_minmax(0,1fr)_auto] xl:gap-3.5 animate-in fade-in duration-300">
        <div
          className={`relative aspect-square rounded-2xl flex items-center justify-center ${isLab(s) ? "border-2 border-dashed" : ""}`}
          style={{ background: pal.cardBg, color: pal.deep, borderColor: isLab(s) ? pal.mid : undefined }}
        >
          <span className="absolute top-2 left-3 text-[11px] font-bold opacity-70">{active + 1}</span>
          <svg className="absolute inset-0 w-full h-full opacity-30" viewBox="-50 -50 100 100" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.2">
            <ellipse rx="42" ry="15" transform="rotate(-24)" />
            <ellipse rx="42" ry="15" transform="rotate(36)" />
            <g className="ff-electron"><circle cx="42" cy="0" r="3.4" fill="currentColor" stroke="none" transform="rotate(-24)" /></g>
          </svg>
          <span className="relative font-black tracking-tight text-lg sm:text-xl">{symbolOf(s)}</span>
        </div>
        <div className="min-w-0">
          <p className="flex flex-wrap gap-1.5">
            <span className="rounded-full px-2 py-0.5 text-[10px] font-black tracking-wide" style={{ background: pal.cardBg, color: pal.deep }}>{isLab(s) ? "LAB" : "THEORY"}</span>
            <span className="rounded-full px-2 py-0.5 text-[10px] font-black tracking-wide bg-[rgb(var(--ink)/0.06)] text-muted">{Number(s.creditHours) || 0} CR{s.term ? ` · ${s.term}` : ""}</span>
          </p>
          <h3 className="font-black text-lg xl:text-base leading-tight mt-1.5 text-ink">{s.name}</h3>
          <ul className="mt-2 space-y-1 text-xs font-bold text-ink">
            <li className="flex items-center gap-2"><User size={13} className="shrink-0" style={{ color: pal.deep }} aria-hidden="true" />{s.instructor || "TBA"}</li>
            <li className="flex items-center gap-2"><Award size={13} className="shrink-0" style={{ color: pal.deep }} aria-hidden="true" />{s.creditHours || 0} credit hour{Number(s.creditHours) === 1 ? "" : "s"}{s.targetGrade ? ` · Target ${s.targetGrade}` : ""}</li>
          </ul>
          <p className="mt-3 mb-1 text-[10px] font-black uppercase tracking-[0.08em] text-muted">Every week</p>
          <div className="flex flex-wrap gap-1.5">
            {slots.map((l, i) => (
              <span key={i} className="inline-flex items-center gap-1.5 rounded-xl px-2.5 py-1 text-xs font-bold text-ink" style={{ background: pal.cardBg }}>
                <Clock size={12} style={{ color: pal.deep }} aria-hidden="true" /><span>{l.when}</span>
                {l.room && <><MapPin size={12} style={{ color: pal.deep }} aria-hidden="true" /><span className="font-black">{l.room}</span></>}
              </span>
            ))}
            {!slots.length && <span className="text-xs text-muted">No class times set</span>}
          </div>
        </div>
        <div className="col-span-2 sm:col-span-1 flex sm:flex-col items-center justify-between sm:justify-start gap-2">
          <div className="flex sm:flex-col items-center gap-2">
            <Ring pct={att.pct} />
            <p className="text-[11px] font-bold text-muted text-center">{att.total ? `${att.attended} of ${att.total}` : "No classes"}<br className="hidden sm:block" /> attended</p>
          </div>
          <div className="flex items-center gap-1 sm:mt-auto">
            <button type="button" onClick={() => onOpen(s)} className="inline-flex items-center gap-1 px-3.5 py-2 rounded-full text-xs font-bold bg-brand text-on-brand shadow-neu-sm hover:-translate-y-0.5 transition-transform focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus-ring">
              Open <ArrowUpRight size={13} />
            </button>
            <button type="button" onClick={() => onEdit(s)} className="p-2 rounded-full text-ink bg-[rgb(var(--ink)/0.06)] hover:bg-[rgb(var(--ink)/0.12)] transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus-ring" title="Edit subject" aria-label="Edit subject"><Pencil size={15} /></button>
            <button type="button" onClick={() => onDelete(s)} className="p-2 rounded-full text-ink bg-[rgb(var(--ink)/0.06)] hover:bg-focus/10 transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus-ring" title="Delete subject" aria-label="Delete subject"><Trash2 size={15} /></button>
          </div>
        </div>
      </div>
      </div>
    </Folder>
  );

  const tiles = subjects.map((sub, i) => {
    const p = subjectPalette(sub.color);
    const dots = Math.min(5, (sub.schedule || []).filter((x) => x.day).length); // classes a week
    const on = i === active;
    const a = attendance[sub.id];
    const pct = a && a.pct != null ? Math.round(a.pct) : null;
    const TileType = isLab(sub) ? FlaskConical : BookOpen;
    return (
      <button
        key={sub.id}
        type="button"
        aria-label={`${sub.code ? sub.code + " " : ""}${sub.name}`}
        aria-pressed={on}
        onMouseEnter={() => { setPointing(true); setActive(i); }}
        onMouseLeave={() => setPointing(false)}
        onFocus={() => { setPointing(true); setActive(i); }}
        onBlur={() => setPointing(false)}
        onClick={() => (on && pointing ? onOpen(sub) : setActive(i))}
        data-dim={shows(sub) ? undefined : ""}
        className={`relative aspect-square min-w-0 rounded-2xl p-2 sm:p-2.5 text-left flex flex-col justify-between shadow-neu-sm transition-all duration-200 ${
          isLab(sub) ? "border-2 border-dashed" : "border-2 border-transparent"
        } ${on ? "-translate-y-1" : ""} ${shows(sub) ? "" : "opacity-30 scale-95"}`}
        style={{ background: p.cardBg, borderColor: isLab(sub) || on ? p.mid : undefined, boxShadow: on ? `0 0 0 2px ${p.mid}` : undefined }}
      >
        <span className="flex items-start justify-between">
          <span className="text-[10px] font-bold opacity-60" style={{ color: p.deep }}>{i + 1}</span>
          <span className="flex items-center gap-1 pt-0.5" aria-hidden="true">
            <TileType size={11} style={{ color: p.deep }} />
            {Array.from({ length: dots }).map((_, d) => <i key={d} className="w-1.5 h-1.5 rounded-full" style={{ background: p.mid }} />)}
          </span>
        </span>
        <span className="text-center">
          <span className="block font-black tracking-tight text-base sm:text-lg leading-none" style={{ color: p.deep }}>{symbolOf(sub)}</span>
          <span className="block mt-1 text-[9px] sm:text-[10px] leading-tight opacity-80 line-clamp-2" style={{ color: p.ink }}>{sub.name}</span>
        </span>
        <span className="block" aria-hidden="true">
          <span className="flex justify-between text-[9px] sm:text-[10px] font-black" style={{ color: p.deep }}>
            <span>{Number(sub.creditHours) || 0} cr</span>
            <span className={pct == null ? "text-muted" : pct < 75 ? "text-focus-ink" : ""}>{pct == null ? "—" : `${pct}%`}</span>
          </span>
          <span className="block h-1 mt-1 rounded-full bg-surface/80 overflow-hidden">
            <span className="block h-full rounded-full" style={{ width: `${pct || 0}%`, background: p.mid }} />
          </span>
        </span>
      </button>
    );
  });

  const items = [...tiles.slice(0, featuredAt), featured, ...tiles.slice(featuredAt)];

  return (
    <div ref={root} onMouseLeave={() => setPointing(false)}>
      <style>{`@keyframes ff-orbit{to{transform:rotate(360deg)}}.ff-electron{transform-origin:0 0;animation:ff-orbit 6s linear infinite}@media (prefers-reduced-motion:reduce){.ff-electron{animation:none}}`}</style>

      {/* the key: lights up what it names */}
      <ul className="flex flex-wrap gap-2 mb-3" aria-label="Filter subjects">
        {allKeys.map((k) => (
          <li key={k.id}>
            <button
              type="button"
              aria-pressed={pinned === k.id}
              onMouseEnter={() => setLit(k.id)}
              onMouseLeave={() => setLit(null)}
              onFocus={() => setLit(k.id)}
              onBlur={() => setLit(null)}
              onClick={() => setPinned((p) => (p === k.id ? null : k.id))}
              className={`px-3 py-1 rounded-full text-xs font-bold border transition-colors ${
                (key === k.id) ? "bg-sage/60 border-sage-deep text-on-sage" : "bg-surface border-[rgb(var(--ink)/0.12)] text-muted hover:text-ink"
              } ${k.id === "lab" ? "border-dashed" : ""}`}
            >
              {k.label}
            </button>
          </li>
        ))}
      </ul>

      {/* Eight columns on wide screens so the whole table, opened subject included, fits on one screen. */}
      <div data-testid="periodic-grid" className="grid grid-cols-3 sm:grid-cols-4 md:grid-cols-6 xl:grid-cols-8 gap-2.5 sm:gap-3">{items}</div>
      <p className="mt-3 text-xs text-muted">Point at a subject to open it above. Dots are classes a week, the bar is attendance; dashed edges are labs.</p>
    </div>
  );
}
