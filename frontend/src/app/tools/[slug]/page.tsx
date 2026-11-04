import Link from "next/link";
import { notFound } from "next/navigation";
import { TOOLS, ARTICLES, CATEGORIES } from "@/lib/site-data";
import { pageMetadata } from "@/lib/metadata";
import { MemoTool } from "@/components/tools/memo-tool";
import { CalendarTool } from "@/components/tools/calendar-tool";
import { ExpenseTool } from "@/components/tools/expense-tool";
import { StudyTool } from "@/components/tools/study-tool";
import { TextTool } from "@/components/tools/text-tool";
import { JsonTool } from "@/components/tools/json-tool";

const IMPLEMENTATIONS = { memo: MemoTool, calendar: CalendarTool, expense: ExpenseTool, 'text-format': TextTool, 'json-format': JsonTool, 'study-vault': StudyTool };

type Props = { params: Promise<{ slug: string }> };

export const dynamicParams = false;
export function generateStaticParams() {
  return TOOLS.map((tool) => ({ slug: tool.slug }));
}

export async function generateMetadata({ params }: Props) {
  const { slug } = await params;
  const tool = TOOLS.find((item) => item.slug === slug);
  if (!tool) notFound();
  return pageMetadata({ title: `${tool.name}${tool.status === 'coming-soon' ? '（準備中）' : ''}`, description: tool.description, path: `/tools/${tool.slug}/`, indexable: tool.status === 'available' });
}

export default async function ToolPage({ params }: Props) {
  const { slug } = await params;
  const tool = TOOLS.find((item) => item.slug === slug);
  if (!tool) notFound();

  const Component = IMPLEMENTATIONS[tool.slug as keyof typeof IMPLEMENTATIONS];
  const persistent = ['memo', 'calendar', 'expense', 'study-vault'].includes(tool.slug);
  if (tool.status === 'available' && Component) return (
    <article className="tool-page">
      <nav className="breadcrumbs" aria-label="パンくずリスト"><Link href="/">ホーム</Link><span aria-hidden="true"> / </span><span aria-current="page">{tool.name}</span></nav>
      <header className="tool-page-heading"><div><p className="page-eyebrow">{CATEGORIES.find(category => category.id === tool.category)?.label}のツール</p><h1>{tool.name}</h1><p>{tool.description}</p></div><span className="tool-local-badge">{persistent ? 'このブラウザ内に保存' : 'この画面内で処理・保存なし'}</span></header>
      <Component />
      <aside className="tool-guide"><h2>使い方のヒント</h2><p>{tool.intro}</p><ul>{tool.tips.map((tip) => <li key={tip}>{tip}</li>)}</ul>{persistent ? <Link href="/articles/browser-storage-backup/">保存先とバックアップについて</Link> : <Link href={tool.slug === 'json-format' ? '/articles/json-format-basics/' : '/#articles'}>使い方・ガイドを読む</Link>}</aside>
    </article>
  );

  return (
    <article className="reading-page">
      <nav className="breadcrumbs" aria-label="パンくずリスト"><Link href="/">ホーム</Link><span aria-hidden="true"> / </span><span aria-current="page">{tool.name}</span></nav>
      <p className="page-eyebrow">ツールのご案内</p>
      <h1>{tool.name}</h1>
      <p className="page-lead">{tool.description}</p>
      <p><span className="status-badge">準備中</span></p>
      <div className="notice-panel">
        <h2>このツールは、まだ利用できません</h2>
        <p>データを入力して使う機能は、ただいま準備中です。利用できるようになり次第、このページでご案内します。</p>
      </div>
      <div className="prose">
        <h2>どんなときに使うもの？</h2>
        <p>{tool.intro}</p>
        <h2>使うときに覚えておきたいこと</h2>
        <ul>{tool.tips.map((tip) => <li key={tip}>{tip}</li>)}</ul>
        <h2>あわせて読みたいガイド</h2>
        <ul>{ARTICLES.map((article) => <li key={article.slug}><Link href={`/articles/${article.slug}/`}>{article.title}</Link></li>)}</ul>
      </div>
      <Link className="button-secondary" href="/">ホームに戻る</Link>
    </article>
  );
}
