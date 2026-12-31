"use client";

import { Pencil, Plus, Trash2 } from "lucide-react";
import { useState } from "react";
import {
  CATEGORY_ICONS,
  CATEGORY_TONES,
} from "@/config/tasks";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { Field, Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import type { CategoryActions } from "@/hooks/use-categories";
import { updateTask } from "@/hooks/use-tasks";
import { cn } from "@/lib/utils";
import type { CategoryDefinition, DayTask } from "@/types/task";
import type { BadgeTone } from "@/components/ui/badge";

const TONE_CHIP: Record<BadgeTone, string> = {
  neutral: "bg-surface-muted text-foreground-muted",
  accent: "bg-accent-soft text-accent",
  sky: "bg-sky-soft text-sky",
  butter: "bg-butter-soft text-butter",
  lilac: "bg-lilac-soft text-lilac",
  clay: "bg-clay-soft text-clay",
  rose: "bg-rose-soft text-rose",
  danger: "bg-danger-soft text-danger",
};

const ICON_KEYS = Object.keys(CATEGORY_ICONS);

function toneOptions() {
  return CATEGORY_TONES.map((t) => (
    <option key={t.id} value={t.id}>
      {t.label}
    </option>
  ));
}

function iconOptions() {
  return ICON_KEYS.map((key) => (
    <option key={key} value={key}>
      {key.charAt(0).toUpperCase() + key.slice(1)}
    </option>
  ));
}

export function CategoriesManager({
  categories,
  actions,
  tasks,
  onChanged,
}: {
  categories: CategoryDefinition[];
  actions: CategoryActions;
  tasks: DayTask[];
  onChanged: (message: string) => void;
}) {
  const [newLabel, setNewLabel] = useState("");
  const [newTone, setNewTone] = useState<BadgeTone>("sky");
  const [newIcon, setNewIcon] = useState("star");

  const [editingId, setEditingId] = useState<string | null>(null);
  const [editLabel, setEditLabel] = useState("");
  const [editTone, setEditTone] = useState<BadgeTone>("sky");
  const [editIcon, setEditIcon] = useState("star");

  const [deleteTarget, setDeleteTarget] = useState<CategoryDefinition | null>(null);

  const countFor = (id: string) => tasks.filter((t) => t.category === id).length;

  const handleAdd = (e: React.FormEvent) => {
    e.preventDefault();
    const label = newLabel.trim();
    if (!label) return;
    actions.addCategory(label, newTone, newIcon);
    setNewLabel("");
    onChanged(`Category “${label}” added`);
  };

  const startEdit = (category: CategoryDefinition) => {
    setEditingId(category.id);
    setEditLabel(category.label);
    setEditTone(category.tone);
    setEditIcon(category.icon);
  };

  const handleDelete = () => {
    if (!deleteTarget) return;
    const reassigned = tasks.filter((t) => t.category === deleteTarget.id);
    reassigned.forEach((task) => updateTask(task.id, { category: "other" }));
    actions.deleteCategory(deleteTarget.id);
    onChanged(
      reassigned.length > 0
        ? `Category deleted — ${reassigned.length} ${reassigned.length === 1 ? "task" : "tasks"} moved to Other`
        : `Category “${deleteTarget.label}” deleted`,
    );
    setDeleteTarget(null);
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle>Categories</CardTitle>
        <p className="text-sm text-foreground-muted">
          Colors here drive task chips on the Tasks page, dashboard and timeline. Custom categories can be deleted — their tasks move to Other first.
        </p>
      </CardHeader>
      <CardContent className="flex flex-col gap-5">
        <ul className="flex flex-col divide-y divide-border/70">
          {categories.map((category) => {
            const Icon = CATEGORY_ICONS[category.icon] ?? CATEGORY_ICONS.sparkles;
            const editing = editingId === category.id;
            return (
              <li key={category.id} className="flex flex-col gap-2 py-3 first:pt-0 last:pb-0">
                <div className="flex items-center gap-3">
                  <span
                    className={cn(
                      "flex size-9 shrink-0 items-center justify-center rounded-full",
                      TONE_CHIP[category.tone],
                    )}
                  >
                    <Icon className="size-4.5" aria-hidden />
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-medium text-foreground">{category.label}</p>
                    <p className="text-xs text-foreground-muted">
                      {countFor(category.id)} {countFor(category.id) === 1 ? "task" : "tasks"}
                      {category.custom ? "" : " · Default"}
                    </p>
                  </div>
                  <Badge tone={category.tone}>{category.label}</Badge>
                  <Button
                    variant="ghost"
                    size="icon"
                    onClick={() => (editing ? setEditingId(null) : startEdit(category))}
                    aria-label={editing ? `Cancel editing ${category.label}` : `Rename ${category.label}`}
                    aria-pressed={editing}
                    className="size-8 shrink-0"
                  >
                    <Pencil aria-hidden />
                  </Button>
                  {category.custom ? (
                    <Button
                      variant="ghost"
                      size="icon"
                      onClick={() => setDeleteTarget(category)}
                      aria-label={`Delete category ${category.label}`}
                      className="size-8 shrink-0 text-danger hover:bg-danger-soft hover:text-danger"
                    >
                      <Trash2 aria-hidden />
                    </Button>
                  ) : null}
                </div>

                {editing ? (
                  <form
                    className="grid gap-3 rounded-lg bg-surface-muted/40 p-3 sm:grid-cols-[1fr_9rem_9rem_auto]"
                    onSubmit={(e) => {
                      e.preventDefault();
                      if (!editLabel.trim()) return;
                      actions.updateCategory(category.id, {
                        label: editLabel,
                        tone: editTone,
                        icon: editIcon,
                      });
                      setEditingId(null);
                      onChanged(`Category updated`);
                    }}
                  >
                    <Field label="Name" htmlFor={`cat-label-${category.id}`}>
                      <Input
                        id={`cat-label-${category.id}`}
                        value={editLabel}
                        onChange={(e) => setEditLabel(e.target.value)}
                        maxLength={40}
                      />
                    </Field>
                    <Field label="Color" htmlFor={`cat-tone-${category.id}`}>
                      <Select
                        id={`cat-tone-${category.id}`}
                        value={editTone}
                        onChange={(e) => setEditTone(e.target.value as BadgeTone)}
                      >
                        {toneOptions()}
                      </Select>
                    </Field>
                    <Field label="Icon" htmlFor={`cat-icon-${category.id}`}>
                      <Select
                        id={`cat-icon-${category.id}`}
                        value={editIcon}
                        onChange={(e) => setEditIcon(e.target.value)}
                      >
                        {iconOptions()}
                      </Select>
                    </Field>
                    <div className="flex items-end gap-1.5 pb-0.5">
                      <Button type="submit" variant="primary" size="sm">
                        Save
                      </Button>
                      <Button variant="ghost" size="sm" onClick={() => setEditingId(null)}>
                        Cancel
                      </Button>
                    </div>
                  </form>
                ) : null}
              </li>
            );
          })}
        </ul>

        <form
          onSubmit={handleAdd}
          className="grid items-end gap-3 border-t border-border pt-4 sm:grid-cols-[1fr_9rem_9rem_auto]"
          aria-label="Add a category"
        >
          <Field label="New category" htmlFor="new-category-label">
            <Input
              id="new-category-label"
              value={newLabel}
              onChange={(e) => setNewLabel(e.target.value)}
              placeholder="e.g. Travel"
              maxLength={40}
            />
          </Field>
          <Field label="Color" htmlFor="new-category-tone">
            <Select
              id="new-category-tone"
              value={newTone}
              onChange={(e) => setNewTone(e.target.value as BadgeTone)}
            >
              {toneOptions()}
            </Select>
          </Field>
          <Field label="Icon" htmlFor="new-category-icon">
            <Select id="new-category-icon" value={newIcon} onChange={(e) => setNewIcon(e.target.value)}>
              {iconOptions()}
            </Select>
          </Field>
          <Button type="submit" variant="primary" disabled={!newLabel.trim()}>
            <Plus aria-hidden />
            Add category
          </Button>
        </form>
      </CardContent>

      <ConfirmDialog
        open={deleteTarget !== null}
        onClose={() => setDeleteTarget(null)}
        onConfirm={handleDelete}
        title={`Delete “${deleteTarget?.label ?? ""}”?`}
        description={
          deleteTarget
            ? `${countFor(deleteTarget.id)} ${countFor(deleteTarget.id) === 1 ? "task uses" : "tasks use"} this category. ${countFor(deleteTarget.id) > 0 ? "They will be moved to Other so nothing is lost." : "No tasks use it."}`
            : ""
        }
        confirmLabel="Delete category"
      />
    </Card>
  );
}
