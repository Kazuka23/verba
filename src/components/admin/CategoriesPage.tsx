import { useId, useState, type SubmitEvent } from 'react';
import { data, type Category } from '../../data';
import button from '../ui/button.module.css';
import { ConfirmDialog } from '../ui/ConfirmDialog';
import field from '../ui/field.module.css';
import { AdminGate } from './AdminGate';
import { AdminLayout, ErrorBox } from './AdminLayout';
import layout from './AdminLayout.module.css';
import styles from './CategoriesPage.module.css';
import { useIsAdmin } from './member';
import { updateSite } from './site-update';
import { errorMessage, useLoaded } from './use-loaded';

async function loadCategories() {
  const [records, categories] = await Promise.all([data.listRecords(), data.listCategories()]);
  return categories.map((category) => ({
    category,
    count: records.filter(
      ({ draft, live }) =>
        draft.categoryId === category.id || live?.fields.categoryId === category.id,
    ).length,
  }));
}

export const CategoriesPage = () => (
  <AdminGate>
    <AdminOnly />
  </AdminGate>
);

function AdminOnly() {
  if (useIsAdmin()) return <Categories />;
  return (
    <AdminLayout current="categories">
      <p className={layout.empty}>Rubrik hanya bisa diatur oleh admin.</p>
    </AdminLayout>
  );
}

function Categories() {
  const { value, error, reload } = useLoaded(loadCategories);
  const [name, setName] = useState('');
  const [renaming, setRenaming] = useState<string | null>(null);
  const [removing, setRemoving] = useState<string | null>(null);
  const [failure, setFailure] = useState('');

  /** Mengembalikan benar bila berhasil. */
  async function act(work: () => Promise<unknown>): Promise<boolean> {
    try {
      await work();
      setFailure('');
      void updateSite();
      await reload();
      return true;
    } catch (cause) {
      setFailure(errorMessage(cause));
      return false;
    }
  }

  async function add(event: SubmitEvent) {
    event.preventDefault();
    if (await act(() => data.addCategory(name))) setName('');
  }

  const target = value?.find(({ category }) => category.id === removing);

  return (
    <AdminLayout current="categories">
      <div className={layout.top}>
        <h1>Rubrik</h1>
      </div>
      {(failure || error) && <ErrorBox>{failure || error}</ErrorBox>}
      <form className={styles.add} onSubmit={(event) => void add(event)}>
        <input
          className={field.field}
          aria-label="Nama rubrik baru"
          placeholder="Nama rubrik baru"
          maxLength={40}
          disabled={!value}
          value={name}
          onChange={(event) => setName(event.target.value)}
        />
        <button type="submit" className={button.main}>
          Tambah rubrik
        </button>
      </form>
      {!value && !error && <p className={layout.empty}>Memuat rubrik</p>}
      {value && (
        <ul className={layout.table}>
          {value.map(({ category, count }) => (
            <li key={category.id} className={styles.item}>
              {renaming === category.id ? (
                <RenameForm
                  category={category}
                  onCancel={() => setRenaming(null)}
                  onSave={async (newName) => {
                    if (await act(() => data.renameCategory(category.id, newName)))
                      setRenaming(null);
                  }}
                />
              ) : (
                <>
                  <span className={styles.name}>{category.name}</span>
                  <span className={styles.count}>{count} artikel</span>
                  <span className={styles.actions}>
                    <button
                      type="button"
                      className={button.button}
                      aria-label={`Ganti nama ${category.name}`}
                      onClick={() => setRenaming(category.id)}
                    >
                      Ganti nama
                    </button>
                    <button
                      type="button"
                      className={button.danger}
                      aria-label={`Hapus ${category.name}`}
                      onClick={() => setRemoving(category.id)}
                    >
                      Hapus
                    </button>
                  </span>
                </>
              )}
            </li>
          ))}
        </ul>
      )}
      {value && target && (
        <RemoveDialog
          category={target.category}
          count={target.count}
          others={value.map((item) => item.category).filter((item) => item.id !== removing)}
          onCancel={() => setRemoving(null)}
          onConfirm={(moveToId) => {
            setRemoving(null);
            void act(() => data.removeCategory(target.category.id, moveToId));
          }}
        />
      )}
    </AdminLayout>
  );
}

interface RenameProps {
  category: Category;
  onSave: (name: string) => Promise<void>;
  onCancel: () => void;
}

function RenameForm({ category, onSave, onCancel }: RenameProps) {
  const [name, setName] = useState(category.name);
  return (
    <form
      className={styles.rename}
      onSubmit={(event) => {
        event.preventDefault();
        void onSave(name);
      }}
    >
      <input
        className={field.field}
        aria-label={`Nama baru untuk ${category.name}`}
        // Kolom ini baru muncul setelah tombol Ganti nama ditekan.
        // eslint-disable-next-line jsx-a11y-x/no-autofocus
        autoFocus
        maxLength={40}
        value={name}
        onChange={(event) => setName(event.target.value)}
      />
      <button type="submit" className={button.main}>
        Simpan
      </button>
      <button type="button" className={button.button} onClick={onCancel}>
        Batal
      </button>
    </form>
  );
}

interface RemoveProps {
  category: Category;
  count: number;
  others: Category[];
  onConfirm: (moveToId: string | null) => void;
  onCancel: () => void;
}

function RemoveDialog({ category, count, others, onConfirm, onCancel }: RemoveProps) {
  const [moveToId, setMoveToId] = useState(others[0]?.id ?? '');
  const selectId = useId();
  return (
    <ConfirmDialog
      title={`Hapus rubrik ${category.name}?`}
      confirmLabel="Hapus"
      onCancel={onCancel}
      onConfirm={() => onConfirm(count > 0 ? moveToId : null)}
    >
      {count > 0 ? (
        <>
          <p>Artikelnya tidak ikut terhapus.</p>
          <label htmlFor={selectId}>
            Pindahkan {count} artikel ke
            <select
              id={selectId}
              className={field.field}
              value={moveToId}
              onChange={(event) => setMoveToId(event.target.value)}
            >
              {others.map((other) => (
                <option key={other.id} value={other.id}>
                  {other.name}
                </option>
              ))}
            </select>
          </label>
        </>
      ) : (
        <p>Rubrik ini belum berisi artikel.</p>
      )}
    </ConfirmDialog>
  );
}
