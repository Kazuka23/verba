import { Fragment, type ReactNode } from 'react';
import type { ContentMark, ContentNode } from '../../data';
import { isEmptyContent } from '../../lib/content';
import { ALIGNMENTS, COLORS, HIGHLIGHTS, knownValue, SIZES, SPACINGS } from '../../lib/formats';
import { pictureAddress } from '../../lib/picture-address';
import { safeImageSource, safeLink } from '../../lib/safe-url';

/**
 * Mengubah JSON editor menjadi elemen React. Tidak ada HTML mentah yang
 * dimasukkan ke halaman, jadi isi artikel tidak bisa menyisipkan skrip.
 */
export function ArticleContent({ doc }: { doc: ContentNode }) {
  return <>{renderChildren(doc)}</>;
}

function renderChildren(node: ContentNode): ReactNode {
  return node.content?.map((child, index) => (
    <Fragment key={index}>{renderNode(child)}</Fragment>
  ));
}

/** Rata teks dan jarak baris. Nilai yang tidak dikenal tidak pernah ditulis. */
const blockFormat = ({ attrs }: ContentNode) => ({
  'data-align': knownValue(ALIGNMENTS, attrs?.align),
  'data-spacing': knownValue(SPACINGS, attrs?.spacing),
});

function renderNode(node: ContentNode): ReactNode {
  switch (node.type) {
    case 'text':
      return (node.marks ?? []).reduce<ReactNode>(applyMark, node.text ?? '');
    case 'paragraph':
      return isEmptyContent(node) ? null : <p {...blockFormat(node)}>{renderChildren(node)}</p>;
    case 'heading':
      return node.attrs?.level === 3 ? (
        <h3 {...blockFormat(node)}>{renderChildren(node)}</h3>
      ) : (
        <h2 {...blockFormat(node)}>{renderChildren(node)}</h2>
      );
    case 'blockquote':
      return <blockquote>{renderChildren(node)}</blockquote>;
    case 'bulletList':
      return <ul>{renderChildren(node)}</ul>;
    case 'orderedList':
      return <ol start={Number(node.attrs?.start ?? 1)}>{renderChildren(node)}</ol>;
    case 'listItem':
      return <li>{renderChildren(node)}</li>;
    case 'codeBlock':
      return (
        // Kode panjang digeser mendatar, jadi harus bisa dijangkau keyboard.
        // eslint-disable-next-line jsx-a11y-x/no-noninteractive-tabindex
        <pre tabIndex={0}>
          <code>{renderChildren(node)}</code>
        </pre>
      );
    case 'horizontalRule':
      return <hr />;
    case 'hardBreak':
      return <br />;
    case 'image':
      return <ContentImage attrs={node.attrs ?? {}} />;
    default:
      return renderChildren(node);
  }
}

function applyMark(children: ReactNode, mark: ContentMark): ReactNode {
  switch (mark.type) {
    case 'bold':
      return <strong>{children}</strong>;
    case 'italic':
      return <em>{children}</em>;
    case 'underline':
      return <u>{children}</u>;
    case 'strike':
      return <s>{children}</s>;
    case 'color':
      return <span data-color={knownValue(COLORS, mark.attrs?.name)}>{children}</span>;
    case 'size':
      return <span data-size={knownValue(SIZES, mark.attrs?.name)}>{children}</span>;
    case 'highlight': {
      const name = knownValue(HIGHLIGHTS, mark.attrs?.name);
      return name ? <mark data-highlight={name}>{children}</mark> : children;
    }
    case 'code':
      return <code>{children}</code>;
    case 'link': {
      const href = safeLink(mark.attrs?.href);
      return href ? (
        <a href={href} rel="noopener noreferrer">
          {children}
        </a>
      ) : (
        children
      );
    }
    default:
      return children;
  }
}

function ContentImage({ attrs }: { attrs: Record<string, unknown> }) {
  const src = safeImageSource(attrs.src);
  if (!src) return null;
  const caption = typeof attrs.caption === 'string' ? attrs.caption.trim() : '';
  return (
    <figure>
      <img
        src={pictureAddress(src)}
        alt={typeof attrs.alt === 'string' ? attrs.alt : ''}
        width={Number(attrs.width) || undefined}
        height={Number(attrs.height) || undefined}
        loading="lazy"
        decoding="async"
      />
      {caption && <figcaption>{caption}</figcaption>}
    </figure>
  );
}
