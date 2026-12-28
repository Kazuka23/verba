import type { ReactNode } from 'react';
import { data } from '../../data';
import { routes } from '../../lib/routes';
import { Logo } from '../ui/Logo';
import { Notice } from '../ui/Notice';
import styles from './AdminLayout.module.css';
import { SignOut } from './AdminGate';
import { SiteUpdateNotice } from './SiteUpdateNotice';

interface Props {
  current: 'articles' | 'categories';
  children: ReactNode;
}

export function AdminLayout({ current, children }: Props) {
  const mark = (section: Props['current']) => (current === section ? 'page' : undefined);
  return (
    <>
      {data.mode === 'demo' && <Notice>Mode demo: artikel hanya tersimpan di browser ini</Notice>}
      <div className={styles.admin}>
        <aside className={styles.rail}>
          <a className={styles.logo} href={routes.home}>
            <Logo />
          </a>
          <nav aria-label="Dashboard">
            <a href={routes.admin} aria-current={mark('articles')}>
              Artikel
            </a>
            <a href={routes.adminCategories} aria-current={mark('categories')}>
              Rubrik
            </a>
            <a href={routes.home}>Lihat situs</a>
            <SignOut />
          </nav>
        </aside>
        <main className={styles.desk}>
          <SiteUpdateNotice />
          {children}
        </main>
      </div>
    </>
  );
}

/** Pesan galat di atas isi halaman. */
export function ErrorBox({ children }: { children: ReactNode }) {
  return (
    <div role="alert" className={styles.error}>
      {children}
    </div>
  );
}
