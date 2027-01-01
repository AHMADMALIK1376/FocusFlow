import React, { useState } from "react";
import { Award, Bell, CalendarClock, CircleCheck, Clock, FileText, GraduationCap, Moon, Sun, Upload } from "lucide-react";
import { cx } from "../../components/ui/cx";
import { detail, whenText } from "./inboxLogic";

// Icon and colour per kind (the colours are design tokens).
const KINDS = {
  class: [GraduationCap, "--info"],
  attendance: [CircleCheck, "--success"],
  lms: [FileText, "--info"],
  digest: [Sun, "--warn"],
  checkin: [Moon, "--info"],
  submit: [Upload, "--brand"],
  routine: [Clock, "--success"],
  quiz: [Award, "--warn"],
  exam: [CalendarClock, "--focus"],
};
const RING = "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus-ring";

// One notification: the row opens its page, the dot switches read and unread, and a question has its answers below.
export default function InboxRow({ n, now, onOpen, onRead, onAnswer }) {
  const [busy, setBusy] = useState(false);
  const [Icon, color] = KINDS[n.kind] || [Bell, "--brand"];
  const text = detail(n);
  const pick = async (a) => {
    setBusy(true);
    await onAnswer(n, a);
    setBusy(false);
  };
  return (
    <li data-testid="notification" data-read={n.read} className={cx("rounded-[18px] py-[3px]", !n.read && "bg-[rgb(var(--brand)/0.09)]")}>
      <div className="flex items-start">
        <button type="button" onClick={() => onOpen(n)} className={cx("flex-1 min-w-0 flex items-start gap-3 rounded-[18px] py-2.5 pl-2.5 text-left", RING)}>
          <span
            className={cx("shrink-0 w-[38px] h-[38px] rounded-[13px] grid place-items-center", n.read && "bg-surface-2 text-muted")}
            style={n.read ? undefined : { background: `rgb(var(${color}) / 0.2)`, color: `rgb(var(${color}-ink))` }}
          >
            <Icon size={19} aria-hidden="true" />
          </span>
          <span className="min-w-0 flex flex-col gap-0.5">
            <span className={cx("text-[15px] leading-[21px] text-ink break-words", n.read ? "font-medium" : "font-bold")}>
              {!n.read && <span className="sr-only">Unread. </span>}{n.title}
            </span>
            {text && <span className="text-[13px] leading-[19px] font-medium text-muted whitespace-pre-line break-words line-clamp-4">{text}</span>}
            <span className="text-xs text-muted">{whenText(n.createdAt, now)}</span>
          </span>
        </button>
        <button type="button" onClick={() => onRead(n)} title={n.read ? "Mark as unread" : "Mark as read"} aria-label={`${n.read ? "Mark as unread" : "Mark as read"}: ${n.title}`}
          className={cx("shrink-0 w-11 h-11 rounded-full grid place-items-center", RING)}>
          <span className={cx("w-[11px] h-[11px] rounded-full", n.read ? "border-[1.5px] border-[rgb(var(--border))]" : "bg-brand")} />
        </button>
      </div>
      {n.answers.length > 0 && (
        <div className="flex flex-wrap gap-1.5 sm:gap-2 px-2.5 sm:pl-[60px] pb-3" role="group" aria-label={n.title}>
          {n.answers.map((a, i) => (
            <button key={a.action} type="button" disabled={busy} onClick={() => pick(a)}
              className={cx("min-h-[44px] px-3 sm:px-4 rounded-full text-[13px] font-bold shadow-neu-sm disabled:opacity-60", RING, i === 0 ? "bg-grad-sage text-on-sage" : "bg-surface text-ink")}>
              {a.title}
            </button>
          ))}
        </div>
      )}
    </li>
  );
}
