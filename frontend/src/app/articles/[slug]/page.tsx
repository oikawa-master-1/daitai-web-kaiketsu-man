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
  return pageMetadata({ title: article.title, description: article.description, path: `/articles/${article.slug}/`, indexable: false });
}

export default async function ArticlePage({ params }: Props) {
  const { slug } = await params;
  const article = ARTICLES.find((item) => item.slug === slug);
  if (!article) notFound();
  const [toolSlug] = article.toolSlugs;

  return (
    <article className="reading-page">
      <nav className="breadcrumbs" aria-label="パンくずリスト"><Link href="/">ホーム</Link><span aria-hidden="true"> / </span><span aria-current="page">読みもの</span></nav>
      <h1>{article.title}</h1>
      <p className="page-lead">この読みものは、関連ツールの「使い方」の下に移動しました。</p>
      <Link className="button-secondary" href={`/tools/${toolSlug}/#${article.slug}`}>ツール画面で続きを読む</Link>
    </article>
  );
}
