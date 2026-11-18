import type { Metadata } from "next";
import { HomeContent } from "@/components/home-content";
import { SITE_NAME, SITE_URL } from "@/lib/site-config";

export const metadata: Metadata = {
  title: { absolute: `${SITE_NAME}｜登録不要・無料の便利ツール集` },
  description: `${SITE_NAME}は、メモ・カレンダー・JSON整形・ファイル比較・画像ツールなど、日常生活や開発作業に役立つWebツールを無料で使えるサイトです。会員登録不要で、ブラウザからすぐに利用できます。`,
  ...(SITE_URL ? { alternates: { canonical: `${SITE_URL}/` } } : {}),
};

export default function HomePage() {
  return <HomeContent />;
}
