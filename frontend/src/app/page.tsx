import type { Metadata } from "next";
import { HomeContent } from "@/components/home-content";
import { SITE_URL } from "@/lib/site-config";

export const metadata: Metadata = SITE_URL ? { alternates: { canonical: `${SITE_URL}/` } } : {};

export default function HomePage() {
  return <HomeContent />;
}
