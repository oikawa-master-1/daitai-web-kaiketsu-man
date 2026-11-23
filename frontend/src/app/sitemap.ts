import type { MetadataRoute } from "next";
import { SITE_URL } from "@/lib/site-config";
import { TECHNICAL_NOTES } from '@/lib/technical-notes';
import { TOOLS } from "@/lib/site-data";

export const dynamic = "force-static";

export default function sitemap(): MetadataRoute.Sitemap {
  const origin = SITE_URL;
  if (!origin) return [];
  // 準備中ツールや案内のみの法務・連絡ページは検索対象に含めない。
  return ["/", "/about/", "/notices/", "/tools/", "/self-research/", "/self-research/career/", ...(TECHNICAL_NOTES.length ? ["/technical-notes/"] : []), ...TOOLS.filter((tool) => tool.status === 'available').map((tool) => `/tools/${tool.slug}/`)]
    .map((path) => ({ url: new URL(path, origin).href }));
}
