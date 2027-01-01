import React from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { Bell } from "lucide-react";
import { useInbox } from "./InboxProvider";
import { badgeText, bellLabel } from "./inboxLogic";

// The bell in the top bar: how many notifications are unread, and the way to their page.
export default function BellButton() {
  const navigate = useNavigate();
  const here = useLocation().pathname === "/notifications";
  const { unread } = useInbox();
  return (
    <button
      type="button"
      onClick={() => navigate("/notifications")}
      aria-label={bellLabel(unread)}
      aria-current={here ? "page" : undefined}
      title="Notifications"
      className={`relative shrink-0 w-10 h-10 rounded-xl grid place-items-center transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-on-brand ${here ? "bg-surface text-brand-ink" : "bg-[rgb(var(--on-brand)/0.2)] text-on-brand hover:bg-[rgb(var(--on-brand)/0.3)]"}`}
    >
      <Bell size={19} aria-hidden="true" />
      {unread > 0 && (
        <span aria-hidden="true" className="absolute -top-1.5 -right-1.5 min-w-[20px] px-1 rounded-full bg-sun text-on-sun text-[11.5px] leading-5 font-bold text-center tabular-nums">{badgeText(unread)}</span>
      )}
    </button>
  );
}
