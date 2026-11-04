'use client';

import Link from 'next/link';
import { useMemo, useState, type FormEvent } from 'react';
import { ARTICLES, CATEGORIES, TOOLS, type IconName } from '@/lib/site-data';
import { Icon } from '@/components/icons';

function ArticleIllustration({ name }: { name: IconName }) {
  const style = name === 'json' || name === 'code' ? 'blue' : 'cream';
  return <div className={`article-illustration illustration-${style}`} aria-hidden="true">
    {name === 'json' || name === 'code' ? <svg viewBox="0 0 220 80" fill="none"><rect x="61" y="12" width="98" height="54" rx="4" fill="#f9fcff" stroke="#365874" strokeWidth="2"/><path d="M55 68h110l-6 5H61l-6-5Z" fill="#d5e5f3" stroke="#365874" strokeWidth="2"/><path d="M94 28c-8 0-6 7-6 10s-3 4-6 4c3 0 6 1 6 5s-2 10 6 10M126 28c8 0 6 7 6 10s3 4 6 4c-3 0-6 1-6 5s2 10-6 10" stroke="#244764" strokeWidth="2"/><circle cx="104" cy="42" r="1.5" fill="#244764"/><circle cx="111" cy="42" r="1.5" fill="#244764"/><circle cx="118" cy="42" r="1.5" fill="#244764"/></svg>
      : name === 'calendar' || name === 'expense' ? <svg viewBox="0 0 220 80" fill="none"><circle cx="74" cy="40" r="29" fill="#fffdf8" stroke="#29465e" strokeWidth="2"/><path d="M74 17v4M74 59v4M51 40h4M93 40h4M74 40l-9-8M74 40l13-15" stroke="#29465e" strokeWidth="2" strokeLinecap="round"/><rect x="119" y="17" width="64" height="48" rx="5" fill="#fff"/><path d="m127 29 4 4 7-8m-11 22 4 4 7-8" stroke="#29465e" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/><path d="M145 29h28M145 47h28" stroke="#9eb6c9" strokeWidth="2"/></svg>
      : <svg viewBox="0 0 220 80" fill="none"><path d="M74 13h69l-5 59H69l5-59Z" fill="#fffdf7" stroke="#345872" strokeWidth="2"/><path d="M85 9v10M98 9v10M111 9v10M124 9v10M137 9v10" stroke="#345872" strokeWidth="3" strokeLinecap="round"/><path d="M82 30h48M81 40h48M80 50h48M79 60h33" stroke="#b0c4d1" strokeWidth="1.5"/><path d="m150 59 12-31c2-5 8-3 6 2l-12 31-7 8 1-10Z" fill="#86a8c4" stroke="#345872" strokeWidth="1.5"/><path d="m150 59 6 2" stroke="#345872"/></svg>}
  </div>;
}

export function HomeContent() {
  const [draft, setDraft] = useState('');
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState<(typeof CATEGORIES)[number]['id']>('all');
  const filteredTools = useMemo(() => {
    const value = query.normalize('NFKC').toLocaleLowerCase('ja');
    return TOOLS.filter((tool) => (category === 'all' || tool.category === category) && [tool.name, tool.description, ...tool.keywords].join(' ').normalize('NFKC').toLocaleLowerCase('ja').includes(value));
  }, [query, category]);
  const filtered = category !== 'all' || query !== '';
  const reset = () => { setDraft(''); setQuery(''); setCategory('all'); };
  const search = (event: FormEvent<HTMLFormElement>) => { event.preventDefault(); setQuery(draft.trim()); };
  const chooseKeyword = (value: string) => { setDraft(value); setQuery(value); setCategory('all'); };

  return <>
    <nav className="category-bar" aria-label="ツールのカテゴリ">{CATEGORIES.map((item) => <button key={item.id} type="button" aria-pressed={category === item.id} className={category === item.id ? 'is-selected' : ''} onClick={() => setCategory(item.id)}>{item.label}</button>)}</nav>
    <div className="home-content">
      <section className="search-hero" aria-labelledby="hero-title">
        <h1 id="hero-title"><span>日々の作業を、</span><span>ちょっと楽に。</span></h1>
        <p>メモや計算、テキスト整理。必要な道具が、すぐ見つかる。</p>
        <form className="tool-search-form" role="search" aria-label="ツールを検索" onSubmit={search}>
          <label className="search-input-wrap" htmlFor="tool-search"><Icon name="search" size={23} /><span className="sr-only">使いたいツールを検索</span><input id="tool-search" type="search" placeholder="使いたいツールを検索" value={draft} onChange={(event) => setDraft(event.target.value)} autoComplete="off" /></label>
          <button className="search-submit" type="submit">検索</button>
        </form>
        <div className="search-keywords"><span>キーワードから探す：</span>{['メモ', '文字数', 'JSON整形'].map((keyword) => <button key={keyword} type="button" onClick={() => chooseKeyword(keyword)}>{keyword}</button>)}</div>
      </section>

      <section className="tools-section content-section" id="tools" aria-labelledby="tools-title">
        <div className="section-heading"><h2 id="tools-title">{filtered ? 'ツールの検索結果' : 'よく使うツール'}</h2>{filtered ? <button className="text-link" type="button" onClick={reset}>絞り込みを解除 <Icon name="close" size={15} /></button> : <a className="text-link" href="#tools" onClick={reset}>すべて見る <Icon name="arrow-right" size={18} /></a>}</div>
        {filtered && <p className="results-summary" role="status">{query && <span>「{query}」</span>}{category !== 'all' && <span> {CATEGORIES.find((item) => item.id === category)?.label}</span>}：{filteredTools.length}件のツール</p>}
        {filteredTools.length > 0 ? <div className="tool-grid">{filteredTools.map((tool) => <article className="tool-card" key={tool.slug}>
          <div className="tool-card-icon"><Icon name={tool.icon} size={37} /></div>
          <div className="tool-card-body"><div className="tool-title-line"><h3>{tool.name}</h3>{tool.status === 'coming-soon' && <span className="coming-soon-badge">準備中</span>}</div><p>{tool.description}</p><Link className="tool-detail-link" href={`/tools/${tool.slug}/`} aria-label={tool.status === 'available' ? `${tool.name}を使う` : `${tool.name}について詳しく見る`}>{tool.status === 'available' ? '使ってみる' : '詳しく見る'} <Icon name="arrow-right" size={16} /></Link></div>
        </article>)}</div> : <div className="no-results" role="status"><Icon name="search" size={30} /><h3>条件に合うツールが見つかりませんでした</h3><p>別のキーワードで検索するか、カテゴリを変えてみてください。</p><button type="button" className="button-secondary" onClick={reset}>すべてのツールを表示</button></div>}
      </section>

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
