import { DOMParser as EditorParser, type ParseOptions } from '@tiptap/pm/model';
import { safeImageSource } from '../../../lib/safe-url';

const SAVED_STYLE = 'data-gaya-tempelan';

/**
 * Menyiapkan HTML yang ditempel sebelum dibaca editor: gambar luar dibuang,
 * teksnya dipertahankan. `known` berisi gambar yang sudah pernah ada di tulisan
 * ini, supaya gambar unggahan tetap bisa dipotong lalu ditempel di tempat lain.
 */
export function cleanPastedHtml(html: string, known: ReadonlySet<string>) {
  // Dokumen dari DOMParser tidak memuat gambar dan tidak menjalankan skrip.
  const page = new DOMParser().parseFromString(html, 'text/html');
  const images = page.querySelectorAll('img');
  const styled = page.querySelectorAll('[style]');
  if (images.length === 0 && styled.length === 0) return { html, dropped: false };

  let dropped = false;
  for (const image of images) {
    const src = safeImageSource(withoutOwnOrigin(image.getAttribute('src') ?? ''));
    if (src && (src.startsWith('/') || known.has(src))) {
      image.setAttribute('src', src);
    } else {
      image.remove();
      dropped = true;
    }
  }
  for (const element of styled) {
    element.setAttribute(SAVED_STYLE, element.getAttribute('style') ?? '');
    element.removeAttribute('style');
  }
  return { html: page.body.innerHTML, dropped };
}

/**
 * Google Docs menandai tebal dan miring hanya lewat atribut style, dan CSP
 * memblokir atribut itu. Gayanya dipasang lagi lewat kode, yang diizinkan CSP,
 * tepat sebelum editor membacanya.
 */
export class PasteParser extends EditorParser {
  override parseSlice(dom: Node, options?: ParseOptions) {
    if (dom instanceof HTMLElement) {
      for (const element of dom.querySelectorAll<HTMLElement>(`[${SAVED_STYLE}]`)) {
        element.style.cssText = element.getAttribute(SAVED_STYLE) ?? '';
      }
    }
    return super.parseSlice(dom, options);
  }
}

/** Gambar yang disalin dari halaman situs ini membawa alamat lengkapnya. */
function withoutOwnOrigin(src: string): string {
  return src.startsWith(`${location.origin}/`) ? src.slice(location.origin.length) : src;
}
