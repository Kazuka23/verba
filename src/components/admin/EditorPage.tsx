import { useState } from 'react';
import { data } from '../../data';
import { routes } from '../../lib/routes';
import { AdminGate } from './AdminGate';
import { AdminLayout, ErrorBox } from './AdminLayout';
import layout from './AdminLayout.module.css';
import { ArticleEditor } from './editor/ArticleEditor';
import { useLoaded } from './use-loaded';

async function loadEditor() {
  const id = new URLSearchParams(location.search).get('id');
  const [records, categories] = await Promise.all([data.listRecords(), data.listCategories()]);
  const record = records.find((item) => item.id === id) ?? null;
  return {
    record,
    others: records.filter((item) => item !== record),
    categories,
    isMissing: id !== null && record === null,
  };
}

export const EditorPage = () => (
  <AdminGate>
    <Editor />
  </AdminGate>
);

function Editor() {
  const { value, error } = useLoaded(loadEditor);
  // Nomor baru membuka ulang editor dengan versi terbaru dari tab lain.
  const [version, setVersion] = useState(0);

  return (
    <AdminLayout current="articles">
      {error && <ErrorBox>{error}</ErrorBox>}
      {!value && !error && <p className={layout.empty}>Memuat editor</p>}
      {value?.isMissing && (
        <p className={layout.empty}>
          Artikel ini tidak ada. Mungkin sudah dihapus. <a href={routes.admin}>Lihat semua artikel</a>
        </p>
      )}
      {value && !value.isMissing && (
        <ArticleEditor
          key={version}
          loaded={value.record}
          others={value.others}
          categories={value.categories}
          onOutdated={() => setVersion(version + 1)}
        />
      )}
    </AdminLayout>
  );
}
