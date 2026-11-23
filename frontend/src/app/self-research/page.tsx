import Link from 'next/link';
import { Icon } from '@/components/icons';
import { pageMetadata } from '@/lib/metadata';
import styles from './page.module.css';

export const metadata = pageMetadata({
  title: '自己研究',
  description: '仕事の経験や学びを記録し、自分を振り返るための自己研究。職務経歴をブラウザ内で整理できます。',
  path: '/self-research/',
});

export default function SelfResearchPage() {
  return <article className={styles.page}>
    <nav className="breadcrumbs" aria-label="パンくずリスト"><Link href="/">ホーム</Link><span aria-hidden="true"> / </span><span aria-current="page">自己研究</span></nav>
    <header className={styles.heading}><h1>自己研究</h1><p>これまでの経験を残して、自分のこれからを考える。</p></header>
    <section aria-labelledby="self-research-career-title" className={styles.section}>
      <Link className={styles.card} href="/self-research/career/">
        <span className={styles.icon}><Icon name="briefcase" size={30} /></span>
        <div><h2 id="self-research-career-title">職務経歴管理</h2><p>勤務先や案件、使った技術、成果や学びを時系列で整理。ブラウザ内に保存し、JSONでバックアップできます。</p><span className={styles.action}>職務経歴を整理する <span aria-hidden="true">→</span></span></div>
      </Link>
    </section>
    <p className={styles.future}>職務経歴書のExcel出力や性格診断は、今後の追加を検討しています。現在は利用できません。</p>
  </article>;
}
