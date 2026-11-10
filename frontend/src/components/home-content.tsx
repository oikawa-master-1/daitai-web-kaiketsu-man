import Link from 'next/link';
import { Icon } from '@/components/icons';
import { HomeDashboard } from '@/components/home-dashboard';
import { SiteNoticeList } from '@/components/site-notice-list';
import { SITE_NOTICES } from '@/lib/site-notices';

const NOTICE_PREVIEW_LIMIT = 5;

export function HomeContent() {
  return <>
    <div className="home-content">
      <section className="home-hero" aria-labelledby="hero-title">
        <h1 id="hero-title"><span>日々の作業を、</span><span>ちょっと楽に。</span></h1>
        <p>メモや予定、日々のちょっとした作業をこの場所で。</p>
      </section>

      <HomeDashboard />

      <section className="site-notice" aria-labelledby="site-notice-title">
        <h2 id="site-notice-title">お知らせ</h2>
        <SiteNoticeList notices={SITE_NOTICES.slice(0, NOTICE_PREVIEW_LIMIT)} />
        {SITE_NOTICES.length > NOTICE_PREVIEW_LIMIT && (
          <Link className="site-notice-more" href="/notices/">お知らせ一覧を見る <Icon name="arrow-right" size={16} /></Link>
        )}
      </section>
    </div>
  </>;
}
