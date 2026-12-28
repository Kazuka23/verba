import { createHash } from 'node:crypto';
import { readdir, readFile, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import type { AstroIntegration } from 'astro';
import { apiUrl } from './published-pictures';
import { defaultTreeAdapter as tree, parse, type DefaultTreeAdapterTypes } from 'parse5';

/** Cloudflare Pages mengabaikan baris yang lebih panjang dari ini. */
const MAX_LINE = 2000;

/**
 * Mengisi hash skrip dan gaya inline ke `dist/_headers`. Hash dihitung dari HTML
 * yang baru saja dibuat, jadi selalu cocok dengan isi halaman.
 */
export function cspHashes(): AstroIntegration {
  return {
    name: 'csp-hashes',
    hooks: {
      'astro:build:done': async ({ dir, logger }) => {
        const folder = fileURLToPath(dir);
        const files = await readdir(folder, { recursive: true });
        const pages = await Promise.all(
          files
            .filter((file) => file.endsWith('.html'))
            .map((file) => readFile(join(folder, file), 'utf8')),
        );
        const headers = join(folder, '_headers');
        await writeFile(headers, fillHashes(await readFile(headers, 'utf8'), pages));
        logger.info(`Hash CSP dihitung dari ${pages.length} halaman`);
      },
    },
  };
}

export function fillHashes(template: string, pages: string[]): string {
  const scripts = new Set<string>();
  const styles = new Set<string>();
  for (const page of pages) collect(parse(page), scripts, styles);

  const withApi = template.replaceAll('{{API}}', apiUrl());
  const filled = fill(fill(withApi, '{{SCRIPT_HASHES}}', scripts), '{{STYLE_HASHES}}', styles);
  if (filled.split('\n').some((line) => line.length > MAX_LINE)) {
    throw new Error(`Ada baris di _headers yang melebihi ${MAX_LINE} huruf. Cloudflare akan mengabaikannya.`);
  }
  return filled;
}

function fill(template: string, marker: string, hashes: Set<string>): string {
  if (!template.includes(marker)) throw new Error(`Penanda ${marker} tidak ada di public/_headers.`);
  return template.replace(marker, [...hashes].sort().join(' '));
}

function collect(node: DefaultTreeAdapterTypes.Node, scripts: Set<string>, styles: Set<string>) {
  if (tree.isElementNode(node)) {
    const text = node.childNodes.map((child) => (tree.isTextNode(child) ? child.value : '')).join('');
    if (node.tagName === 'style') styles.add(hash(text));
    if (node.tagName === 'script' && !node.attrs.some(({ name }) => name === 'src')) {
      scripts.add(hash(text));
    }
  }
  if ('childNodes' in node) node.childNodes.forEach((child) => collect(child, scripts, styles));
}

const hash = (text: string) => `'sha256-${createHash('sha256').update(text).digest('base64')}'`;
