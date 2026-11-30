import { useState, useRef } from "react";
import { Link, useNavigate } from "react-router";
import type { NotificationItem } from "../types";
import NotificationRow from "./NotificationRow";
import { NotificationRowSkeleton } from "./Skeletons";
import { useCloseOnOutsideClick } from "../useCloseOnOutsideClick";
import { useDeleteNotification } from "../useDeleteNotification";

interface NotificationBellProps {
  unseenCount: number;
  onSeen: () => void;
}

export default function NotificationBell({
  unseenCount,
  onSeen,
}: NotificationBellProps) {
  const [open, setOpen] = useState<boolean>(false);
  const [notifications, setNotifications] = useState<NotificationItem[] | null>(
    null,
  );
  const [error, setError] = useState<string | null>(null);
  const wrapperRef = useRef<HTMLDivElement>(null);
  const navigate = useNavigate();
  const { deleted, handleDelete, handleUndo, finishDelete } =
    useDeleteNotification(setNotifications, onSeen);

  const closeDropdown = () => {
    finishDelete();
    setOpen(false);
  };

  const loadNotifications = async () => {
    try {
      const response = await fetch("/api/notifications?limit=20");
      if (!response.ok) {
        throw new Error(`HTTP error! Status: ${response.status}`);
      }
      const data: NotificationItem[] = await response.json();
      setNotifications(data);
      setError(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong");
    }
  };

  const handleToggle = () => {
    if (open) {
      closeDropdown();
    } else {
      loadNotifications();
      setOpen(true);
    }
  };

  useCloseOnOutsideClick(wrapperRef, open, closeDropdown);

  const handleClickNotification = async (notification: NotificationItem) => {
    if (notification.seen_datetime === null) {
      await fetch(`/api/notifications/${notification.notification_public_id}`, {
        method: "PATCH",
      });
      onSeen();
    }
    closeDropdown();
    if (notification.subscription_public_id !== null) {
      navigate(`/library/${notification.subscription_public_id}`);
    }
  };

  const handleMarkAllSeen = async () => {
    const response = await fetch("/api/notifications/seen-all", {
      method: "POST",
    });
    if (response.ok) {
      await loadNotifications();
      onSeen();
    }
  };

  return (
    <div ref={wrapperRef} className="relative">
      <button
        onClick={handleToggle}
        aria-label={`Notifications, ${unseenCount} unread`}
        aria-expanded={open}
        className={`relative flex h-11 w-11 items-center justify-center rounded-[10px] transition ${
          open
            ? "bg-stone-200/70 text-stone-900"
            : "text-stone-700 hover:bg-stone-200/60"
        }`}
      >
        <svg
          viewBox="0 0 24 24"
          className="h-5 w-5"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.8"
          strokeLinecap="round"
          strokeLinejoin="round"
          aria-hidden="true"
        >
          <path d="M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9" />
          <path d="M10.3 21a1.94 1.94 0 0 0 3.4 0" />
        </svg>
        {unseenCount > 0 && (
          <span className="absolute top-[9px] right-[10px] h-2 w-2 rounded-full bg-new ring-2 ring-paper" />
        )}
      </button>

      {open && (
        <section
          aria-label="Notifications"
          className="fixed inset-x-0 top-16 z-50 flex max-h-[calc(100vh-4rem)] flex-col overflow-hidden border-b border-stone-200 bg-white shadow-[0_12px_32px_rgba(24,24,27,0.12)] md:absolute md:inset-x-auto md:top-[calc(100%+4px)] md:right-0 md:max-h-[520px] md:w-[380px] md:rounded-xl md:border"
        >
          <div className="flex items-center justify-between border-b border-stone-100 px-4 py-3.5">
            <h2 className="text-[15px] font-semibold">Notifications</h2>
            <button
              onClick={handleMarkAllSeen}
              className="text-[13px] font-medium text-accent hover:underline"
            >
              Mark all seen
            </button>
          </div>
          <div className="overflow-y-auto">
            {error && <p className="px-4 py-6 text-sm text-red-700">{error}</p>}
            {notifications === null && !error && (
              <>
                <NotificationRowSkeleton />
                <NotificationRowSkeleton />
                <NotificationRowSkeleton />
              </>
            )}
            {notifications !== null && notifications.length === 0 && (
              <p className="px-4 py-6 text-center text-sm text-stone-500">
                No notifications yet
              </p>
            )}
            {notifications !== null && notifications.length > 0 && (
              <>
                {notifications.map((notification) => (
                  <NotificationRow
                    key={notification.notification_public_id}
                    notification={notification}
                    onClick={handleClickNotification}
                    onDelete={handleDelete}
                    deleted={
                      deleted?.notification_public_id ===
                      notification.notification_public_id
                    }
                    onUndo={handleUndo}
                  />
                ))}
                <Link
                  to="/notifications"
                  onClick={closeDropdown}
                  className="block border-t border-stone-100 px-4 py-3 text-center text-[13px] font-medium text-stone-600 hover:text-stone-900"
                >
                  See all notifications
                </Link>
              </>
            )}
          </div>
        </section>
      )}
    </div>
  );
}
