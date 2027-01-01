import { MotionConfig } from "framer-motion";
import type { Metadata, Viewport } from "next";
import { DM_Sans, Fraunces } from "next/font/google";
import type { ReactNode } from "react";
import { AppShell } from "@/components/layout/app-shell";
import { ThemeProvider } from "@/components/theme/theme-provider";
import { FocusTimerProvider } from "@/components/focus/focus-timer-provider";
import { ThemeScript } from "@/components/theme/theme-script";
import { ServiceWorkerRegister } from "@/components/pwa/service-worker-register";
import "./globals.css";

const dmSans = DM_Sans({
  subsets: ["latin"],
  variable: "--font-body",
  display: "swap",
  weight: ["400", "500", "600", "700"],
});

const fraunces = Fraunces({
  subsets: ["latin"],
  variable: "--font-display-face",
  display: "swap",
  style: ["normal", "italic"],
  weight: ["400", "500", "600", "700"],
});

export const metadata: Metadata = {
  title: "DayFlow — Plan your day",
  description:
    "A premium offline personal planning dashboard. Plan your day. Organize your life. Find your flow.",
  applicationName: "DayFlow",
  manifest: "/manifest.webmanifest",
  appleWebApp: {
    capable: true,
    title: "DayFlow",
    statusBarStyle: "default",
  },
};

export const viewport: Viewport = {
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#f6f1e7" },
    { media: "(prefers-color-scheme: dark)", color: "#161410" },
  ],
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html
      lang="en"
      suppressHydrationWarning
      className={`${dmSans.variable} ${fraunces.variable}`}
    >
      <head>
        {/* Blocking inline script that applies the persisted theme before
            first paint. Placed in the root <head> so Next.js can order it
            as a document script (it must run synchronously before
            hydration, so it intentionally has no async/defer). */}
        <ThemeScript />
      </head>
      <body>
        <ServiceWorkerRegister />
        <MotionConfig reducedMotion="user">
          <ThemeProvider>
            <FocusTimerProvider>
              <AppShell>{children}</AppShell>
            </FocusTimerProvider>
          </ThemeProvider>
        </MotionConfig>
      </body>
    </html>
  );
}
