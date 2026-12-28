import { useEffect, useRef, type ReactNode } from 'react';
import type { ArticleCard, Category } from '../../data';
import { fullDate } from '../../lib/dates';
import { useClientValue } from '../../lib/hooks';
import { routes } from '../../lib/routes';
import { toggleTheme } from '../../lib/theme';
import { isMixed, MixedSamples, sampleNotice } from '../article/sample';
import button from '../ui/button.module.css';
import { Icon } from '../ui/Icon';
import { Logo } from '../ui/Logo';
import { Notice } from '../ui/Notice';
import styles from './SiteLayout.module.css';

const PORTFOLIO = 'https://syabanibrahim.my.id';

interface Props {
  categories: Category[];
  /** 'home', id rubrik yang aktif, atau null. */
  current: string | null;
  /** Semua artikel di halaman ini, untuk menentukan label contoh. */
  articles?: ArticleCard[];
  /** Mengganti pita label contoh, dipakai pratinjau. */
  notice?: ReactNode;
  children: ReactNode;
}

export function SiteLayout({ categories, current, articles = [], notice, children }: Props) {
  const banner = notice ?? sampleNotice(articles);
  return (
    <MixedSamples value={isMixed(articles)}>
      <a className={styles.skip} href="#isi">
        Langsung ke isi
      </a>
      {banner && <Notice>{banner}</Notice>}
      <Masthead />
      <CategoryNav categories={categories} current={current} />
      <main id="isi" className={styles.main} tabIndex={-1}>
        {children}
      </main>
      <Footer />
    </MixedSamples>
  );
}

function Masthead() {
  const today = useClientValue(() => fullDate(new Date()), '');
  return (
    <header className={styles.masthead}>
      <p className={styles.date}>{today}</p>
      <a className={styles.logo} href={routes.home}>
        <Logo />
      </a>
      <div className={styles.tools}>
        <a className={button.icon} href={routes.search} aria-label="Cari artikel">
          <Icon name="search" />
        </a>
        <button type="button" className={button.icon} aria-label="Ganti tema" onClick={toggleTheme}>
          <Icon name="moon" />
        </button>
      </div>
    </header>
  );
}

function CategoryNav({ categories, current }: Pick<Props, 'categories' | 'current'>) {
  const list = useRef<HTMLUListElement>(null);

  // Di layar sempit daftar ini digeser mendatar. Pastikan rubrik aktif terlihat.
  useEffect(() => {
    const active = list.current?.querySelector<HTMLElement>('[aria-current]');
    if (!list.current || !active) return;
    list.current.scrollLeft =
      active.offsetLeft - (list.current.clientWidth - active.offsetWidth) / 2;
  }, [current, categories]);

  return (
    <nav className={styles.categories} aria-label="Rubrik">
      <ul ref={list} className={styles.categoryList}>
        <li>
          <a href={routes.home} aria-current={current === 'home' ? 'page' : undefined}>
            Terbaru
          </a>
        </li>
        {categories.map((category) => (
          <li key={category.id}>
            <a
              href={routes.category(category.slug)}
              aria-current={current === category.id ? 'true' : undefined}
            >
              {category.name}
            </a>
          </li>
        ))}
      </ul>
    </nav>
  );
}

function Footer() {
  return (
    <footer className={styles.footer}>
      <div>
        <a className={styles.owner} href={PORTFOLIO}>
          <img src="/msi-logo.svg" alt="MSI" width="254" height="111" />
          <span>Ditulis oleh Syaban Ibrahim</span>
        </a>
        <nav aria-label="Kaki halaman">
          <a href={PORTFOLIO}>Portofolio</a>
          <a href={routes.rss}>RSS</a>
        </nav>
      </div>
    </footer>
  );
}
