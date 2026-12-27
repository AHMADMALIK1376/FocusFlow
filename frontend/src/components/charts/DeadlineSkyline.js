// 3D "skyline" of exams & deadlines — same isometric look as the attendance
// skyline. One tower per day; each item on that day is a block stacked in its
// type's colour (quiz, test, project, submission…). Covers a few past weeks
// and the coming months, so the busy weeks of the term stand out at a glance.
import React, { useMemo, useState } from "react";
import { BASE_H, box, colorOf, DAY, DAY_LABELS, deadlineSkyline, EMPTY, keyOf, RANGE, shade, TYPE_COLORS, TYPE_ORDER, UNIT_H, WEEK } from "../../features/exams/deadlineSkyline";

export { TYPE_COLORS };

const ROUND = { strokeWidth: 1.2, strokeLinejoin: "round" }; // rounded clay corners

export default function DeadlineSkyline({ items }) {
  const [hover, setHover] = useState(null);
  const [[weeksBack, weeksAhead]] = useState(() => (window.matchMedia && window.matchMedia("(max-width: 640px)").matches ? RANGE.narrow : RANGE.wide));

  const { cells, bounds, monthTicks, counts } = useMemo(() => deadlineSkyline(items, new Date(), [weeksBack, weeksAhead]), [items, weeksBack, weeksAhead]);

  const total = Object.values(counts).reduce((a, b) => a + b, 0);

  return (
    <div className="relative">
      <svg
        viewBox={`${bounds.minX} ${bounds.minY} ${bounds.w} ${bounds.h}`}
        className="w-full h-auto select-none"
        role="img"
        aria-label={`Exams and deadlines over the next ${weeksAhead} weeks: ${total} items`}
        onMouseLeave={() => setHover(null)}
      >
        {/* month labels along the back edge, weekday letters along the left edge */}
        {monthTicks.map((t) => (
          <text key={`m${t.w}`} x={t.w * WEEK.x + 2} y={t.w * WEEK.y - 8} fontSize="9" fill="rgb(var(--ink) / 0.55)" fontWeight="700">{t.label}</text>
        ))}
        {DAY_LABELS.map((l, d) => (d % 2 === 1 ? (
          // Centred on its row, pushed out past the slab's left edge (opposite the week axis).
          <text key={`d${d}`} x={(d + 0.5) * DAY.x - WEEK.x * 0.8} y={(d + 0.5) * DAY.y - WEEK.y * 0.8 + 3} fontSize="8.5" fill="rgb(var(--ink) / 0.5)" fontWeight="700" textAnchor="middle">{l}</text>
        ) : null))}

        {cells.map((c) => {
          const key = keyOf(c.date);
          const isHover = hover && hover.key === key;
          const lift = isHover && c.list.length ? 5 : 0;
          const fade = (it) => (it.isDone || c.isPast ? 0.45 : 1);
          if (!c.list.length) {
            const b = box(c.w, c.d, 0, BASE_H);
            const base = c.isToday ? [180, 170, 240] : EMPTY;
            return (
              <g key={key}>
                <polygon points={b.right} fill={shade(base, 0.93)} stroke={shade(base, 0.93)} {...ROUND} />
                <polygon points={b.left} fill={shade(base, 0.86)} stroke={shade(base, 0.86)} {...ROUND} />
                <polygon points={b.top} fill={shade(base, 1)} stroke={c.isToday ? "rgb(var(--brand))" : shade(base, 1)} strokeWidth={c.isToday ? 1.8 : 1.2} strokeLinejoin="round" />
              </g>
            );
          }
          return (
            <g
              key={key}
              style={{ transform: `translateY(-${lift}px)`, transition: "transform 140ms ease-out", cursor: "pointer" }}
              onMouseEnter={() => setHover({ key, cell: c })}
              onClick={() => setHover({ key, cell: c })}
            >
              {c.list.map((it, i) => {
                const b = box(c.w, c.d, i * UNIT_H, (i + 1) * UNIT_H);
                const rgb = colorOf(it.type);
                const a = fade(it);
                return (
                  <g key={it.id || i}>
                    <polygon points={b.right} fill={shade(rgb, 0.92, a)} stroke={shade(rgb, 0.92, a)} {...ROUND} />
                    <polygon points={b.left} fill={shade(rgb, 0.84, a)} stroke={shade(rgb, 0.84, a)} {...ROUND} />
                    <polygon points={b.top} fill={shade(rgb, 1, a)} stroke={c.isToday && i === c.list.length - 1 ? "rgb(var(--brand))" : shade(rgb, 1, a)} strokeWidth={c.isToday ? 1.8 : 1.2} strokeLinejoin="round" />
                  </g>
                );
              })}
            </g>
          );
        })}
      </svg>

      {/* hover / tap details */}
      <div className="min-h-[3.25rem] mt-1 text-sm">
        {hover ? (
          <div>
            <p className="font-black text-ink">
              {hover.cell.date.toLocaleDateString(undefined, { weekday: "long", day: "numeric", month: "short" })}
              {hover.cell.isToday && <span className="ml-2 text-xs font-bold text-brand">Today</span>}
            </p>
            <ul className="flex flex-wrap gap-x-4 gap-y-0.5 mt-0.5">
              {hover.cell.list.map((it) => (
                <li key={it.id} className={`text-xs ${it.isDone ? "line-through text-muted" : "text-ink"}`}>
                  <span className="inline-block w-2 h-2 rounded-sm mr-1.5 align-middle" style={{ background: shade(colorOf(it.type), 1) }} />
                  <b>{it.type}</b> · {it.title}{it.time ? ` · ${it.time}` : ""}{it.subjectName ? ` (${it.subjectName})` : ""}
                </li>
              ))}
            </ul>
          </div>
        ) : (
          <p className="text-xs text-muted">Hover or tap a tower to see what's due that day.</p>
        )}
      </div>

      {/* legend */}
      <div className="flex flex-wrap gap-x-4 gap-y-1.5 mt-2">
        {TYPE_ORDER.map((t) => (
          <span key={t} className={`inline-flex items-center gap-1.5 text-xs ${counts[t] ? "text-ink font-bold" : "text-muted"}`}>
            <span className="w-3 h-3 rounded-[3px]" style={{ background: shade(colorOf(t), 1) }} />
            {t}{counts[t] ? ` ${counts[t]}` : ""}
          </span>
        ))}
      </div>
    </div>
  );
}
