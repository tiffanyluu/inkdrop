import { useState, useEffect } from "react";
import { useNavigate } from "react-router";
import type { NotificationItem } from "../types";
import NotificationRow from "../components/NotificationRow";
import { NotificationRowSkeleton } from "../components/Skeletons";
import { useDeleteNotification } from "../useDeleteNotification";

interface NotificationsProps {
  onSeen: () => void;
}

export default function Notifications({ onSeen }: NotificationsProps) {
  const [notifications, setNotifications] = useState<NotificationItem[] | null>(
    null,
  );
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);
  const navigate = useNavigate();
  const { deleted, handleDelete, handleUndo } = useDeleteNotification(
    setNotifications,
    onSeen,
  );

  const loadNotifications = async () => {
    try {
      const response = await fetch("/api/notifications");
      if (!response.ok) {
        throw new Error(`HTTP error! Status: ${response.status}`);
      }
      const data: NotificationItem[] = await response.json();
      setNotifications(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadNotifications();
  }, []);

  const handleClickNotification = async (notification: NotificationItem) => {
    try {
      if (notification.seen_datetime === null) {
        const response = await fetch(
          `/api/notifications/${notification.notification_public_id}`,
          { method: "PATCH" },
        );
        if (!response.ok) {
          throw new Error(`HTTP error! Status: ${response.status}`);
        }
        onSeen();
      }
      if (notification.subscription_public_id !== null) {
        navigate(`/library/${notification.subscription_public_id}`);
      } else {
        await loadNotifications();
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong");
    }
  };

  const handleMarkAllSeen = async () => {
    try {
      const response = await fetch("/api/notifications/seen-all", {
        method: "POST",
      });
      if (!response.ok) {
        throw new Error(`HTTP error! Status: ${response.status}`);
      }
      await loadNotifications();
      onSeen();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong");
    }
  };

  if (loading)
    return (
      <div className="loading-delayed mx-auto max-w-[680px] px-4 pt-6 pb-10 md:pt-12">
        <div className="shimmer mb-4 h-8 w-44 rounded" />
        <div className="divide-y divide-stone-100 overflow-hidden rounded-xl border border-stone-200 bg-white">
          <NotificationRowSkeleton />
          <NotificationRowSkeleton />
          <NotificationRowSkeleton />
          <NotificationRowSkeleton />
        </div>
      </div>
    );
  if (error && notifications === null)
    return (
      <div className="px-5 py-16 text-center">
        <p className="text-stone-600">Couldn't load notifications.</p>
        <button
          onClick={() => {
            setError(null);
            setLoading(true);
            loadNotifications();
          }}
          className="mt-3 h-10 rounded-lg border border-stone-500 bg-white px-4 text-sm font-medium transition hover:border-stone-900"
        >
          Try again
        </button>
      </div>
    );
  return (
    <div className="mx-auto max-w-[680px] px-4 pt-6 pb-10 md:pt-12">
      <div className="mb-4 flex items-baseline justify-between">
        <h1 className="text-2xl font-bold tracking-tight md:text-[28px]">
          Notifications
        </h1>
        {notifications !== null && notifications.length > 0 && (
          <button
            onClick={handleMarkAllSeen}
            className="text-[13px] font-medium text-accent hover:underline"
          >
            Mark all seen
          </button>
        )}
      </div>
      {error && (
        <p className="mb-3 text-sm text-red-700">
          Something went wrong. Try again.
        </p>
      )}
      {notifications === null || notifications.length === 0 ? (
        <p className="py-16 text-center text-stone-500">No notifications yet</p>
      ) : (
        <div className="divide-y divide-stone-100 overflow-hidden rounded-xl border border-stone-200">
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
        </div>
      )}
    </div>
  );
}
