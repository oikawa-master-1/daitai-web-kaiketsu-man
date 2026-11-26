import Link from "next/link";
import { notFound } from "next/navigation";
import { TOOLS, ARTICLES } from "@/lib/site-data";
import { pageMetadata } from "@/lib/metadata";
import { MemoTool } from "@/components/tools/memo-tool";
import { MemoGuide } from "@/components/tools/memo-guide";
import { ToolGuide } from "@/components/tools/tool-guide";
import { everydayToolGuides, type ToolGuideContent } from "@/lib/tool-guide-content";
import { developerToolGuides } from "@/lib/developer-tool-guides";
import { CalendarTool } from "@/components/tools/calendar-tool";
import { ExpenseTool } from "@/components/tools/expense-tool";
import { StudyTool } from "@/components/tools/study-tool";
import { TextTool } from "@/components/tools/text-tool";
import { JsonTool } from "@/components/tools/json-tool";
import { RouletteTool } from "@/components/tools/roulette-tool";
import { AsciiArtTool } from "@/components/tools/ascii-art-tool";
import { PasswordGeneratorTool } from "@/components/tools/password-generator-tool";
import { FileDiffTool } from "@/components/tools/file-diff-tool";
import { Base64Tool } from "@/components/tools/base64-tool";
import { UuidGeneratorTool } from "@/components/tools/uuid-generator-tool";
import { JwtDecodeTool } from "@/components/tools/jwt-decode-tool";
import { SqlFormatTool } from "@/components/tools/sql-format-tool";
import { YamlFormatTool } from "@/components/tools/yaml-format-tool";
import { LunchCourtTool } from "@/components/tools/lunch-court-tool";
import { WorkQuestTool } from "@/components/tools/work-quest-tool";

import { MarkdownEditorTool } from '@/components/tools/markdown-editor-tool';
import { markdownGuide } from '@/lib/markdown-guide';

const IMPLEMENTATIONS = {
  'markdown-editor': MarkdownEditorTool,
  memo: MemoTool,
  calendar: CalendarTool,
  expense: ExpenseTool,
  'text-format': TextTool,
  'json-format': JsonTool,
  'study-vault': StudyTool,
  roulette: RouletteTool,
  'ascii-art': AsciiArtTool,
  'password-generator': PasswordGeneratorTool,
  'file-diff': FileDiffTool,
  'base64': Base64Tool,
  'uuid-generator': UuidGeneratorTool,
  'jwt-decode': JwtDecodeTool,
  'sql-format': SqlFormatTool,
  'yaml-format': YamlFormatTool,
  'lunch-court': LunchCourtTool,
  'work-quest': WorkQuestTool,
};

type Props = { params: Promise<{ slug: string }> };
const guides = { ...everydayToolGuides, ...developerToolGuides, 'markdown-editor': markdownGuide } satisfies Record<
  Exclude<keyof typeof IMPLEMENTATIONS, 'memo'>, ToolGuideContent
>;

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

  const toolSlug = tool.slug as keyof typeof IMPLEMENTATIONS;
  const Component = IMPLEMENTATIONS[toolSlug];
  const readings = ARTICLES.filter((article) => article.toolSlugs.includes(tool.slug));
  if (tool.status === 'available' && Component) return (
    <article className="tool-page">
      <nav className="breadcrumbs" aria-label="パンくずリスト"><Link href="/">ホーム</Link><span aria-hidden="true"> / </span><span aria-current="page">{tool.name}</span></nav>
      <header className="tool-page-heading">
        <h1>{tool.name}</h1>
      </header>
      <Component />
      {toolSlug === 'memo' ? <MemoGuide /> : (
        <ToolGuide idPrefix={toolSlug} featureHeading={`${tool.name}の特徴`} content={guides[toolSlug]}>
          {readings.length > 0 && (
            <section className="tool-guide tool-readings" aria-labelledby="tool-readings-title">
              <h2 id="tool-readings-title">読みもの</h2>
              {readings.map((article) => (
                <article key={article.slug} id={article.slug} className="prose">
                  <h3>{article.title}</h3>
                  <p>{article.description}</p>
                  {article.sections.map((section) => (
                    <section key={section.heading}>
                      <h4>{section.heading}</h4>
                      {section.paragraphs.map((paragraph) => <p key={paragraph}>{paragraph}</p>)}
                      {section.bullets && <ul>{section.bullets.map((bullet) => <li key={bullet}>{bullet}</li>)}</ul>}
                    </section>
                  ))}
                </article>
              ))}
            </section>
          )}
        </ToolGuide>
      )}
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
      </div>
      <Link className="button-secondary" href="/">ホームに戻る</Link>
    </article>
  );
}
