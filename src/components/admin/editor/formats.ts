import { Extension, Mark, type Editor } from '@tiptap/core';
import { Document } from '@tiptap/extension-document';
import {
  ALIGNMENTS,
  COLORS,
  HIGHLIGHTS,
  knownValue,
  SIZES,
  SPACINGS,
  type Option,
} from '../../../lib/formats';

type StyleName = 'color' | 'highlight' | 'size';

/** Format huruf yang punya beberapa pilihan. Hanya nama pilihannya yang disimpan. */
function styleMark(name: StyleName, tag: 'span' | 'mark', options: Option[]) {
  const attribute = `data-${name}`;
  return Mark.create({
    name,
    addAttributes() {
      return {
        name: {
          default: null,
          parseHTML: (element) => knownValue(options, element.getAttribute(attribute)) ?? null,
          renderHTML: (attributes) => ({ [attribute]: attributes.name as string }),
        },
      };
    },
    parseHTML() {
      return options
        .filter(({ value }) => value !== '')
        .map(({ value }) => ({ tag: `${tag}[${attribute}="${value}"]` }));
    },
    renderHTML({ HTMLAttributes }) {
      return [tag, HTMLAttributes, 0];
    },
  });
}

const blockAttribute = (name: string, options: Option[]) => ({
  default: null,
  parseHTML: (element: HTMLElement) => knownValue(options, element.getAttribute(`data-${name}`)) ?? null,
  renderHTML: (attributes: Record<string, unknown>) =>
    attributes[name] ? { [`data-${name}`]: attributes[name] } : {},
});

/** Rata teks dan jarak baris. */
const BlockFormats = Extension.create({
  name: 'blockFormats',
  addGlobalAttributes() {
    return [
      {
        types: ['paragraph', 'heading'],
        attributes: {
          align: blockAttribute('align', ALIGNMENTS),
          spacing: blockAttribute('spacing', SPACINGS),
        },
      },
    ];
  },
});

/** Pilihan huruf berlaku untuk seluruh artikel, jadi disimpan di akarnya. */
const ArticleDocument = Document.extend({
  addAttributes() {
    return { font: { default: null, rendered: false } };
  },
});

export const formatExtensions = [
  ArticleDocument,
  BlockFormats,
  styleMark('color', 'span', COLORS),
  styleMark('highlight', 'mark', HIGHLIGHTS),
  styleMark('size', 'span', SIZES),
];

export const currentStyle = (editor: Editor, name: StyleName) =>
  (editor.getAttributes(name).name as string | null) ?? '';

export function setStyle(editor: Editor, name: StyleName, value: string): void {
  const chain = editor.chain().focus();
  (value ? chain.setMark(name, { name: value }) : chain.unsetMark(name)).run();
}

export function currentBlockFormat(editor: Editor, name: 'align' | 'spacing'): string {
  const type = editor.isActive('heading') ? 'heading' : 'paragraph';
  return (editor.getAttributes(type)[name] as string | null) ?? '';
}

export function setBlockFormat(editor: Editor, name: 'align' | 'spacing', value: string): void {
  const attributes = { [name]: value || null };
  editor
    .chain()
    .focus()
    .updateAttributes('paragraph', attributes)
    .updateAttributes('heading', attributes)
    .run();
}

export const currentFont = (editor: Editor) =>
  (editor.state.doc.attrs.font as string | null) ?? '';

export function setFont(editor: Editor, value: string): void {
  editor
    .chain()
    .focus()
    .command(({ tr }) => {
      tr.setDocAttribute('font', value || null);
      return true;
    })
    .run();
}
