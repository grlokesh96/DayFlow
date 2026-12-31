"use client";

import { ChevronDown, Moon, Settings, UserRound } from "lucide-react";
import { useLocalStorage } from "@/hooks/use-local-storage";
import { STORAGE_KEYS } from "@/lib/storage";
import { DEFAULT_PROFILE, type UserProfile } from "@/types/profile";
import { useTheme } from "@/components/theme/theme-provider";
import { DropdownMenu } from "@/components/ui/dropdown-menu";

function initials(name: string) {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return null;
  return parts
    .slice(0, 2)
    .map((part) => part[0].toUpperCase())
    .join("");
}

export function ProfileMenu() {
  const [profile] = useLocalStorage<UserProfile>(
    STORAGE_KEYS.profile,
    DEFAULT_PROFILE,
  );
  const { resolvedTheme, toggle } = useTheme();

  const label = profile.displayName.trim() || "Your profile";
  const mark = initials(profile.displayName);

  return (
    <DropdownMenu
      label="Profile"
      items={[
        {
          label: label === "Your profile" ? "Set your name in Settings" : "Edit profile in Settings",
          icon: <Settings aria-hidden />,
          href: "/settings",
        },
        {
          label: resolvedTheme === "dark" ? "Switch to light mode" : "Switch to dark mode",
          icon: <Moon aria-hidden />,
          onSelect: toggle,
        },
      ]}
      trigger={({ onClick, ...props }) => (
        <button
          type="button"
          onClick={onClick}
          aria-label={label}
          title={label}
          className="flex h-10 items-center gap-1.5 rounded-full border border-border bg-surface pr-2 pl-1 shadow-paper transition-colors hover:bg-surface-muted/60"
          {...props}
        >
          <span className="flex size-8 items-center justify-center rounded-full bg-accent-soft text-sm font-semibold text-accent">
            {mark ?? <UserRound className="size-4.5" aria-hidden />}
          </span>
          <span className="hidden max-w-28 truncate text-sm font-medium text-foreground md:block">
            {profile.displayName.trim() || "Profile"}
          </span>
          <ChevronDown className="size-4 text-foreground-muted" aria-hidden />
        </button>
      )}
    />
  );
}
