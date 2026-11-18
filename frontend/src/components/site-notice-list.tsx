import Link from 'next/link';
import type { SiteNotice } from '@/lib/site-notices';

export function SiteNoticeList({ notices, currentPath }: { notices: readonly SiteNotice[]; currentPath?: string }) {
  return (
    <ul className="site-notice-list">
      {notices.map(({ date, title, href }) => (
        <li key={title}>
          <time dateTime={date}>{date.replaceAll('-', '/')}</time>
          {href && href !== currentPath ? <Link href={href}>{title}</Link> : <span>{title}</span>}
        </li>
      ))}
    </ul>
  );
}
