"use client";

import { ListTodo } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { Modal } from "@/components/ui/modal";

/**
 * Phase 1 placeholder for quick capture. It deliberately does not save
 * anything: capturing and scheduling tasks belong to a later phase, and
 * this dialog says so instead of pretending to work.
 */
export function QuickAddDialog({
  open,
  onClose,
}: {
  open: boolean;
  onClose: () => void;
}) {
  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Quick add"
      description="Capture a task from anywhere in DayFlow."
      footer={
        <Button variant="primary" onClick={onClose}>
          Got it
        </Button>
      }
    >
      <div className="flex flex-col gap-4 pb-2">
        <EmptyState
          icon={ListTodo}
          title="Tasks arrive in the next phase"
          description="This first phase sets up the layout, theme and on-device storage. Quick capture will be saved here once tasks are built, so nothing you type now is stored."
        />
        <p className="flex items-center gap-2 text-xs text-foreground-muted">
          <Badge tone="butter">Phase 2</Badge>
          Planned next, after the foundation is approved.
        </p>
      </div>
    </Modal>
  );
}
