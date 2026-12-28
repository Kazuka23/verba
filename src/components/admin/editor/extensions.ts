import { Extension, type Editor } from '@tiptap/core';
import { Image } from '@tiptap/extension-image';
import { Placeholder } from '@tiptap/extensions';
import type { Node as EditorNode } from '@tiptap/pm/model';
import { Plugin } from '@tiptap/pm/state';
import { StarterKit } from '@tiptap/starter-kit';
import { normalizeTypedLink, safeImageSource } from '../../../lib/safe-url';
import { leaveImage } from './blocks';

/** Dipanggil saat berkas ditempel atau dijatuhkan ke dalam tulisan. */
type OnFiles = (editor: Editor, files: File[]) => void;

/**
 * Bagian yang dikenal editor. Setiap bagian di sini harus bisa digambar oleh
 * ArticleContent, dan itu dijaga oleh test.
 */
export function createExtensions(onFiles: OnFiles = () => undefined) {
  return [
    StarterKit.configure({
      heading: { levels: [2, 3] },
      horizontalRule: false,
      strike: false,
      underline: false,
      link: {
        openOnClick: false,
        defaultProtocol: 'https',
        HTMLAttributes: { target: null, rel: null },
        isAllowedUri: (url) => normalizeTypedLink(url) !== null,
        // Tanpa batas ini "main.cc" atau "catatan.md" ikut berubah menjadi tautan.
        shouldAutoLink: (url) => /^(https?:\/\/|www\.)/i.test(url),
      },
    }),
    ArticleImage.configure({ allowBase64: true }),
    Placeholder.configure({ placeholder: 'Tulis isi artikel di sini' }),
    ImageHandling.configure({ onFiles }),
  ];
}

/** Gambar dengan keterangan di bawahnya, sama seperti di halaman artikel. */
const ArticleImage = Image.extend({
  addAttributes() {
    return { ...this.parent?.(), caption: { default: null, rendered: false } };
  },

  parseHTML() {
    return [{ tag: 'figure', getAttrs: readFigure }, { tag: 'img[src]' }];
  },

  renderHTML({ node, HTMLAttributes }) {
    const caption = node.attrs.caption as string | null;
    const image = ['img', HTMLAttributes] as const;
    return caption ? ['figure', image, ['figcaption', caption]] : ['figure', image];
  },

  // Elemen gambar yang sama dipakai terus. Tanpa ini gambar berkedip setiap kali
  // penulis mengetik satu huruf keterangan.
  addNodeView() {
    return ({ node }) => {
      const figure = document.createElement('figure');
      const image = document.createElement('img');
      const caption = document.createElement('figcaption');
      figure.append(image, caption);

      const show = ({ attrs }: EditorNode) => {
        const src = safeImageSource(attrs.src) ?? '';
        if (image.getAttribute('src') !== src) image.src = src;
        image.alt = (attrs.alt as string | null) ?? '';
        image.width = Number(attrs.width) || 0;
        image.height = Number(attrs.height) || 0;
        if (!attrs.width) image.removeAttribute('width');
        if (!attrs.height) image.removeAttribute('height');
        caption.textContent = (attrs.caption as string | null) ?? '';
        caption.hidden = !attrs.caption;
      };
      show(node);

      return {
        dom: figure,
        update(next) {
          if (next.type !== node.type) return false;
          show(next);
          return true;
        },
      };
    };
  },
});

function readFigure(figure: HTMLElement) {
  const image = figure.querySelector('img[src]');
  if (!image) return false;
  return {
    src: image.getAttribute('src'),
    alt: image.getAttribute('alt'),
    width: Number(image.getAttribute('width')) || null,
    height: Number(image.getAttribute('height')) || null,
    caption: figure.querySelector('figcaption')?.textContent.trim() || null,
  };
}

/** Menerima berkas gambar, dan menjaga gambar terpilih agar tidak tertimpa ketikan. */
const ImageHandling = Extension.create<{ onFiles: OnFiles }>({
  name: 'imageHandling',

  addOptions() {
    return { onFiles: () => undefined };
  },

  addProseMirrorPlugins() {
    const { editor, options } = this;
    return [
      new Plugin({
        props: {
          handleTextInput(view, _from, _to, text) {
            if (!leaveImage(editor)) return false;
            view.dispatch(view.state.tr.insertText(text));
            return true;
          },
          handleKeyDown(_view, event) {
            return event.key === 'Enter' && leaveImage(editor);
          },
          handlePaste(_view, event, slice) {
            leaveImage(editor);
            const files = Array.from(event.clipboardData?.files ?? []);
            if (files.length === 0) return false;
            // Word dan Excel menyertakan foto dari teks yang disalin. Teksnya yang dipakai.
            const isFormatted = event.clipboardData?.types.includes('text/html');
            if (isFormatted && slice.content.textBetween(0, slice.content.size).trim()) return false;
            options.onFiles(editor, files);
            return true;
          },
          handleDrop(view, event, _slice, moved) {
            const files = Array.from(event.dataTransfer?.files ?? []);
            if (moved || files.length === 0) return false;
            const place = view.posAtCoords({ left: event.clientX, top: event.clientY });
            if (place) editor.commands.setTextSelection(place.pos);
            options.onFiles(editor, files);
            return true;
          },
        },
      }),
    ];
  },
});
