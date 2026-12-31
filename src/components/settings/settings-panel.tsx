"use client";

import { useState } from "react";
import { useLocalStorage } from "@/hooks/use-local-storage";
import { useTheme } from "@/components/theme/theme-provider";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { Field, Input } from "@/components/ui/input";
import { Progress } from "@/components/ui/progress";
import { SectionHeader } from "@/components/ui/section-header";
import { storage, STORAGE_KEYS } from "@/lib/storage";
import { cn } from "@/lib/utils";
import { SchedulingSettings } from "@/components/scheduling/scheduling-settings";
import { NotificationSettings } from "@/components/settings/notification-settings";
import { DEFAULT_PROFILE, type UserProfile } from "@/types/profile";
import { clearAllHealthData, readHealthExport } from "@/lib/health/store";
import { clearAllMoneyData, readMoneyExport } from "@/lib/money/store";
import { clearAllFamilyData, readFamilyExport } from "@/lib/family/store";
import { clearAllBooksData, readBooksExport } from "@/lib/books/store";
import { clearAllJournalData, readJournalExport } from "@/lib/journal/store";
import type { ThemeMode } from "@/types/theme";

const THEME_OPTIONS: { value: ThemeMode; label: string; description: string }[] = [
  { value: "light", label: "Light", description: "Warm paper surfaces" },
  { value: "dark", label: "Dark", description: "Deep charcoal surfaces" },
  { value: "system", label: "System", description: "Follow your device" },
];

export function SettingsPanel() {
  const { mode, setMode } = useTheme();
  const [profile, setProfile] = useLocalStorage<UserProfile>(
    STORAGE_KEYS.profile,
    DEFAULT_PROFILE,
  );
  // Draft edits stay local until "Save name" is pressed.
  const [confirmHealthDeleteOpen, setConfirmHealthDeleteOpen] = useState(false);
  const [confirmMoneyDeleteOpen, setConfirmMoneyDeleteOpen] = useState(false);
  const [confirmFamilyDeleteOpen, setConfirmFamilyDeleteOpen] = useState(false);
  const [confirmBooksDeleteOpen, setConfirmBooksDeleteOpen] = useState(false);
  const [confirmJournalDeleteOpen, setConfirmJournalDeleteOpen] = useState(false);
  const [draftName, setDraftName] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);
  const [confirmResetOpen, setConfirmResetOpen] = useState(false);

  const saveProfile = () => {
    if (draftName === null) return;
    setProfile((prev) => ({ ...prev, displayName: draftName }));
    setDraftName(null);
    setSaved(true);
    window.setTimeout(() => setSaved(false), 2000);
  };

  const resetPreferences = () => {
    storage.clearAll();
    setConfirmResetOpen(false);
    window.setTimeout(() => window.location.reload(), 150);
  };

  return (
    <div className="flex flex-col gap-6">
      <SectionHeader
        title="Settings"
        description="Appearance and profile for this device. Everything here is stored locally and works offline."
      />

      <div className="grid gap-5 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>Profile</CardTitle>
            <CardDescription>
              Your name is used for the greeting on Today and in the header.
            </CardDescription>
          </CardHeader>
          <CardContent className="flex flex-col gap-4">
            <Field
              label="Display name"
              htmlFor="display-name"
              hint="Leave blank to use a general greeting."
            >
              <Input
                id="display-name"
                value={draftName ?? profile.displayName}
                onChange={(event) => setDraftName(event.target.value)}
                placeholder="Your name"
                autoComplete="name"
                maxLength={60}
              />
            </Field>
            <div className="flex items-center gap-3">
              <Button variant="primary" onClick={saveProfile}>
                Save name
              </Button>
              <span aria-live="polite" className="text-sm text-accent">
                {saved ? "Saved on this device" : ""}
              </span>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Appearance</CardTitle>
            <CardDescription>
              Light and dark themes both use the same paper design system.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <fieldset>
              <legend className="sr-only">Theme</legend>
              <div className="grid grid-cols-3 gap-2" role="radiogroup" aria-label="Theme">
                {THEME_OPTIONS.map((option) => {
                  const selected = mode === option.value;
                  return (
                    <label
                      key={option.value}
                      className={cn(
                        "flex cursor-pointer flex-col gap-1 rounded-lg border px-3 py-3 transition-colors",
                        selected
                          ? "border-accent bg-accent-soft"
                          : "border-border bg-surface hover:bg-surface-muted/50",
                      )}
                    >
                      <span className="flex items-center gap-2 text-sm font-medium text-foreground">
                        <input
                          type="radio"
                          name="theme"
                          value={option.value}
                          checked={selected}
                          onChange={() => setMode(option.value)}
                          className="size-4 accent-[var(--accent)]"
                        />
                        {option.label}
                      </span>
                      <span className="text-xs leading-relaxed text-foreground-muted">
                        {option.description}
                      </span>
                    </label>
                  );
                })}
              </div>
            </fieldset>
          </CardContent>
        </Card>
      </div>

      <SchedulingSettings />

      <NotificationSettings />

      <Card>
        <CardHeader>
          <CardTitle>Health data</CardTitle>
          <CardDescription>Health records are stored only on this device. Export a backup or delete them here (also available on the Health page).</CardDescription>
        </CardHeader>
        <CardContent className="flex flex-wrap gap-2">
          <Button variant="secondary" size="sm" onClick={() => { const blob = new Blob([JSON.stringify(readHealthExport(), null, 2)], { type: "application/json" }); const url = URL.createObjectURL(blob); const a = document.createElement("a"); a.href = url; a.download = "dayflow-health-backup.json"; a.click(); URL.revokeObjectURL(url); }}>Export health backup</Button>
          <Button variant="danger" size="sm" onClick={() => setConfirmHealthDeleteOpen(true)}>Delete all health data</Button>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Money data</CardTitle>
          <CardDescription>Financial records are stored only on this device (not encrypted). Export a backup or delete them here (also available on the Money page).</CardDescription>
        </CardHeader>
        <CardContent className="flex flex-wrap gap-2">
          <Button variant="secondary" size="sm" onClick={() => { const blob = new Blob([JSON.stringify(readMoneyExport(), null, 2)], { type: "application/json" }); const url = URL.createObjectURL(blob); const a = document.createElement("a"); a.href = url; a.download = "dayflow-money-backup.json"; a.click(); URL.revokeObjectURL(url); }}>Export money backup</Button>
          <Button variant="danger" size="sm" onClick={() => setConfirmMoneyDeleteOpen(true)}>Delete all money data</Button>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Family data</CardTitle>
          <CardDescription>Family members and events are stored only on this device (not encrypted). Household tasks live in Tasks and household expenses in Money.</CardDescription>
        </CardHeader>
        <CardContent className="flex flex-wrap gap-2">
          <Button variant="secondary" size="sm" onClick={() => { const blob = new Blob([JSON.stringify(readFamilyExport(), null, 2)], { type: "application/json" }); const url = URL.createObjectURL(blob); const a = document.createElement("a"); a.href = url; a.download = "dayflow-family-backup.json"; a.click(); URL.revokeObjectURL(url); }}>Export family backup</Button>
          <Button variant="danger" size="sm" onClick={() => setConfirmFamilyDeleteOpen(true)}>Delete all family data</Button>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Books & reading data</CardTitle>
          <CardDescription>Library, sessions and notes are stored only on this device (not encrypted). Export a backup or delete them here (also on the Books page).</CardDescription>
        </CardHeader>
        <CardContent className="flex flex-wrap gap-2">
          <Button variant="secondary" size="sm" onClick={() => { const blob = new Blob([JSON.stringify(readBooksExport(), null, 2)], { type: "application/json" }); const url = URL.createObjectURL(blob); const a = document.createElement("a"); a.href = url; a.download = "dayflow-books-backup.json"; a.click(); URL.revokeObjectURL(url); }}>Export books backup</Button>
          <Button variant="danger" size="sm" onClick={() => setConfirmBooksDeleteOpen(true)}>Delete all reading data</Button>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Journal data</CardTitle>
          <CardDescription>Journal entries are highly personal and stored only on this device (not encrypted). Export a backup or delete them here (also on the Journal page).</CardDescription>
        </CardHeader>
        <CardContent className="flex flex-wrap gap-2">
          <Button variant="secondary" size="sm" onClick={() => { const blob = new Blob([JSON.stringify(readJournalExport(), null, 2)], { type: "application/json" }); const url = URL.createObjectURL(blob); const a = document.createElement("a"); a.href = url; a.download = "dayflow-journal-backup.json"; a.click(); URL.revokeObjectURL(url); }}>Export journal backup</Button>
          <Button variant="danger" size="sm" onClick={() => setConfirmJournalDeleteOpen(true)}>Delete all journal data</Button>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>About this build</CardTitle>
          <CardDescription>
            DayFlow runs entirely in your browser. There is no account, no
            server and no cloud database in this phase.
          </CardDescription>
        </CardHeader>
        <CardContent className="flex flex-col gap-2">
          <Progress value={100} label="Phase 1 — foundation and design system" tone="accent" showValue />
          <p className="mt-2 flex flex-wrap items-center gap-2 text-xs text-foreground-muted">
            <Badge tone="neutral">Offline-first</Badge>
            <Badge tone="neutral">localStorage</Badge>
            <Badge tone="neutral">No sign-in</Badge>
          </p>
        </CardContent>
      </Card>

      <Card className="border-danger/30">
        <CardHeader>
          <CardTitle>Reset preferences</CardTitle>
          <CardDescription>
            Remove the theme, profile name and sidebar setting saved on this
            device, then reload with defaults. Other apps&apos; stored data is
            not touched.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <Button variant="danger" onClick={() => setConfirmResetOpen(true)}>
            Reset saved preferences
          </Button>
        </CardContent>
      </Card>

      <ConfirmDialog open={confirmJournalDeleteOpen} onClose={() => setConfirmJournalDeleteOpen(false)} onConfirm={() => { clearAllJournalData(); setConfirmJournalDeleteOpen(false); }} title="Delete all journal data?" description="All journal entries, moods, gratitude, reflections, prompts and memories on this device will be removed." confirmLabel="Delete journal data" />

      <ConfirmDialog open={confirmBooksDeleteOpen} onClose={() => setConfirmBooksDeleteOpen(false)} onConfirm={() => { clearAllBooksData(); setConfirmBooksDeleteOpen(false); }} title="Delete all reading data?" description="All books, sessions, notes, goals and scheduled reading on this device will be removed." confirmLabel="Delete reading data" />

      <ConfirmDialog open={confirmFamilyDeleteOpen} onClose={() => setConfirmFamilyDeleteOpen(false)} onConfirm={() => { clearAllFamilyData(); setConfirmFamilyDeleteOpen(false); }} title="Delete all family data?" description="All family members and family events on this device will be removed (linked calendar events too). Household tasks and Money expenses are kept." confirmLabel="Delete family data" />

      <ConfirmDialog open={confirmMoneyDeleteOpen} onClose={() => setConfirmMoneyDeleteOpen(false)} onConfirm={() => { clearAllMoneyData(); setConfirmMoneyDeleteOpen(false); }} title="Delete all money data?" description="All transactions, budgets, savings, recurring records, subscriptions and debts on this device will be removed." confirmLabel="Delete money data" />

      <ConfirmDialog open={confirmHealthDeleteOpen} onClose={() => setConfirmHealthDeleteOpen(false)} onConfirm={() => { clearAllHealthData(); setConfirmHealthDeleteOpen(false); }} title="Delete all health data?" description="All activities, water, sleep, meals, measurements and journal entries on this device will be removed." confirmLabel="Delete health data" />

      <ConfirmDialog
        open={confirmResetOpen}
        onClose={() => setConfirmResetOpen(false)}
        onConfirm={resetPreferences}
        title="Reset saved preferences?"
        description="Your theme, display name, tasks and scheduling preferences stored on this device will be removed."
        confirmLabel="Reset preferences"
      />
    </div>
  );
}
