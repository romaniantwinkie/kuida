import type { Metadata, Viewport } from "next";
import { ToastProvider } from "@/components/ui/toast";
import { RegisterServiceWorker } from "@/components/pwa/register-sw";
import { appearanceScript } from "@/lib/appearance-script";
import { fontCss, fontHref } from "@/lib/fonts";
import "./palettes.css";
import "./globals.css";

export const metadata: Metadata = {
  title: { default: "Cercana: cover home care call-outs, close by", template: "%s · Cercana" },
  description:
    "Licensed home care agencies see who can cover a shift, ranked with the reasons, and text the offer in English or Spanish. Caregivers join free.",
  applicationName: "Cercana",
  appleWebApp: { capable: true, title: "Cercana", statusBarStyle: "default" },
  icons: { apple: "/pwa/apple-touch-icon.png" },
};

export const viewport: Viewport = {
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#f6f7f9" },
    { media: "(prefers-color-scheme: dark)", color: "#0b0d11" },
  ],
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" data-palette="slate" data-font="inter" data-theme="light" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: appearanceScript }} />
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="" />
        <link id="font-inter" href={fontHref("inter")} rel="stylesheet" />
        <link href="https://fonts.googleapis.com/css2?family=JetBrains+Mono:wght@500&display=swap" rel="stylesheet" />
        <style dangerouslySetInnerHTML={{ __html: fontCss }} />
      </head>
      <body className="min-h-screen bg-bg font-sans text-ink antialiased">
        <ToastProvider>{children}</ToastProvider>
        <RegisterServiceWorker />
      </body>
    </html>
  );
}
