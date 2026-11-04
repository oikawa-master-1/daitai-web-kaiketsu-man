import Link from "next/link";
import { notFound } from "next/navigation";
import { ARTICLES } from "@/lib/site-data";
import { pageMetadata } from "@/lib/metadata";

type Props = { params: Promise<{ slug: string }> };

export const dynamicParams = false;
export function generateStaticParams() {
  return ARTICLES.map((article) => ({ slug: article.slug }));
}

export async function generateMetadata({ params }: Props) {
  const { slug } = await params;
  const article = ARTICLES.find((item) => item.slug === slug);
  if (!article) notFound();
  return pageMetadata({ title: article.title, description: article.description, path: `/articles/${article.slug}/` });
}

export default async function ArticlePage({ params }: Props) {
  const { slug } = await params;
  const article = ARTICLES.find((item) => item.slug === slug);
  if (!article) notFound();
  const related = ARTICLES.filter((item) => item.slug !== article.slug);

  return (
    <article className="reading-page">
      <nav className="breadcrumbs" aria-label="パンくずリスト"><Link href="/">ホーム</Link><span aria-hidden="true"> / </span><span aria-current="page">読みもの</span></nav>
      <p className="page-eyebrow">{article.category}</p>
      <h1>{article.title}</h1>
      <p className="page-lead">{article.description}</p>
      <div className="prose">
        {article.sections.map((section) => (
          <section key={section.heading}>
            <h2>{section.heading}</h2>
            {section.paragraphs.map((paragraph) => <p key={paragraph}>{paragraph}</p>)}
            {section.bullets && <ul>{section.bullets.map((bullet) => <li key={bullet}>{bullet}</li>)}</ul>}
          </section>
        ))}
        <h2>あわせて読みたい</h2>
        <ul>{related.map((item) => <li key={item.slug}><Link href={`/articles/${item.slug}/`}>{item.title}</Link></li>)}</ul>
      </div>
      <Link className="button-secondary" href="/">ホームに戻る</Link>
    </article>
  );
}
