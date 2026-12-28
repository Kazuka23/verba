import { useEffect, useEffectEvent, useRef, useState } from 'react';
import {
  data,
  type ArticleFields,
  type ArticleRecord,
  type Category,
  type ContentNode,
} from '../../../data';
import { emptyFields, hasUnpublishedChanges, sameFields, sameJson } from '../../../lib/article';
import { savedTime, shortDate } from '../../../lib/dates';
import { findPublishProblems } from '../../../lib/publish-check';
import { routes } from '../../../lib/routes';
import { slugify, uniqueSlug } from '../../../lib/slug';
import button from '../../ui/button.module.css';
import { ConfirmDialog } from '../../ui/ConfirmDialog';
import { ErrorBox } from '../AdminLayout';
import layout from '../AdminLayout.module.css';
import { updateSite } from '../site-update';
import { errorMessage } from '../use-loaded';
import styles from './ArticleEditor.module.css';
import { DraftSaver, type SaveStatus } from './draft-saver';
import { Paper } from './Paper';
import { SettingsForm } from './SettingsForm';
import { useLeaveGuard } from './use-leave-guard';

interface Props {
  /** null untuk artikel baru. */
  loaded: ArticleRecord | null;
  others: ArticleRecord[];
  categories: Category[];
  /** Dipanggil bila tab lain menyimpan versi yang lebih baru. */
  onOutdated: () => void;
}

export function ArticleEditor({ loaded, others, categories, onOutdated }: Props) {
  /** Versi yang terakhir tersimpan. */
  const [record, setRecord] = useState(loaded);
  /** Versi yang sedang diketik. */
  const [fields, setFields] = useState(loaded?.draft ?? emptyFields);
  const latest = useRef(fields);
  const [status, setStatus] = useState<{ kind: SaveStatus; error?: string }>({ kind: 'idle' });
  const [error, setError] = useState('');
  const [isWorking, setIsWorking] = useState(false);
  const [triedPublish, setTriedPublish] = useState(false);
  const [asking, setAsking] = useState<'unpublish' | 'remove' | null>(null);

  const [saver] = useState(
    () =>
      new DraftSaver({
        id: loaded?.id ?? null,
        save: (id, draft) => data.saveDraft(id, draft),
        onSaved(saved) {
          setRecord(saved);
          // Artikel baru mendapat alamat sendiri, jadi muat ulang membuka draft yang sama.
          history.replaceState(null, '', routes.adminEditor(saved.id));
        },
        onStatus: (kind, cause) =>
          setStatus({ kind, error: kind === 'failed' ? errorMessage(cause) : undefined }),
      }),
  );
  useLeaveGuard(saver);

  const takeNewer = useEffectEvent((newer: ArticleRecord | null) => {
    if (!newer || saver.dirty) return;
    const isSame =
      sameFields(newer.draft, fields) && newer.live?.publishedAt === record?.live?.publishedAt;
    if (!isSame) onOutdated();
  });
  useEffect(() => takeNewer(loaded), [loaded]);

  function change(part: Partial<ArticleFields>) {
    latest.current = { ...latest.current, ...part };
    setFields(latest.current);
    saver.change(latest.current);
  }

  function changeContent(content: ContentNode) {
    // Paragraf kosong yang ditambahkan editor sendiri bukan perubahan.
    const isSame = sameJson(content, latest.current.content);
    if (!saver.dirty && isSame) return;
    change({ content });
  }

  // Alamat mengikuti judul sampai diisi sendiri atau artikelnya terbit.
  const takenSlugs = others.flatMap(({ draft, live }) => [draft.slug, live?.fields.slug ?? '']);
  const slugFor = (text: string) => uniqueSlug(slugify(text), takenSlugs);
  const [autoSlug, setAutoSlug] = useState(
    () => !record?.live && fields.slug === slugFor(fields.title),
  );

  function changeTitle(title: string) {
    change(autoSlug ? { title, slug: slugFor(title) } : { title });
  }

  function finishSlug() {
    const typed = slugify(latest.current.slug);
    const slug = typed ? slugFor(typed) : slugFor(latest.current.title);
    if (!typed && !record?.live) setAutoSlug(true);
    if (slug !== latest.current.slug) change({ slug });
  }

  /** Menjalankan satu tindakan, dengan draft yang sudah tersimpan lebih dulu. */
  async function act(work: (id: string) => Promise<void>) {
    setError('');
    setIsWorking(true);
    try {
      // Bila gagal disimpan, alasannya sudah tampil di status.
      if ((await saver.flush()) && saver.id) await work(saver.id);
    } catch (cause) {
      setError(errorMessage(cause));
    }
    setIsWorking(false);
  }

  function publish() {
    if (findPublishProblems(latest.current, others, categories).length > 0) {
      setTriedPublish(true);
      return;
    }
    setTriedPublish(false);
    void act(async (id) => {
      setRecord(await data.publish(id));
      setAutoSlug(false);
      void updateSite();
    });
  }

  async function remove(id: string) {
    setAsking(null);
    setIsWorking(true);
    try {
      await saver.discard();
      await data.removeArticle(id);
      if (record?.live) await updateSite();
      location.assign(routes.admin);
    } catch (cause) {
      setError(errorMessage(cause));
      setIsWorking(false);
    }
  }

  const problems = triedPublish ? findPublishProblems(fields, others, categories) : [];
  const isUntouched = record === null && status.kind === 'idle';
  const live = record?.live ?? null;
  const isUpToDate =
    status.kind === 'idle' && live !== null && record !== null && !hasUnpublishedChanges(record);

  return (
    <>
      <h1 className={styles.heading}>{record ? 'Edit artikel' : 'Tulis artikel'}</h1>
      <div className={layout.top}>
        <div className={styles.status}>
          <p role="status">{describe(status, record, isUpToDate)}</p>
          {status.kind === 'failed' && (
            <button type="button" onClick={() => void saver.flush()}>
              Coba simpan lagi
            </button>
          )}
          {live && (
            <span className={styles.links}>
              <a href={routes.article(live.fields.slug)}>Lihat artikel</a>
              <button type="button" disabled={isWorking} onClick={() => setAsking('unpublish')}>
                Batalkan terbit
              </button>
            </span>
          )}
        </div>
        <div className={styles.actions}>
          <button
            type="button"
            className={button.button}
            disabled={isWorking || isUntouched}
            onClick={() =>
              void act((id) => Promise.resolve(location.assign(routes.adminPreview(id))))
            }
          >
            Pratinjau
          </button>
          <button
            type="button"
            className={button.main}
            disabled={isWorking || isUpToDate}
            onClick={publish}
          >
            {live ? 'Perbarui' : 'Terbitkan'}
          </button>
        </div>
      </div>

      {error && <ErrorBox>{error}</ErrorBox>}
      {problems.length > 0 && (
        <ErrorBox>
          Artikel belum bisa terbit:
          <ul>
            {problems.map((problem) => (
              <li key={problem.field}>{problem.message}</li>
            ))}
          </ul>
        </ErrorBox>
      )}

      <div className={styles.columns}>
        <Paper
          title={fields.title}
          titleInvalid={problems.some((problem) => problem.field === 'title')}
          onTitle={changeTitle}
          initialContent={fields.content}
          onContent={changeContent}
        />
        <div>
          <SettingsForm
            fields={fields}
            categories={categories}
            problems={problems}
            isSample={loaded?.draft.sample ?? false}
            liveSlug={live?.fields.slug ?? null}
            onChange={change}
            onSlug={(slug) => {
              setAutoSlug(false);
              change({ slug });
            }}
            onSlugDone={finishSlug}
          />
          {record && (
            <button
              type="button"
              className={`${button.danger} ${styles.remove}`}
              disabled={isWorking}
              onClick={() => setAsking('remove')}
            >
              Hapus artikel
            </button>
          )}
        </div>
      </div>

      {asking === 'unpublish' && (
        <ConfirmDialog
          title="Batalkan terbit?"
          confirmLabel="Batalkan terbit"
          onCancel={() => setAsking(null)}
          onConfirm={() => {
            setAsking(null);
            void act(async (id) => {
              setRecord(await data.unpublish(id));
              void updateSite();
            });
          }}
        >
          <p>Artikel ini hilang dari situs dan kembali menjadi draft. Tulisannya tetap tersimpan.</p>
        </ConfirmDialog>
      )}
      {asking === 'remove' && record && (
        <ConfirmDialog
          title="Hapus artikel ini?"
          confirmLabel="Hapus"
          onCancel={() => setAsking(null)}
          onConfirm={() => void remove(record.id)}
        >
          <p>
            {live ? 'Artikel ini juga hilang dari situs. ' : ''}
            Tulisan yang sudah dihapus tidak bisa dikembalikan.
          </p>
        </ConfirmDialog>
      )}
    </>
  );
}

function describe(
  status: { kind: SaveStatus; error?: string },
  record: ArticleRecord | null,
  isUpToDate: boolean,
): string {
  if (status.kind === 'saving') return 'Menyimpan draft';
  if (status.kind === 'failed') return `Draft belum tersimpan. ${status.error}`;
  if (!record) return 'Draft baru';
  if (record.live && isUpToDate) return `Terbit ${shortDate(record.live.publishedAt)}`;
  const saved = `Draft tersimpan ${savedTime(record.editedAt)}`;
  return record.live ? `${saved}. Pembaca masih melihat versi lama.` : saved;
}
