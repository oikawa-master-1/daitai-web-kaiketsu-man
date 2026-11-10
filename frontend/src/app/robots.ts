import type { MetadataRoute } from "next";
import { SITE_URL } from "@/lib/site-config";

export const dynamic = "force-static";

export default function robots(): MetadataRoute.Robots {
  if (!SITE_URL) return { rules: { userAgent: "*", disallow: "/" } };
  // noindexページもクロール可能にし、ページ側の指定を読めるようにする。
  return { rules: { userAgent: "*", allow: "/" }, sitemap: new URL("/sitemap.xml", SITE_URL).href };
}
