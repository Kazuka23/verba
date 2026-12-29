import { useState } from 'react';
import { data, type ArticleFields, type Category, type Cover as CoverData } from '../../../data';
import type { PublishProblem } from '../../../lib/publish-check';
import button from '../../ui/button.module.css';
import { Cover } from '../../ui/Cover';
import field from '../../ui/field.module.css';
import { Icon } from '../../ui/Icon';
import { ImagePicker } from '../../ui/ImagePicker';
import { useIsAdmin } from '../member';
import { errorMessage } from '../use-loaded';
import styles from './SettingsForm.module.css';

interface Props {
  fields: ArticleFields;
  categories: Category[];
  problems: PublishProblem[];
  /** Artikel ini awalnya contoh, jadi labelnya bisa dilepas. */
  isSample: boolean;
  /** Alamat yang sekarang dipakai pembaca, atau null bila belum terbit. */
  liveSlug: string | null;
  onChange: (part: Partial<ArticleFields>) => void;
  onSlug: (slug: string) => void;
  onSlugDone: () => void;
}

/** Keterangan artikel di samping lembar tulisan. */
export function SettingsForm(props: Props) {
  const { fields, categories, problems, isSample, liveSlug, onChange, onSlug, onSlugDone } = props;
  const isAdmin = useIsAdmin();
  const isInvalid = (name: PublishProblem['field']) => problems.some((item) => item.field === name);

  return (
    <section className={styles.settings} aria-label="Keterangan artikel">
      <label>
        Rubrik
        <select
          className={field.field}
          value={fields.categoryId}
          aria-invalid={isInvalid('category')}
          onChange={(event) => onChange({ categoryId: event.target.value })}
        >
          <option value="" disabled>
            Pilih rubrik
          </option>
          {categories.map((category) => (
            <option key={category.id} value={category.id}>
              {category.name}
            </option>
          ))}
        </select>
      </label>
      <label>
        Ringkasan
        <textarea
          className={field.field}
          rows={5}
          maxLength={500}
          value={fields.summary}
          onChange={(event) => onChange({ summary: event.target.value })}
        />
      </label>
      <CoverFields cover={fields.cover} onChange={(cover) => onChange({ cover })} />
      <label>
        Alamat artikel
        <input
          className={field.field}
          maxLength={100}
          value={fields.slug}
          aria-invalid={isInvalid('slug')}
          onChange={(event) => onSlug(event.target.value)}
          onBlur={onSlugDone}
        />
        {liveSlug !== null && fields.slug !== liveSlug && (
          <small>Tautan lama ke artikel ini tidak berlaku lagi setelah diperbarui.</small>
        )}
      </label>
      <div>
        {isAdmin && (
          <>
            <Check
              label="Jadikan headline"
              checked={fields.headline}
              onChange={(headline) => onChange({ headline })}
            />
            <Check
              label="Pilihan penulis"
              checked={fields.pick}
              onChange={(pick) => onChange({ pick })}
            />
          </>
        )}
        {isSample && (
          <Check
            label="Beri label Contoh"
            checked={fields.sample}
            onChange={(sample) => onChange({ sample })}
          />
        )}
      </div>
    </section>
  );
}

function Check(props: { label: string; checked: boolean; onChange: (checked: boolean) => void }) {
  return (
    <label className={styles.check}>
      <input
        type="checkbox"
        checked={props.checked}
        onChange={(event) => props.onChange(event.target.checked)}
      />
      {props.label}
    </label>
  );
}

interface CoverProps {
  cover: CoverData | null;
  onChange: (cover: CoverData | null) => void;
}

function CoverFields({ cover, onChange }: CoverProps) {
  const [state, setState] = useState({ busy: false, error: '' });

  async function upload(file: File) {
    setState({ busy: true, error: '' });
    try {
      const picture = await data.uploadImage(file);
      // Teks lama menjelaskan gambar lama, jadi ikut dikosongkan.
      onChange({ ...picture, alt: '', caption: '' });
      setState({ busy: false, error: '' });
    } catch (error) {
      setState({ busy: false, error: errorMessage(error) });
    }
  }

  return (
    <>
      <div className={styles.cover} role="group" aria-label="Gambar utama">
        <span>Gambar utama</span>
        {cover && <Cover cover={cover} />}
        <div className={styles.coverActions}>
          <ImagePicker
            className={button.button}
            busy={state.busy}
            onPick={(file) => void upload(file)}
          >
            {cover ? 'Ganti gambar' : 'Pilih gambar'}
          </ImagePicker>
          {cover && (
            <button
              type="button"
              className={button.button}
              aria-label="Hapus gambar utama"
              onClick={() => onChange(null)}
            >
              <Icon name="trash" />
            </button>
          )}
        </div>
        {state.error && (
          <p role="alert" className={styles.error}>
            {state.error}
          </p>
        )}
      </div>
      {cover && (
        <>
          <label>
            Teks alternatif gambar
            <input
              className={field.field}
              maxLength={300}
              value={cover.alt}
              onChange={(event) => onChange({ ...cover, alt: event.target.value })}
            />
          </label>
          <label>
            Keterangan gambar
            <input
              className={field.field}
              maxLength={300}
              value={cover.caption}
              onChange={(event) => onChange({ ...cover, caption: event.target.value })}
            />
          </label>
        </>
      )}
    </>
  );
}
