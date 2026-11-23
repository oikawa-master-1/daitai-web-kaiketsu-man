'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import styles from './content-navigation.module.css';

const destinations = [
  { href: '/', label: 'ホーム' },
  { href: '/technical-notes/', label: '技術ノート' },
  { href: '/self-research/', label: '自己研究' },
];

export function ContentNavigation() {
  const pathname = (usePathname() || '/').replace(/\/$/, '');
  return <nav className={styles.navigation} aria-label="コンテンツメニュー">
    {destinations.map(({ href, label }) => <Link key={href} href={href} aria-current={(pathname === href.replace(/\/$/, '') || (href === '/self-research/' && pathname.startsWith('/self-research/'))) ? 'page' : undefined}>{label}</Link>)}
  </nav>;
}
