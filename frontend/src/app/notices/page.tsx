import Link from 'next/link';
import { SiteNoticeList } from '@/components/site-notice-list';
import { pageMetadata } from '@/lib/metadata';
import { SITE_NOTICES } from '@/lib/site-notices';

export const metadata = pageMetadata({
  title: 'お知らせ一覧',
  description: 'だいたいWebで解決するマンのお知らせとツールの更新情報です。',
  path: '/notices/',
});

export default function NoticesPage() {
  return (
    <article className="reading-page">
      <nav className="breadcrumbs" aria-label="パンくずリスト">
        <Link href="/">ホーム</Link><span aria-hidden="true"> / </span><span aria-current="page">お知らせ一覧</span>
      </nav>
      <h1>お知らせ一覧</h1>
      <SiteNoticeList notices={SITE_NOTICES} />
    </article>
  );
}
