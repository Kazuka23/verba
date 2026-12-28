import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { data, type ArticleCard } from '../../data';
import { useClientValue, useFresh } from '../../lib/hooks';
import { loadHome, type HomeData } from '../../lib/page-data';
import { ArticleRows } from '../article/ArticleRows';
import field from '../ui/field.module.css';
import { Icon } from '../ui/Icon';
import styles from './page.module.css';
import { SiteLayout } from './SiteLayout';

const PARAM = 'q';
const readParam = () => new URLSearchParams(location.search).get(PARAM) ?? '';

export function SearchPage({ initial }: { initial: HomeData }) {
  const site = useFresh(initial, loadHome);
  const linkedQuery = useClientValue(readParam, '');
  const [typed, setTyped] = useState<string | null>(null);
  const query = typed ?? linkedQuery;
  const input = useRef<HTMLInputElement>(null);

  // Pembaca bisa mulai mengetik sebelum skrip selesai dimuat. Ketikan itu tetap dipakai.
  useLayoutEffect(() => {
    const early = input.current?.value;
    if (early) setTyped(early);
  }, []);

  const { articles, answered, failed } = useSearch(query.trim());

  // Label contoh mengikuti seluruh situs, supaya pita atas tidak muncul hilang saat mengetik.
  return (
    <SiteLayout categories={site.categories} current={null} articles={site.articles}>
      <section className={styles.page}>
        <h1 id="judul-cari">Cari artikel</h1>
        <form
          role="search"
          className={styles.search}
          onSubmit={(event) => {
            event.preventDefault();
            // Menutup papan ketik ponsel supaya hasilnya terlihat.
            if (document.activeElement instanceof HTMLElement) document.activeElement.blur();
          }}
        >
          <Icon name="search" />
          <input
            ref={input}
            className={field.field}
            type="search"
            name={PARAM}
            value={query}
            onChange={(event) => setTyped(event.target.value)}
            aria-labelledby="judul-cari"
            aria-describedby="petunjuk-cari"
            autoComplete="off"
            enterKeyHint="search"
            // Halaman ini hanya untuk mencari, jadi kursor langsung di kolomnya.
            // eslint-disable-next-line jsx-a11y-x/no-autofocus
            autoFocus
          />
        </form>
        <p id="petunjuk-cari" className={styles.hint} aria-live="polite">
          {failed ? 'Pencarian gagal. Coba lagi sebentar lagi.' : describe(answered, articles.length)}
        </p>
        {articles.length > 0 && (
          <div className={styles.list}>
            <ArticleRows articles={articles} heading="h2" />
          </div>
        )}
      </section>
    </SiteLayout>
  );
}

function describe(query: string, count: number): string {
  if (!query) return 'Ketik judul, rubrik, atau kata yang ada di dalam artikel.';
  if (count === 0) return `Tidak ada artikel yang cocok dengan “${query}”.`;
  return `${count} artikel cocok dengan “${query}”.`;
}

const nothing = { answered: '', articles: [] as ArticleCard[], failed: false };

function useSearch(query: string) {
  const [result, setResult] = useState(nothing);

  useEffect(() => {
    let active = true;
    const timer = setTimeout(() => {
      const url = new URL(location.href);
      if (query) url.searchParams.set(PARAM, query);
      else url.searchParams.delete(PARAM);
      if (url.href !== location.href) history.replaceState(history.state, '', url);

      void data.searchPublished(query).then(
        (articles) => active && setResult({ answered: query, articles, failed: false }),
        () => active && setResult({ ...nothing, failed: true }),
      );
    }, 150);
    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [query]);

  return query ? result : nothing;
}
