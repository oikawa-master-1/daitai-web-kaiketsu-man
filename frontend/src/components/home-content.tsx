'use client';

import Link from 'next/link';
import { ARTICLES, type IconName } from '@/lib/site-data';
import { Icon } from '@/components/icons';
import { HomeDashboard } from '@/components/home-dashboard';

function ArticleIllustration({ name }: { name: IconName }) {
  const style = name === 'json' || name === 'code' ? 'blue' : 'cream';
  return <div className={`article-illustration illustration-${style}`} aria-hidden="true">
    {name === 'json' || name === 'code' ? <svg viewBox="0 0 220 80" fill="none"><rect x="61" y="12" width="98" height="54" rx="4" fill="#f9fcff" stroke="#365874" strokeWidth="2"/><path d="M55 68h110l-6 5H61l-6-5Z" fill="#d5e5f3" stroke="#365874" strokeWidth="2"/><path d="M94 28c-8 0-6 7-6 10s-3 4-6 4c3 0 6 1 6 5s-2 10 6 10M126 28c8 0 6 7 6 10s3 4 6 4c-3 0-6 1-6 5s2 10-6 10" stroke="#244764" strokeWidth="2"/><circle cx="104" cy="42" r="1.5" fill="#244764"/><circle cx="111" cy="42" r="1.5" fill="#244764"/><circle cx="118" cy="42" r="1.5" fill="#244764"/></svg>
      : name === 'calendar' || name === 'expense' ? <svg viewBox="0 0 220 80" fill="none"><circle cx="74" cy="40" r="29" fill="#fffdf8" stroke="#29465e" strokeWidth="2"/><path d="M74 17v4M74 59v4M51 40h4M93 40h4M74 40l-9-8M74 40l13-15" stroke="#29465e" strokeWidth="2" strokeLinecap="round"/><rect x="119" y="17" width="64" height="48" rx="5" fill="#fff"/><path d="m127 29 4 4 7-8m-11 22 4 4 7-8" stroke="#29465e" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/><path d="M145 29h28M145 47h28" stroke="#9eb6c9" strokeWidth="2"/></svg>
      : <svg viewBox="0 0 220 80" fill="none"><path d="M74 13h69l-5 59H69l5-59Z" fill="#fffdf7" stroke="#345872" strokeWidth="2"/><path d="M85 9v10M98 9v10M111 9v10M124 9v10M137 9v10" stroke="#345872" strokeWidth="3" strokeLinecap="round"/><path d="M82 30h48M81 40h48M80 50h48M79 60h33" stroke="#b0c4d1" strokeWidth="1.5"/><path d="m150 59 12-31c2-5 8-3 6 2l-12 31-7 8 1-10Z" fill="#86a8c4" stroke="#345872" strokeWidth="1.5"/><path d="m150 59 6 2" stroke="#345872"/></svg>}
  </div>;
}

export function HomeContent() {
  return <>
    <div className="home-content">
      <section className="home-hero" aria-labelledby="hero-title">
        <h1 id="hero-title"><span>日々の作業を、</span><span>ちょっと楽に。</span></h1>
        <p>メモや予定、日々のちょっとした作業をこの場所で。</p>
      </section>

      <HomeDashboard />

      <section className="articles-section content-section" id="articles" aria-labelledby="articles-title">
        <div className="section-heading"><h2 id="articles-title">使い方・読みもの</h2></div>
        <div className="article-list">{ARTICLES.map((article) => <article className="article-row" key={article.slug}>
          <Link href={`/articles/${article.slug}/`} className="article-picture-link" tabIndex={-1} aria-hidden="true"><ArticleIllustration name={article.illustration} /></Link>
          <div className="article-row-body"><div className="article-title-line"><span className="category-badge">{article.category}</span><h3><Link href={`/articles/${article.slug}/`}>{article.title}</Link></h3></div><p>{article.description}</p></div>
        </article>)}</div>
      </section>

      <section className="site-notice" aria-label="お知らせ"><h2>お知らせ</h2><Link href="/about/">公開に向けて、サイトを準備しています <Icon name="arrow-right" size={16} /></Link></section>
    </div>
  </>;
}
