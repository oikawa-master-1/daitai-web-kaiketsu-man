import Link from 'next/link';
import type { SiteNotice } from '@/lib/site-notices';

export function SiteNoticeList({ notices }: { notices: readonly SiteNotice[] }) {
  return (
    <ul className="site-notice-list">
      {notices.map(({ date, title, href }) => (
        <li key={title}>
          <time dateTime={date}>{date.replaceAll('-', '/')}</time>
          <Link href={href}>{title}</Link>
        </li>
      ))}
    </ul>
  );
}
