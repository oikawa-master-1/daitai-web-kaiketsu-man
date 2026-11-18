import Link from 'next/link';
import { Icon } from '@/components/icons';
import { HomeDashboard } from '@/components/home-dashboard';
import { SiteNoticeList } from '@/components/site-notice-list';
import { TOOLS } from '@/lib/site-data';
import { SITE_NOTICES } from '@/lib/site-notices';

const NOTICE_PREVIEW_LIMIT = 3;
const RECOMMENDED_TOOLS = [
  { slug: 'memo', description: '思いついたことをすぐ記録' },
  { slug: 'calendar', description: '予定や日々の作業を管理' },
  { slug: 'lunch-court', description: '今日のお昼、迷ったら裁判で決着！' },
  { slug: 'sql-format', description: 'SQLを見やすく整形' },
];

export function HomeContent() {
  return <>
    <div className="home-content">
      <section className="home-hero" aria-labelledby="hero-title">
        <h1 id="hero-title"><span>日々の作業を、</span><span>Webでもっと手軽に。</span></h1>
        <p>メモや予定の管理から、JSON整形・ファイル比較まで。日常にも開発にも役立つ便利ツールを、登録不要・無料で使えます。</p>
      </section>

      <section className="home-recommended" aria-labelledby="recommended-tools-title">
        <h2 id="recommended-tools-title">おすすめツール</h2>
        <p>まずはこの4つから試してみよう。</p>
        <ul className="home-recommended-grid">
          {RECOMMENDED_TOOLS.map(({ slug, description }) => {
            const tool = TOOLS.find((item) => item.slug === slug && item.status === 'available');
            if (!tool) return null;
            return (
              <li key={slug}>
                <Link className="home-recommended-card" href={`/tools/${slug}/`}>
                  <Icon name={tool.icon} size={23} />
                  <div>
                    <h3>{tool.name}</h3>
                    <p>{description}</p>
                  </div>
                  <Icon name="arrow-right" size={16} />
                </Link>
              </li>
            );
          })}
        </ul>
        <Link className="home-recommended-more" href="/tools/">すべてのツールを見る <Icon name="arrow-right" size={16} /></Link>
      </section>

      <HomeDashboard />

      <section className="site-notice" aria-labelledby="site-notice-title">
        <h2 id="site-notice-title">お知らせ</h2>
        <SiteNoticeList notices={SITE_NOTICES.slice(0, NOTICE_PREVIEW_LIMIT)} currentPath="/" />
        {SITE_NOTICES.length > NOTICE_PREVIEW_LIMIT && (
          <Link className="site-notice-more" href="/notices/">お知らせ一覧を見る <Icon name="arrow-right" size={16} /></Link>
        )}
      </section>
    </div>
  </>;
}
