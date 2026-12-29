import { Extension, type Editor } from '@tiptap/core';
import { Image } from '@tiptap/extension-image';
import { Placeholder } from '@tiptap/extensions';
import { DOMParser, type Node as EditorNode, type Slice } from '@tiptap/pm/model';
import { Plugin, PluginKey, type EditorState } from '@tiptap/pm/state';
import { StarterKit } from '@tiptap/starter-kit';
import { pictureAddress } from '../../../lib/picture-address';
import { normalizeTypedLink, safeImageSource } from '../../../lib/safe-url';
import { leaveImage } from './blocks';
import { formatExtensions } from './formats';
import { cleanPastedHtml, PasteParser } from './pasted-html';

interface ImageEvents {
  /** Dipanggil saat berkas ditempel atau dijatuhkan ke dalam tulisan. */
  onFiles: (editor: Editor, files: File[]) => void;
  /** Dipanggil saat gambar dari luar situs dibuang dari hasil tempelan. */
  onOutsideImages: () => void;
}

const ignoreImages: ImageEvents = { onFiles: () => undefined, onOutsideImages: () => undefined };

/**
 * Bagian yang dikenal editor. Setiap bagian di sini harus bisa digambar oleh
 * ArticleContent, dan itu dijaga oleh test.
 */
export function createExtensions(events: ImageEvents = ignoreImages) {
  return [
    StarterKit.configure({
      heading: { levels: [2, 3] },
      // Diganti ArticleDocument, yang juga menyimpan pilihan huruf.
      document: false,
      link: {
        openOnClick: false,
        defaultProtocol: 'https',
        HTMLAttributes: { target: null, rel: null },
        isAllowedUri: (url) => normalizeTypedLink(url) !== null,
        // Tanpa batas ini "main.cc" atau "catatan.md" ikut berubah menjadi tautan.
        shouldAutoLink: (url) => /^(https?:\/\/|www\.)/i.test(url),
      },
    }),
    ...formatExtensions,
    ArticleImage.configure({ allowBase64: true }),
    Placeholder.configure({ placeholder: 'Tulis isi artikel di sini' }),
    ImageHandling.configure(events),
  ];
}

/** Gambar dengan keterangan di bawahnya, sama seperti di halaman artikel. */
const ArticleImage = Image.extend({
  addAttributes() {
    return { ...this.parent?.(), caption: { default: null, rendered: false } };
  },

  parseHTML() {
    return [
      { tag: 'figure', getAttrs: readFigure },
      {
        tag: 'img[src]',
        getAttrs: (image) => (safeImageSource(image.getAttribute('src')) ? null : false),
      },
    ];
  },

  // Bawaan TipTap mengubah ketikan ![](https://...) menjadi gambar dari situs lain.
  addInputRules() {
    return [];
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
        const safe = safeImageSource(attrs.src);
        const src = safe ? pictureAddress(safe) : '';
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
  const src = safeImageSource(image?.getAttribute('src'));
  if (!image || !src) return false;
  return {
    src,
    alt: image.getAttribute('alt'),
    width: Number(image.getAttribute('width')) || null,
    height: Number(image.getAttribute('height')) || null,
    caption: figure.querySelector('figcaption')?.textContent.trim() || null,
  };
}

/** Semua gambar yang pernah ada di tulisan ini sejak editor dibuka. */
const knownImages = new PluginKey<Set<string>>('knownImages');

function rememberImages(known: Set<string>, doc: EditorNode): Set<string> {
  doc.descendants((node) => {
    if (node.type.name === 'image') known.add(String(node.attrs.src));
  });
  return known;
}

const textOf = ({ content }: Slice) => content.textBetween(0, content.size).trim();

function hasImage({ content }: Slice): boolean {
  let found = false;
  content.descendants((node) => {
    found ||= node.type.name === 'image';
  });
  return found;
}

/** Menerima berkas gambar, membuang gambar luar, dan menjaga gambar terpilih agar tidak tertimpa ketikan. */
const ImageHandling = Extension.create<ImageEvents>({
  name: 'imageHandling',

  addOptions() {
    return ignoreImages;
  },

  addProseMirrorPlugins() {
    const { editor, options } = this;

    /** Memberi tahu penulis. Benar bila tidak ada lagi yang tersisa untuk ditempel. */
    const reportOutside = (state: EditorState, source: DataTransfer | null, slice: Slice) => {
      const known = knownImages.getState(state) ?? new Set();
      if (!cleanPastedHtml(source?.getData('text/html') ?? '', known).dropped) return false;
      options.onOutsideImages();
      return !textOf(slice) && !hasImage(slice);
    };

    return [
      new Plugin<Set<string>>({
        key: knownImages,
        state: {
          init: (_config, state) => rememberImages(new Set(), state.doc),
          apply: (tr, known) => (tr.docChanged ? rememberImages(known, tr.doc) : known),
        },
        props: {
          clipboardParser: new PasteParser(editor.schema, DOMParser.fromSchema(editor.schema).rules),
          transformPastedHTML(html, view) {
            return cleanPastedHtml(html, knownImages.getState(view.state) ?? new Set()).html;
          },
          handleTextInput(view, _from, _to, text) {
            if (!leaveImage(editor)) return false;
            view.dispatch(view.state.tr.insertText(text));
            return true;
          },
          handleKeyDown(_view, event) {
            return event.key === 'Enter' && leaveImage(editor);
          },
          handlePaste(view, event, slice) {
            leaveImage(editor);
            const files = Array.from(event.clipboardData?.files ?? []);
            // Word dan Excel menyertakan foto dari teks yang disalin. Teksnya yang dipakai.
            const isFormatted = event.clipboardData?.types.includes('text/html');
            if (files.length === 0 || (isFormatted && textOf(slice))) {
              return reportOutside(view.state, event.clipboardData, slice);
            }
            options.onFiles(editor, files);
            return true;
          },
          handleDrop(view, event, slice, moved) {
            if (moved) return false;
            const files = Array.from(event.dataTransfer?.files ?? []);
            if (files.length === 0) return reportOutside(view.state, event.dataTransfer, slice);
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
