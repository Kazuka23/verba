import { getSchema } from '@tiptap/core';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { createExtensions } from '../../src/components/admin/editor/extensions';
import { ArticleContent } from '../../src/components/article/ArticleContent';
import type { ContentNode } from '../../src/data';
import { sampleRecords } from '../../src/data/demo/samples';
import { trimContent } from '../../src/lib/content';

const schema = getSchema(createExtensions());
const render = (doc: ContentNode) => renderToStaticMarkup(<ArticleContent doc={doc} />);

const text = (value: string, ...marks: ContentNode['marks'] & object): ContentNode =>
  marks.length > 0 ? { type: 'text', text: value, marks } : { type: 'text', text: value };
const p = (...content: ContentNode[]): ContentNode => ({ type: 'paragraph', content });
const doc = (...content: ContentNode[]): ContentNode => ({ type: 'doc', content });
const link = (href: string) => ({ type: 'link', attrs: { href } });

/** Memuat setiap bentuk yang bisa dibuat di editor, beserta hasil yang diharapkan. */
const everything: [ContentNode, string][] = [
  [
    p(
      text('biasa '),
      text('tebal', { type: 'bold' }),
      text('miring', { type: 'italic' }),
      { type: 'hardBreak' },
      text('kode', { type: 'code' }),
      text('tautan', link('https://contoh.com'), { type: 'bold' }),
    ),
    '<p>biasa <strong>tebal</strong><em>miring</em><br/><code>kode</code>' +
      '<strong><a href="https://contoh.com" rel="noopener noreferrer">tautan</a></strong></p>',
  ],
  [
    p(
      text('garis', { type: 'underline' }),
      text('coret', { type: 'strike' }),
      text('merah', { type: 'color', attrs: { name: 'red' } }),
      text('stabilo', { type: 'highlight', attrs: { name: 'yellow' } }),
      text('besar', { type: 'size', attrs: { name: 'large' } }),
    ),
    '<p><u>garis</u><s>coret</s><span data-color="red">merah</span>' +
      '<mark data-highlight="yellow">stabilo</mark><span data-size="large">besar</span></p>',
  ],
  [
    { type: 'paragraph', attrs: { align: 'center', spacing: 'loose' }, content: [text('tengah')] },
    '<p data-align="center" data-spacing="loose">tengah</p>',
  ],
  [{ type: 'horizontalRule' }, '<hr/>'],
  [{ type: 'heading', attrs: { level: 2 }, content: [text('Dua')] }, '<h2>Dua</h2>'],
  [{ type: 'heading', attrs: { level: 3 }, content: [text('Tiga')] }, '<h3>Tiga</h3>'],
  [{ type: 'blockquote', content: [p(text('q'))] }, '<blockquote><p>q</p></blockquote>'],
  [
    { type: 'bulletList', content: [{ type: 'listItem', content: [p(text('a'))] }] },
    '<ul><li><p>a</p></li></ul>',
  ],
  [
    {
      type: 'orderedList',
      attrs: { start: 3 },
      content: [{ type: 'listItem', content: [p(text('c'))] }],
    },
    '<ol start="3"><li><p>c</p></li></ol>',
  ],
  [
    { type: 'codeBlock', content: [text('if (a < b)\n  return;')] },
    '<pre tabindex="0"><code>if (a &lt; b)\n  return;</code></pre>',
  ],
  [
    {
      type: 'image',
      attrs: { src: '/contoh/a.webp', alt: 'Alt', width: 16, height: 9, caption: 'Keterangan' },
    },
    '<figure><img src="/contoh/a.webp" alt="Alt" width="16" height="9" loading="lazy" decoding="async"/>' +
      '<figcaption>Keterangan</figcaption></figure>',
  ],
];

function typesIn(node: ContentNode): string[] {
  const marks = (node.marks ?? []).map((mark) => mark.type);
  return [node.type, ...marks, ...(node.content ?? []).flatMap(typesIn)];
}

describe('isi artikel di halaman publik', () => {
  it.each(everything)('menggambar bentuk nomor %#', (node, html) => {
    expect(() => schema.nodeFromJSON(doc(node)).check()).not.toThrow();
    expect(render(doc(node))).toBe(html);
  });

  it('mencakup semua bentuk yang dikenal editor', () => {
    const known = [...Object.keys(schema.nodes), ...Object.keys(schema.marks)];
    const tested = new Set(everything.flatMap(([node]) => typesIn(doc(node))));
    expect([...tested].sort()).toEqual(known.sort());
  });

  it('membuang tautan dan gambar berbahaya, tetapi tetap menampilkan teksnya', () => {
    expect(render(doc(p(text('klik', link('javascript:alert(1)')))))).toBe('<p>klik</p>');
    expect(render(doc({ type: 'image', attrs: { src: 'javascript:alert(1)' } }))).toBe('');
    expect(render(doc(p(text('<img src=x onerror=alert(1)>'))))).toBe(
      '<p>&lt;img src=x onerror=alert(1)&gt;</p>',
    );
  });

  it('membuang nama format yang tidak dikenal', () => {
    const attack = 'red"; background: url(//jahat.example)';
    const marks = ['color', 'size', 'highlight'].map((type) => ({ type, attrs: { name: attack } }));
    const attrs = { align: attack, spacing: attack, font: attack };
    expect(render(doc({ type: 'paragraph', attrs, content: [text('a', ...marks)] }))).toBe(
      '<p><span><span>a</span></span></p>',
    );
  });

  it('tidak menggambar paragraf kosong', () => {
    expect(render(doc(p(), p(text('a')), p(text(' ')), p()))).toBe('<p>a</p>');
  });
});

describe('artikel contoh', () => {
  it.each(sampleRecords().map((record) => [record.id, record.draft.content] as const))(
    '%s tidak berubah saat dibuka di editor',
    (_id, content) => {
      const node = schema.nodeFromJSON(content);
      node.check();
      expect(trimContent(node.toJSON() as ContentNode)).toEqual(content);
    },
  );
});
