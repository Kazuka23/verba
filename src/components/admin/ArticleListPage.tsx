import { useState } from 'react';
import { data, type ArticleRecord, type Category } from '../../data';
import { hasUnpublishedChanges } from '../../lib/article';
import { relativeDay, shortDate } from '../../lib/dates';
import { routes } from '../../lib/routes';
import button from '../ui/button.module.css';
import { ConfirmDialog } from '../ui/ConfirmDialog';
import field from '../ui/field.module.css';
import { AdminGate } from './AdminGate';
import { AdminLayout, ErrorBox } from './AdminLayout';
import layout from './AdminLayout.module.css';
import styles from './ArticleListPage.module.css';
import { errorMessage, useLoaded } from './use-loaded';

type Status = 'all' | 'live' | 'draft';

async function loadList() {
  const [records, categories] = await Promise.all([data.listRecords(), data.listCategories()]);
  return { records: records.sort(draftsFirst), categories };
}

/** Draft yang sedang dikerjakan di atas, lalu artikel terbit dari yang terbaru. */
function draftsFirst(a: ArticleRecord, b: ArticleRecord): number {
  if (!a.live !== !b.live) return a.live ? 1 : -1;
  const time = (record: ArticleRecord) => Date.parse(record.live?.publishedAt ?? record.editedAt);
  return time(b) - time(a);
}

export const ArticleListPage = () => (
  <AdminGate>
    <ArticleList />
  </AdminGate>
);

function ArticleList() {
  const { value, error, reload } = useLoaded(loadList);
  const [query, setQuery] = useState('');
  const [status, setStatus] = useState<Status>('all');

  // Nama penulis baru berguna setelah ada lebih dari satu.
  const showAuthor = new Set(value?.records.map((record) => record.author)).size > 1;
  const words = query.trim().toLowerCase();
  const visible = value?.records.filter(
    (record) =>
      record.draft.title.toLowerCase().includes(words) &&
      (status === 'all' || (status === 'live') === (record.live !== null)),
  );

  return (
    <AdminLayout current="articles">
      <div className={layout.top}>
        <h1>Artikel</h1>
        <a className={button.main} href={routes.adminEditor()}>
          Tulis artikel
        </a>
      </div>
      {error && <ErrorBox>{error}</ErrorBox>}
      <div className={styles.filters}>
        <input
          className={field.field}
          type="search"
          placeholder="Cari judul"
          aria-label="Cari judul"
          disabled={!value}
          value={query}
          onChange={(event) => setQuery(event.target.value)}
        />
        <select
          className={field.field}
          aria-label="Status"
          disabled={!value}
          value={status}
          onChange={(event) => setStatus(event.target.value as Status)}
        >
          <option value="all">Semua status</option>
          <option value="live">Terbit</option>
          <option value="draft">Draft</option>
        </select>
      </div>
      {!value && !error && <p className={layout.empty}>Memuat artikel</p>}
      {value && visible && visible.length > 0 && (
        <ul className={layout.table}>
          {visible.map((record) => (
            <ArticleItem
              key={record.id}
              record={record}
              categories={value.categories}
              showAuthor={showAuthor}
            />
          ))}
        </ul>
      )}
      {value && visible?.length === 0 && (
        <p className={layout.empty}>
          {value.records.length === 0
            ? 'Belum ada artikel. Mulai dari tombol Tulis artikel.'
            : 'Tidak ada artikel yang cocok.'}
        </p>
      )}
      {data.reset && value && <ResetSamples reset={data.reset.bind(data)} onDone={reload} />}
    </AdminLayout>
  );
}

interface ItemProps {
  record: ArticleRecord;
  categories: Category[];
  showAuthor: boolean;
}

function ArticleItem({ record, categories, showAuthor }: ItemProps) {
  const { draft, live, editedAt } = record;
  const title = draft.title.trim() || 'Tanpa judul';
  const category = categories.find((item) => item.id === draft.categoryId);
  return (
    <li className={styles.item}>
      <span className={styles.title}>
        {title}
        {/* Spasi biasa: hilang sendiri kalau labelnya turun ke baris baru. */}
        {draft.sample && <> <span className={layout.tag}>Contoh</span></>}
        {showAuthor && <small className={styles.note}>{record.author}</small>}
        {hasUnpublishedChanges(record) && (
          <small className={styles.note}>Ada perubahan yang belum terbit</small>
        )}
      </span>
      <span className={styles.category}>{category?.name}</span>
      <span className={live ? styles.live : styles.draft}>{live ? 'Terbit' : 'Draft'}</span>
      <span className={styles.date}>
        {live ? shortDate(live.publishedAt) : relativeDay(editedAt)}
      </span>
      <a
        className={button.button}
        href={routes.adminEditor(record.id)}
        aria-label={`Edit ${title}`}
      >
        Edit
      </a>
    </li>
  );
}

function ResetSamples(props: { reset: () => Promise<void>; onDone: () => Promise<void> }) {
  const [asking, setAsking] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function reset() {
    setAsking(false);
    try {
      await props.reset();
      setError(null);
      await props.onDone();
    } catch (cause) {
      setError(errorMessage(cause));
    }
  }

  return (
    <div className={styles.reset}>
      {error && <ErrorBox>{error}</ErrorBox>}
      <button type="button" onClick={() => setAsking(true)}>
        Kembalikan artikel contoh
      </button>
      {asking && (
        <ConfirmDialog
          title="Kembalikan artikel contoh?"
          confirmLabel="Kembalikan"
          onConfirm={() => void reset()}
          onCancel={() => setAsking(false)}
        >
          <p>
            Semua artikel dan rubrik yang dibuat atau diubah di browser ini akan hilang, lalu
            diganti dengan artikel contoh.
          </p>
        </ConfirmDialog>
      )}
    </div>
  );
}
