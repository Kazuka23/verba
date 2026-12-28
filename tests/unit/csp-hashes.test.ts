import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { fillHashes } from '../../csp-hashes';

const template = readFileSync('public/_headers', 'utf8');
const sha = (text: string) => `'sha256-${createHash('sha256').update(text).digest('base64')}'`;

describe('header keamanan', () => {
  it('mengisi hash skrip dan gaya inline, masing-masing satu kali', () => {
    const page =
      '<head><style>a{}</style><script data-x="a>b">if (1 < 2) a();\nb()</script><script src="/a.js"></script></head>';
    const filled = fillHashes(template, [page, page, '<script>lain()</script>']);
    const scripts = [sha('if (1 < 2) a();\nb()'), sha('lain()')].sort().join(' ');
    expect(filled).toContain(`script-src 'self' ${scripts};`);
    expect(filled).toContain(`style-src 'self' ${sha('a{}')};`);
    expect(filled).not.toContain('{{');
  });

  it('menggagalkan build bila hash tidak bisa dipasang', () => {
    expect(() => fillHashes('/*\n  X-Frame-Options: DENY\n', [])).toThrow('SCRIPT_HASHES');
    const many = Array.from({ length: 50 }, (_, index) => `<script>${index}</script>`);
    expect(() => fillHashes(template, many)).toThrow('2000');
  });

  it('tidak pernah mengizinkan skrip atau gaya sembarangan', () => {
    expect(template).not.toMatch(/unsafe-|\*;|https?:/);
  });
});
