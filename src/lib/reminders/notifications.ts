export type BrowserNotificationPermission =
  | "default"
  | "granted"
  | "denied"
  | "unsupported";

export function notificationPermission(): BrowserNotificationPermission {
  if (typeof window === "undefined" || !("Notification" in window)) {
    return "unsupported";
  }
  return Notification.permission;
}

export async function requestNotificationPermission(): Promise<BrowserNotificationPermission> {
  if (typeof window === "undefined" || !("Notification" in window)) {
    return "unsupported";
  }
  try {
    const result = await Notification.requestPermission();
    return result;
  } catch {
    return "denied";
  }
}

export function openTaskFromNotification(taskId: string): void {
  if (typeof window === "undefined") return;
  const url = `/?task=${encodeURIComponent(taskId)}`;
  if (window.location.pathname === "/" && !window.location.search) {
    window.dispatchEvent(
      new CustomEvent("dayflow:open-task", { detail: taskId }),
    );
    window.focus();
    return;
  }
  // Navigation from a notification click happens outside React's router.
  // eslint-disable-next-line @next/next/no-location-assign-relative-destination
  window.location.href = url;
}

export function showBrowserNotification(input: {
  title: string;
  body: string;
  taskId: string;
  tag: string;
}): boolean {
  if (typeof window === "undefined" || !("Notification" in window)) {
    return false;
  }
  if (Notification.permission !== "granted") return false;
  try {
    const notification = new Notification(input.title, {
      body: input.body,
      tag: input.tag,
      icon: "/icon.svg",
      badge: "/icon.svg",
    });
    notification.onclick = () => {
      openTaskFromNotification(input.taskId);
      notification.close();
    };
    return true;
  } catch {
    return false;
  }
}
export function openReminderTarget(input: {
  kind?: "task" | "event" | "goal" | "habit" | "health" | "money" | "family" | "books" | "journal";
  taskId: string;
}): void {
  if (input.kind === "journal") {
    if (typeof window === "undefined") return;
    if (window.location.pathname === "/journal") { window.focus(); return; }
    // eslint-disable-next-line @next/next/no-location-assign-relative-destination
    window.location.href = "/journal";
    return;
  }
  if (input.kind === "books") {
    if (typeof window === "undefined") return;
    if (window.location.pathname === "/books") { window.focus(); return; }
    // eslint-disable-next-line @next/next/no-location-assign-relative-destination
    window.location.href = "/books?tab=sessions";
    return;
  }
  if (input.kind === "family") {
    if (typeof window === "undefined") return;
    if (window.location.pathname === "/family") { window.focus(); return; }
    // eslint-disable-next-line @next/next/no-location-assign-relative-destination
    window.location.href = "/family?tab=reminders";
    return;
  }
  if (input.kind === "money") {
    if (typeof window === "undefined") return;
    if (window.location.pathname === "/money") { window.focus(); return; }
    // eslint-disable-next-line @next/next/no-location-assign-relative-destination
    window.location.href = "/money?tab=reminders";
    return;
  }
  if (input.kind === "health") {
    if (typeof window === "undefined") return;
    const url = `/health?tab=reminders`;
    if (window.location.pathname === "/health") { window.focus(); return; }
    // eslint-disable-next-line @next/next/no-location-assign-relative-destination
    window.location.href = url;
    return;
  }
  if (input.kind === "goal" || input.kind === "habit") {
    if (typeof window === "undefined") return;
    const param = input.kind === "goal" ? "goal" : "habit";
    const tab = input.kind === "habit" ? "&tab=habits" : "";
    const url = `/goals?${param}=${encodeURIComponent(input.taskId)}${tab}`;
    if (window.location.pathname === "/goals") {
      window.dispatchEvent(
        new CustomEvent("dayflow:open-goal-habit", {
          detail: { kind: input.kind, id: input.taskId },
        }),
      );
      window.focus();
      return;
    }
    // eslint-disable-next-line @next/next/no-location-assign-relative-destination
    window.location.href = url;
    return;
  }
  if (input.kind === "event") {
    if (typeof window === "undefined") return;
    const url = `/calendar?event=${encodeURIComponent(input.taskId)}`;
    if (window.location.pathname === "/calendar") {
      window.dispatchEvent(
        new CustomEvent("dayflow:open-event", { detail: input.taskId }),
      );
      window.focus();
      return;
    }
    // eslint-disable-next-line @next/next/no-location-assign-relative-destination
    window.location.href = url;
    return;
  }
  openTaskFromNotification(input.taskId);
}
