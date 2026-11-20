import type { Metadata, Viewport } from "next";
import { SiteShell } from "@/components/site-shell";
import { SiteAnalytics } from "@/components/site-analytics";
import { SITE_NAME, SITE_DESCRIPTION, SITE_URL } from "@/lib/site-config";
import "./globals.css";

export const metadata: Metadata = {
  ...(SITE_URL ? { metadataBase: new URL(SITE_URL) } : {}),
  title: { default: `${SITE_NAME}｜日々の作業を楽にする便利ツール`, template: `%s | Web解決マン` },
  description: SITE_DESCRIPTION,
  applicationName: SITE_NAME,
  verification: { google: "WtflRcvhjEBnbzzvTtyqb_6H94l9aqTtDQ2GAsu5f_o" },
  robots: { index: Boolean(SITE_URL), follow: true },
  icons: { icon: "/favicon.svg" },
  openGraph: { title: SITE_NAME, description: SITE_DESCRIPTION, siteName: SITE_NAME, locale: "ja_JP", type: "website", ...(SITE_URL ? { url: SITE_URL } : {}) },
  twitter: { card: "summary", title: SITE_NAME, description: SITE_DESCRIPTION },
};

export const viewport: Viewport = { width: "device-width", initialScale: 1, themeColor: "#153653" };

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return <html lang="ja"><body><SiteShell>{children}</SiteShell><SiteAnalytics /></body></html>;
}
