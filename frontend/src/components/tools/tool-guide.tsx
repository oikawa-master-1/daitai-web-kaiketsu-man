import type { ReactNode } from 'react';
import Link from 'next/link';
import { Icon } from '@/components/icons';
import type { ToolGuideContent } from '@/lib/tool-guide-content';
import styles from './tool-guide.module.css';

type Props = {
  idPrefix: string;
  featureHeading: string;
  content: ToolGuideContent;
  children?: ReactNode;
};

export function ToolGuide({ idPrefix, featureHeading, content, children }: Props) {
  const { features, steps, uses, privacy } = content;
  return (
    <div className={styles.guide}>
      <section aria-labelledby={`${idPrefix}-features-title`}>
        <h2 id={`${idPrefix}-features-title`}>{featureHeading}</h2>
        <ul className={styles.features} role="list">
          {features.map(({ icon, title, description }) => (
            <li key={title}>
              <Icon name={icon} size={22} />
              <div><h3>{title}</h3><p>{description}</p></div>
            </li>
          ))}
        </ul>
      </section>

      <section aria-labelledby="tool-guide-title">
        <h2 id="tool-guide-title">使い方</h2>
        <ol className={styles.steps} role="list">
          {steps.map(({ title, description }, index) => (
            <li key={title}>
              <span className={styles.stepNumber} aria-hidden="true">{index + 1}</span>
              <div><h3>{title}</h3><p>{description}</p></div>
            </li>
          ))}
        </ol>
      </section>

      <section aria-labelledby={`${idPrefix}-uses-title`}>
        <h2 id={`${idPrefix}-uses-title`}>こんな場面で便利</h2>
        <ul className={styles.uses} role="list">
          {uses.map(({ icon, title, description }) => (
            <li key={title}>
              <Icon name={icon} size={20} />
              <div><h3>{title}</h3><p>{description}</p></div>
            </li>
          ))}
        </ul>
      </section>

      <section aria-labelledby={`${idPrefix}-privacy-title`}>
        <h2 id={`${idPrefix}-privacy-title`} className={styles.privacyHeading}>
          <Icon name="jwt" size={22} />安全性とプライバシー
        </h2>
        <div className={styles.privacySummary}>
          <Icon name="jwt" size={26} />
          <div>
            <strong>{privacy.title}</strong>
            <p>{privacy.description}</p>
          </div>
        </div>
        <ul className={styles.privacyCards} role="list">
          {privacy.cards.map(({ icon, title, description }) => (
            <li key={title}>
              <span className={styles.privacyIcon}><Icon name={icon} size={20} /></span>
              <div><h3>{title}</h3><p>{description}</p></div>
            </li>
          ))}
        </ul>
        {privacy.note && <div className={styles.privacyNote}>
          <Icon name="info" size={17} />
          <p>{privacy.note}</p>
        </div>}
        <p>ツールの入力内容とアクセス解析の通信は別に扱います。<Link href="/privacy/#analytics">アクセス解析について</Link></p>
      </section>

      {children}
    </div>
  );
}
