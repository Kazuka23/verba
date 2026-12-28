import type { Editor } from '@tiptap/core';
import { useEditorState } from '@tiptap/react';
import button from '../../ui/button.module.css';
import field from '../../ui/field.module.css';
import styles from './panel.module.css';

/** Muncul saat sebuah gambar di dalam tulisan dipilih. */
export function ImagePanel({ editor }: { editor: Editor }) {
  const image = useEditorState({
    editor,
    selector: () => {
      if (!editor.isActive('image')) return null;
      const { alt, caption } = editor.getAttributes('image');
      return { alt: (alt as string | null) ?? '', caption: (caption as string | null) ?? '' };
    },
  });
  if (!image) return null;

  const change = (attributes: Partial<typeof image>) =>
    editor.commands.updateAttributes('image', attributes);

  return (
    <div className={styles.panel} role="group" aria-label="Gambar terpilih">
      <label>
        Teks alternatif gambar
        <input
          className={field.field}
          placeholder="Jelaskan isi gambar"
          value={image.alt}
          onChange={(event) => change({ alt: event.target.value })}
        />
      </label>
      <label>
        Keterangan gambar
        <input
          className={field.field}
          placeholder="Tampil di bawah gambar"
          value={image.caption}
          onChange={(event) => change({ caption: event.target.value })}
        />
      </label>
      <div className={styles.actions}>
        <button
          type="button"
          className={button.danger}
          onClick={() => editor.chain().focus().deleteSelection().run()}
        >
          Hapus gambar
        </button>
      </div>
    </div>
  );
}
