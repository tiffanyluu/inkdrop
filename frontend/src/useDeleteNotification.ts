import { useRef, useState } from "react";
import type { Dispatch, SetStateAction } from "react";
import type { NotificationItem } from "./types";

// Shows an Undo row in place of the deleted notification, then deletes it for real after 5 seconds unless the user clicks Undo.
export function useDeleteNotification(
  setNotifications: Dispatch<SetStateAction<NotificationItem[] | null>>,
  onSeen: () => void,
) {
  const [deleted, setDeleted] = useState<NotificationItem | null>(null);
  const timerRef = useRef<number | null>(null);

  const removeNotification = async (notification: NotificationItem) => {
    setNotifications((prev) =>
      prev === null
        ? prev
        : prev.filter(
            (n) =>
              n.notification_public_id !== notification.notification_public_id,
          ),
    );
    await fetch(`/api/notifications/${notification.notification_public_id}`, {
      method: "DELETE",
    });
    if (notification.seen_datetime === null) {
      onSeen();
    }
  };

  const finishDelete = () => {
    if (timerRef.current === null || deleted === null) return;
    clearTimeout(timerRef.current);
    timerRef.current = null;
    setDeleted(null);
    removeNotification(deleted);
  };

  const handleDelete = (notification: NotificationItem) => {
    finishDelete();
    setDeleted(notification);
    timerRef.current = window.setTimeout(() => {
      timerRef.current = null;
      setDeleted(null);
      removeNotification(notification);
    }, 5000);
  };

  const handleUndo = () => {
    if (timerRef.current === null) return;
    clearTimeout(timerRef.current);
    timerRef.current = null;
    setDeleted(null);
  };

  return { deleted, handleDelete, handleUndo, finishDelete };
}
