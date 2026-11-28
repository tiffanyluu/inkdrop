import type { NotificationItem } from "../types";
import { timeAgo } from "../timeAgo";
import Cover from "./Cover";

interface NotificationRowProps {
  notification: NotificationItem;
  onClick: (notification: NotificationItem) => void;
}

export default function NotificationRow({
  notification,
  onClick,
}: NotificationRowProps) {
  const unseen = notification.seen_datetime === null;
  return (
    <button
      onClick={() => onClick(notification)}
      className={`flex w-full items-center gap-3 px-4 py-3 text-left transition hover:bg-stone-50 ${
        unseen ? "bg-stone-100/70" : "bg-white"
      }`}
    >
      <Cover
        titleName={notification.title_name}
        coverUrl={notification.cover_url}
        className={`h-12 w-8 rounded-[3px] ${unseen ? "" : "opacity-60"}`}
      />
      <span className="flex min-w-0 flex-1 flex-col gap-0.5">
        <span
          className={`truncate text-sm ${
            unseen ? "font-semibold text-stone-900" : "text-stone-600"
          }`}
        >
          {notification.title_name}
        </span>
        <span className="text-[13px] text-stone-500">
          Chapter {Number(notification.chapter)} ·{" "}
          {timeAgo(notification.create_datetime)}
        </span>
      </span>
      {unseen && <span className="h-2 w-2 shrink-0 rounded-full bg-new" />}
    </button>
  );
}
