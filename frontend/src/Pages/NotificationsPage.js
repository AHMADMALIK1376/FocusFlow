// Every reminder FocusFlow sent, in folders by day, with an All / Unread / Read switch.
import React, { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { Bell, CalendarDays, CheckCheck, CloudOff, Settings } from "lucide-react";
import { Button, EmptyState, useToast } from "../components/ui";
import { useApp } from "../components/context/AppContext";
import { PageShell, PageHeader, Panel } from "../components/dashboard/DashKit";
import Folder from "../components/dashboard/folder/Folder";
import { PageLoading } from "../components/common/LoadingSpinner";
import { useInbox } from "../features/notifications/InboxProvider";
import InboxRow from "../features/notifications/InboxRow";
import { TABS, byDay, emptyText, inTab, NOT_READY, tabCounts } from "../features/notifications/inboxLogic";

const PLAIN_FRONT = { front: "rgb(var(--surface))" };

function Tabs({ value, onChange, counts }) {
  return (
    <div role="group" aria-label="Show" className="flex w-full sm:max-w-[430px] p-1 mb-5 rounded-full bg-surface shadow-neu-inset">
      {TABS.map((name) => {
        const on = name === value;
        return (
          <button key={name} type="button" aria-pressed={on} onClick={() => onChange(name)}
            className={`flex-1 min-h-[44px] inline-flex items-center justify-center gap-1.5 rounded-full text-sm font-bold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus-ring ${on ? "bg-brand text-on-brand shadow-neu-sm" : "text-muted hover:text-ink"}`}>
            {name}
            <span className={`min-w-[20px] px-1.5 rounded-full text-[11.5px] leading-5 text-center tabular-nums ${on ? "bg-surface text-brand-ink" : "bg-[rgb(var(--ink)/0.07)]"}`}>{counts[name]}</span>
          </button>
        );
      })}
    </div>
  );
}

function DayFolder({ day, ...row }) {
  return (
    <Folder
      tone={day.name === "Today" ? "coral" : "neutral"}
      colors={PLAIN_FRONT}
      icon={<CalendarDays size={13} aria-hidden="true" />}
      label={day.name}
      badge={day.unread > 0 && <span className="shrink-0 px-2 rounded-full bg-[rgb(var(--brand)/0.14)] text-brand-ink text-[11px] leading-[18px] font-bold">{day.unread} unread</span>}
      pocketClassName="!px-2 !py-1.5"
      testId={`day-${day.name}`}
    >
      <ul className="grid gap-1" aria-label={day.name}>
        {day.items.map((n) => <InboxRow key={n.id} n={n} {...row} />)}
      </ul>
    </Folder>
  );
}

export default function NotificationsPage() {
  const { items, ready, error, unread, refresh, setRead, readAll, answer } = useInbox();
  const { refreshSubjectData, refreshTasks } = useApp();
  const { toast } = useToast();
  const navigate = useNavigate();
  const [tab, setTab] = useState("All");
  useEffect(() => { refresh(); }, [refresh]);

  const sorry = (e) => toast(e.message || "That did not save. Please try again.", { tone: "focus" });
  const open = (n) => {
    if (!n.read) setRead(n.id, true).catch(sorry);
    if (n.url) navigate(n.url);
  };
  const flip = (n) => setRead(n.id, !n.read).catch(sorry);
  const reply = (n, a) => answer(n.id, a).then(() => {
    toast(`Saved: ${a.title}`, { tone: "success" });
    (n.kind === "attendance" ? refreshSubjectData : refreshTasks)(); // the dashboard's numbers
  }).catch(sorry);

  const now = new Date();
  const list = items || [];
  const days = byDay(inTab(list, tab), now);
  // On a laptop: today on the left, everything older on the right.
  const columns = [days.filter((d) => d.name === "Today"), days.filter((d) => d.name !== "Today")].filter((c) => c.length);
  const empty = ready ? emptyText(tab, list.length) : NOT_READY;

  let body;
  if (!items) {
    body = error
      ? <Panel><EmptyState icon={CloudOff} title="Could not load your notifications" description={error} action={<Button variant="primary" onClick={() => refresh()}>Try again</Button>} /></Panel>
      : <PageLoading message="Loading notifications…" />;
  } else {
    body = (
      <>
        <Tabs value={tab} onChange={setTab} counts={tabCounts(list)} />
        {columns.length ? (
          <div className={`grid gap-6 items-start ${columns.length > 1 ? "lg:grid-cols-2" : ""}`}>
            {columns.map((c) => (
              <div key={c[0].name} className="grid gap-5 min-w-0">
                {c.map((day) => <DayFolder key={day.name} day={day} now={now} onOpen={open} onRead={flip} onAnswer={reply} />)}
              </div>
            ))}
          </div>
        ) : <Panel><EmptyState icon={Bell} title={empty.title} description={empty.text} /></Panel>}
      </>
    );
  }

  return (
    <PageShell>
      <PageHeader title="Notifications" subtitle="Your reminders, and the questions waiting for an answer.">
        {unread > 0 && <Button variant="soft" onClick={() => readAll().catch(sorry)} className="gap-1.5"><CheckCheck size={16} aria-hidden="true" /> Mark all read</Button>}
      </PageHeader>
      {body}
      <div className="flex justify-center mt-5">
        <Link to="/settings?open=reminders" className="inline-flex items-center gap-2 min-h-[44px] px-3 text-[13px] font-bold text-brand-ink hover:underline">
          <Settings size={16} aria-hidden="true" /> Choose your reminders
        </Link>
      </div>
    </PageShell>
  );
}
