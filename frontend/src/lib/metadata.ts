import type { Metadata } from "next";
import { SITE_NAME, SITE_URL } from "./site-config";

export function pageMetadata({ title, description, path, indexable = true }: {
  title: string; description: string; path: string; indexable?: boolean;
}): Metadata {
  const url = SITE_URL ? new URL(path, `${SITE_URL}/`).href : undefined;
  return {
    title,
    description,
    robots: { index: Boolean(SITE_URL) && indexable, follow: true },
    ...(url && indexable ? { alternates: { canonical: url } } : {}),
    openGraph: { title: `${title} | ${SITE_NAME}`, description, siteName: SITE_NAME, locale: "ja_JP", type: "website", ...(url ? { url } : {}) },
  };
}
