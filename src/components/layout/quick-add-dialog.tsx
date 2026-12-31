"use client";

import { TaskFormModal } from "@/components/today/task-form-modal";
import { useNow } from "@/hooks/use-now";
import { addTask } from "@/hooks/use-tasks";
import { formatDateKey } from "@/lib/task-utils";

/**
 * Header quick-add: schedules a real activity for today (or the chosen
 * day in the form) and persists it immediately via the task store.
 */
export function QuickAddDialog({
  open,
  onClose,
}: {
  open: boolean;
  onClose: () => void;
}) {
  const now = useNow();
  const todayKey = now ? formatDateKey(now) : "";

  return (
    <TaskFormModal
      open={open}
      onClose={onClose}
      initialValues={{ date: todayKey }}
      todayKey={todayKey}
      onSave={(input) => {
        addTask(input);
        onClose();
      }}
    />
  );
}
