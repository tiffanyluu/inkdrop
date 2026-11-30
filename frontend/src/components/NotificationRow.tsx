import React, { useRef, useState } from "react";
import type { NotificationItem } from "../types";
import Cover from "./Cover";

function timeAgo(dateString: string): string {
  const seconds = Math.floor(
    (Date.now() - new Date(dateString).getTime()) / 1000,
  );
  if (seconds < 60) return "just now";
  const minutes = Math.floor(seconds / 60);
  if (minutes < 60) return `${minutes}m ago`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.floor(hours / 24);
  if (days < 7) return `${days}d ago`;
  return new Date(dateString).toLocaleDateString(undefined, {
    month: "short",
    day: "numeric",
  });
}

interface NotificationRowProps {
  notification: NotificationItem;
  onClick: (notification: NotificationItem) => void;
  onDelete: (notification: NotificationItem) => void;
  deleted: boolean;
  onUndo: () => void;
}

export default function NotificationRow({
  notification,
  onClick,
  onDelete,
  deleted,
  onUndo,
}: NotificationRowProps) {
  const [offset, setOffset] = useState<number>(0);
  const [dragging, setDragging] = useState<boolean>(false);
  const startXRef = useRef<number | null>(null);
  const swipedRef = useRef<boolean>(false);
  const unseen = notification.seen_datetime === null;

  const handlePointerDown = (event: React.PointerEvent<HTMLButtonElement>) => {
    if (event.pointerType === "mouse") return;
    startXRef.current = event.clientX;
    swipedRef.current = false;
  };

  const handlePointerMove = (event: React.PointerEvent<HTMLButtonElement>) => {
    if (startXRef.current === null) return;
    const distance = event.clientX - startXRef.current;
    if (distance < -10) {
      swipedRef.current = true;
      setDragging(true);
      setOffset(distance);
    }
  };

  const handlePointerUp = (event: React.PointerEvent<HTMLButtonElement>) => {
    if (startXRef.current === null) return;
    startXRef.current = null;
    setDragging(false);
    const width = event.currentTarget.offsetWidth;
    if (offset < -width / 3) {
      setOffset(-width);
      setTimeout(() => {
        setOffset(0);
        onDelete(notification);
      }, 150);
    } else {
      setOffset(0);
    }
  };

  const handleClick = () => {
    if (swipedRef.current) return;
    onClick(notification);
  };

  return (
    <div className="group relative overflow-hidden bg-new">
      <span className="absolute inset-y-0 right-5 flex items-center text-sm font-semibold text-white">
        Delete
      </span>
      <button
        onClick={handleClick}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerCancel={() => {
          startXRef.current = null;
          setDragging(false);
          setOffset(0);
        }}
        style={{ transform: `translateX(${offset}px)` }}
        className={`relative flex w-full touch-pan-y items-center gap-3 px-4 py-3 text-left group-hover:bg-stone-50 ${
          dragging ? "" : "transition-transform"
        } ${unseen ? "bg-stone-100" : "bg-white"}`}
      >
        <Cover
          titleName={notification.title_name}
          coverUrl={notification.cover_url}
          className={`h-12 w-8 rounded-[3px] ${unseen ? "" : "opacity-60"}`}
        />
        <span className="flex min-w-0 flex-1 flex-col gap-0.5">
          <span className="flex items-center justify-between gap-3">
            <span
              className={`truncate text-sm ${
                unseen ? "font-semibold text-stone-900" : "text-stone-600"
              }`}
            >
              {notification.title_name}
            </span>
            {unseen && (
              <span className="h-2 w-2 shrink-0 rounded-full bg-new md:group-hover:invisible" />
            )}
          </span>
          <span className="flex items-center justify-between gap-3">
            <span className="text-[13px] text-stone-500">
              Chapter {Number(notification.chapter)}
            </span>
            <span className="shrink-0 text-xs text-stone-400 md:group-hover:invisible">
              {timeAgo(notification.create_datetime)}
            </span>
          </span>
        </span>
      </button>
      <button
        onClick={() => onDelete(notification)}
        aria-label={`Delete notification for ${notification.title_name}`}
        className="absolute top-1/2 right-2 hidden h-8 w-8 -translate-y-1/2 items-center justify-center rounded-lg text-stone-400 hover:text-stone-900 md:group-hover:flex"
      >
        <svg
          viewBox="0 0 24 24"
          className="h-4 w-4"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          aria-hidden="true"
        >
          <path d="M18 6 6 18M6 6l12 12" />
        </svg>
      </button>
      {deleted && (
        <div className="absolute inset-0 z-10 flex items-center justify-between bg-white px-4 text-sm text-stone-500">
          Notification deleted
          <button
            onClick={onUndo}
            className="font-semibold text-stone-900 hover:underline"
          >
            Undo
          </button>
        </div>
      )}
    </div>
  );
}
