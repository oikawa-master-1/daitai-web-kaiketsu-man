import Link from 'next/link';
import { pageMetadata } from '@/lib/metadata';
import { TECHNICAL_NOTES } from '@/lib/technical-notes';
import styles from './page.module.css';

export const metadata = pageMetadata({
  title: '技術ノート',
  description: '開発で調べたことや、試して分かったことをまとめた技術ノート。',
  path: '/technical-notes/',
  indexable: TECHNICAL_NOTES.length > 0,
});

export default function TechnicalNotesPage() {
  return <article className={styles.page}>
    <nav className="breadcrumbs" aria-label="パンくずリスト"><Link href="/">ホーム</Link><span aria-hidden="true"> / </span><span aria-current="page">技術ノート</span></nav>
    <header className={styles.heading}><p>調べたこと、試したこと。</p><h1>技術ノート</h1><div>開発で気になったことを、あとで見返せるように。<br />ツールやAWS、設計についての記録をまとめていきます。</div></header>
    {TECHNICAL_NOTES.length ? <><p className={styles.hint}>記事の本文はnoteで公開しています。リンクは新しいタブで開きます。</p><ul className={styles.list}>{TECHNICAL_NOTES.map((note) => <li key={note.url}><article><div className={styles.meta}><span>{note.category}</span><time dateTime={note.publishedAt}>{note.publishedAt.replaceAll('-', '/')}</time></div><h2><a href={note.url} target="_blank" rel="noopener noreferrer">{note.title}<span className="sr-only">（note・新しいタブ）</span></a></h2><p>{note.description}</p><a className={styles.noteLink} href={note.url} target="_blank" rel="noopener noreferrer" aria-label={`${note.title}をnoteで読む（新しいタブ）`}>noteで読む <span aria-hidden="true">↗</span></a></article></li>)}</ul></> : <section className={styles.empty} aria-label="記事の案内"><h2>記事は、こちらにまとめていきます。</h2><p>公開記事へのリンクを、順次追加していきます。</p></section>}
  </article>;
}
