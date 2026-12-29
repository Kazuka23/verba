import type { Editor } from '@tiptap/core';
import { EditorContent, useEditor, useEditorState } from '@tiptap/react';
import { useCallback, useMemo, useState } from 'react';
import { data, type ContentNode } from '../../../data';
import { trimContent } from '../../../lib/content';
import prose from '../../article/prose.module.css';
import { errorMessage } from '../use-loaded';
import { insertPicture } from './blocks';
import { createExtensions } from './extensions';
import { currentFont } from './formats';
import { ImagePanel } from './ImagePanel';
import { LinkPanel } from './LinkPanel';
import styles from './Paper.module.css';
import { Toolbar } from './Toolbar';

interface Props {
  title: string;
  titleInvalid: boolean;
  onTitle: (title: string) => void;
  /** Hanya dibaca saat editor dibuka. Setelah itu editor yang memegang isinya. */
  initialContent: ContentNode;
  onContent: (content: ContentNode) => void;
}

/** Lembar tulisan: toolbar, judul, dan isi artikel. */
export function Paper({ title, titleInvalid, onTitle, initialContent, onContent }: Props) {
  const [upload, setUpload] = useState({ busy: false, error: '' });
  const [linking, setLinking] = useState(false);

  const insertImages = useCallback(async (target: Editor, files: File[]) => {
    setUpload({ busy: true, error: '' });
    let error = '';
    try {
      for (const file of files) {
        const picture = await data.uploadImage(file);
        if (target.isDestroyed) return;
        insertPicture(target, picture);
      }
    } catch (cause) {
      error = errorMessage(cause);
    }
    setUpload({ busy: false, error });
  }, []);

  const extensions = useMemo(
    () =>
      createExtensions({
        onFiles: (target, files) => void insertImages(target, files),
        onOutsideImages: () => setUpload((current) => ({ ...current, error: OUTSIDE_IMAGE })),
      }),
    [insertImages],
  );
  const [content] = useState(() => (initialContent.content?.length ? initialContent : ''));
  const editor = useEditor({
    extensions,
    content,
    editorProps,
    // CSP menolak gaya yang disisipkan TipTap. Salinannya ada di Paper.module.css.
    injectCSS: false,
    onUpdate: ({ editor: current }) => onContent(trimContent(current.getJSON() as ContentNode)),
  });

  const font = useEditorState({ editor, selector: () => currentFont(editor) });

  return (
    <section className={styles.paper} aria-label="Tulisan">
      <div className={styles.tools}>
        <Toolbar
          editor={editor}
          busy={upload.busy}
          onLink={() => setLinking(!linking)}
          onImage={(file) => void insertImages(editor, [file])}
        />
        {linking ? (
          <LinkPanel editor={editor} onClose={() => setLinking(false)} />
        ) : (
          <ImagePanel editor={editor} />
        )}
        {upload.error && (
          <p role="alert" className={styles.error}>
            {upload.error}
          </p>
        )}
      </div>
      <div className={styles.sheet} data-font={font || undefined}>
        <div className={styles.title} data-text={title}>
          <textarea
            rows={1}
            aria-label="Judul artikel"
            placeholder="Judul artikel"
            maxLength={200}
            aria-invalid={titleInvalid}
            value={title}
            onChange={(event) => onTitle(event.target.value.replace(/\s*\n\s*/g, ' '))}
            onKeyDown={(event) => {
              if (event.key !== 'Enter' || event.nativeEvent.isComposing) return;
              event.preventDefault();
              editor.commands.setTextSelection(0);
              // commands.focus() menunggu satu frame, jadi huruf berikutnya bisa masuk ke judul.
              editor.view.focus();
            }}
          />
        </div>
        <EditorContent editor={editor} className={styles.body} />
      </div>
    </section>
  );
}

const OUTSIDE_IMAGE =
  'Gambar dari luar situs ini tidak ikut ditempel, karena bisa hilang sewaktu-waktu dan bisa melacak pembaca. Simpan gambarnya, lalu unggah lewat tombol Gambar.';

const editorProps = {
  attributes: {
    class: prose.prose ?? '',
    role: 'textbox',
    'aria-multiline': 'true',
    'aria-label': 'Isi artikel',
  },
};
