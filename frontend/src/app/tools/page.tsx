import Link from 'next/link';
import { Icon } from '@/components/icons';
import { pageMetadata } from '@/lib/metadata';
import { CATEGORIES, TOOLS } from '@/lib/site-data';

export const metadata = pageMetadata({
  title: '機能一覧',
  description: 'メモ、カレンダー、支出管理など、だいたいWebで解決するマンのツールをカテゴリ別に探せます。',
  path: '/tools/',
});

export default function ToolsPage() {
  return (
    <article className="reading-page tool-directory">
      <nav className="breadcrumbs" aria-label="パンくずリスト">
        <Link href="/">ホーム</Link><span aria-hidden="true"> / </span><span aria-current="page">機能一覧</span>
      </nav>
      <h1>機能一覧</h1>
      <p className="page-lead">やりたいことに合わせて、ツールを選べます。</p>
      {CATEGORIES.map((category) => {
        const tools = TOOLS
          .filter((tool) => tool.category === category.id)
          .sort((a, b) => a.directoryOrder - b.directoryOrder);
        if (!tools.length) return null;
        return (
          <section key={category.id} aria-labelledby={`directory-${category.id}`}>
            <h2 id={`directory-${category.id}`}>{category.label}</h2>
            <ul>
              {tools.map((tool) => (
                <li key={tool.slug}>
                  <Link href={`/tools/${tool.slug}/`}>
                    <Icon name={tool.icon} size={24} />
                    <span>
                      <strong>{tool.name}{tool.status === 'coming-soon' && '（準備中）'}</strong>
                      <span>{tool.description}</span>
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          </section>
        );
      })}
    </article>
  );
}
