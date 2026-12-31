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