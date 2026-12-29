import type { Command, Editor } from '@tiptap/core';
import { NodeSelection, TextSelection } from '@tiptap/pm/state';
import type { Picture } from '../../../data';

export type Block =
  | 'paragraph'
  | 'heading'
  | 'subheading'
  | 'quote'
  | 'list'
  | 'numbers'
  | 'code';

/** Bentuk blok di posisi kursor. Paragraf di dalam kutipan dihitung sebagai kutipan. */
export function currentBlock(editor: Editor): Block | null {
  if (editor.isActive('blockquote')) return 'quote';
  if (editor.isActive('bulletList')) return 'list';
  if (editor.isActive('orderedList')) return 'numbers';
  if (editor.isActive('codeBlock')) return 'code';
  if (editor.isActive('heading')) {
    return editor.isActive('heading', { level: 3 }) ? 'subheading' : 'heading';
  }
  if (editor.isActive('paragraph')) return 'paragraph';
  return null;
}

/** Mengubah bentuk blok. Menekan tombol yang sama dua kali kembali ke paragraf. */
export function toggleBlock(editor: Editor, block: Block): void {
  leaveImage(editor);
  const isActive = currentBlock(editor) === block;
  // Selalu mulai dari paragraf, supaya bentuk lama dan baru tidak bertumpuk.
  const chain = editor.chain().focus().setParagraph().clearNodes();
  if (!isActive) {
    if (block === 'heading') chain.setHeading({ level: 2 });
    if (block === 'subheading') chain.setHeading({ level: 3 });
    if (block === 'quote') chain.setBlockquote();
    if (block === 'list') chain.toggleBulletList();
    if (block === 'numbers') chain.toggleOrderedList();
    if (block === 'code') chain.command(joinAsCode);
  }
  chain.run();
}

/** Menaruh gambar setelah paragraf yang sedang ditulis, tanpa memotong kalimatnya. */
export function insertPicture(editor: Editor, picture: Picture): void {
  editor
    .chain()
    .focus()
    .command(({ state, tr }) => {
      const image = state.schema.nodes.image?.create({ ...picture });
      if (!image) return false;
      const { $to } = tr.selection;
      const after = $to.depth > 0 ? $to.after(1) : $to.pos;
      const isEmptyLine = $to.depth === 1 && $to.parent.content.size === 0;
      const from = isEmptyLine ? $to.before(1) : after;
      tr.replaceWith(from, after, image);
      // Terpilih, jadi kolom teks alternatif dan keterangannya langsung muncul.
      tr.setSelection(NodeSelection.create(tr.doc, from));
      return true;
    })
    .scrollIntoView()
    .run();
}

/**
 * Bila sebuah gambar sedang terpilih, pindahkan kursor ke baris kosong di
 * bawahnya. Tanpa ini, huruf berikutnya yang diketik akan menimpa gambar itu.
 */
export function leaveImage(editor: Editor): boolean {
  const { selection, doc } = editor.state;
  if (!(selection instanceof NodeSelection) || selection.node.type.name !== 'image') return false;
  const next = doc.nodeAt(selection.to);
  const chain = editor.chain();
  if (next?.type.name !== 'paragraph' || next.content.size > 0) {
    chain.insertContentAt(selection.to, { type: 'paragraph' });
  }
  return chain.setTextSelection(selection.to + 1).run();
}

/** Beberapa baris yang dipilih menjadi satu blok kode, bukan satu blok per baris. */
const joinAsCode: Command = ({ state, tr, commands }) => {
  const { $from, $to } = state.selection;
  const range = $from.blockRange($to);
  const type = state.schema.nodes.codeBlock;
  if (!range || !type) return false;

  for (let index = range.startIndex; index < range.endIndex; index += 1) {
    // Ada gambar di antaranya. Jangan digabung, nanti gambarnya hilang.
    if (!range.parent.child(index).isTextblock) return commands.setCodeBlock();
  }

  const code = tr.doc.textBetween(range.start, range.end, '\n', '\n');
  tr.replaceWith(range.start, range.end, type.create(null, code ? state.schema.text(code) : null));
  tr.setSelection(TextSelection.create(tr.doc, range.start + 1 + code.length));
  return true;
};
