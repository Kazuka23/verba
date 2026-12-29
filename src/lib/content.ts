import type { ContentNode } from '../data';
import { safeImageSource } from './safe-url';

const INLINE = new Set(['text', 'hardBreak']);

/** Teks polos dari isi artikel, untuk pencarian. */
export function contentToText(node: ContentNode): string {
  if (node.type === 'text') return node.text ?? '';
  if (node.type === 'hardBreak') return ' ';
  const parts = (node.content ?? []).map(contentToText);
  const inline = (node.content ?? []).every((child) => INLINE.has(child.type));
  return parts.join(inline ? '' : ' ').trim();
}

/** Kecepatan membaca santai, dalam kata per menit. */
const WORDS_PER_MINUTE = 200;

/** Perkiraan lama membaca, paling sedikit satu menit. */
export function readingMinutes(doc: ContentNode): number {
  const words = contentToText(doc).split(/\s+/).filter(Boolean).length;
  return Math.max(1, Math.round(words / WORDS_PER_MINUTE));
}

/** Benar bila belum ada teks maupun gambar. */
export function isEmptyContent(node: ContentNode): boolean {
  if (node.type === 'image') return false;
  if (node.text?.trim()) return false;
  return (node.content ?? []).every(isEmptyContent);
}

/** Benar bila ada gambar yang bukan dari situs ini dan bukan hasil unggahan. */
export function hasOutsideImage(node: ContentNode): boolean {
  if (node.type === 'image' && !safeImageSource(node.attrs?.src)) return true;
  return (node.content ?? []).some(hasOutsideImage);
}

const FORMATS = ['align', 'spacing', 'font'];

/** Format yang tidak dipakai tidak ikut disimpan, jadi artikel polos tetap polos. */
export function dropUnusedFormats(node: ContentNode): ContentNode {
  const { attrs, content, ...rest } = node;
  const kept = Object.entries(attrs ?? {}).filter(
    ([name, value]) => value !== null || !FORMATS.includes(name),
  );
  return {
    ...rest,
    ...(kept.length > 0 && { attrs: Object.fromEntries(kept) }),
    ...(content && { content: content.map(dropUnusedFormats) }),
  };
}

/** Membuang paragraf kosong di akhir, yang ditambahkan editor sebagai tempat kursor. */
export function trimContent(raw: ContentNode): ContentNode {
  const doc = dropUnusedFormats(raw);
  const blocks = [...(doc.content ?? [])];
  while (blocks.length > 0) {
    const last = blocks[blocks.length - 1];
    if (last?.type !== 'paragraph' || !isEmptyContent(last)) break;
    blocks.pop();
  }
  return { ...doc, content: blocks };
}

export const emptyContent: ContentNode = { type: 'doc', content: [] };
