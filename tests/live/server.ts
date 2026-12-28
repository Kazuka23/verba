/**
 * Tiruan kecil Supabase untuk test: hanya permintaan yang dipakai situs ini.
 * Aturan akses yang asli diuji di supabase/tests/access.sql, bukan di sini.
 */
import { randomUUID } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { createServer, type IncomingMessage, type ServerResponse } from 'node:http';

type Row = Record<string, unknown> & { id: string };

const PICTURE = '11111111-2222-4333-8444-555555555555.webp';
const OPINI = '00000000-0000-4000-8000-000000000001';
const SAINS = '00000000-0000-4000-8000-000000000002';
const FIRST = '00000000-0000-4000-8000-0000000000a1';

interface State {
  categories: Row[];
  drafts: Row[];
  articles: Row[];
  pictures: Map<string, Buffer>;
  tokens: Map<string, 'admin' | 'user'>;
  builds: number;
  hook: boolean;
}

let state = start();

function start(): State {
  const fields = {
    title: 'Artikel pertama',
    slug: 'artikel-pertama',
    summary: 'Ringkasan pertama.',
    category_id: OPINI,
    cover: { src: `/gambar/${PICTURE}`, width: 1600, height: 900, alt: 'Kontur', caption: '' },
    content: {
      type: 'doc',
      content: [{ type: 'paragraph', content: [{ type: 'text', text: 'Isi yang sudah terbit.' }] }],
    },
    headline: false,
    pick: false,
  };
  const time = '2026-12-01T03:00:00+00:00';
  return {
    categories: [
      { id: OPINI, name: 'Opini', slug: 'opini', position: 0 },
      { id: SAINS, name: 'Sains', slug: 'sains', position: 1 },
    ],
    drafts: [{ ...fields, id: FIRST, edited_at: time }],
    articles: [{ ...fields, id: FIRST, published_at: time }],
    pictures: new Map([[PICTURE, readFileSync('public/contoh/gambar-2.webp')]]),
    tokens: new Map(),
    builds: 0,
    hook: true,
  };
}

/** Seperti jsonb: kunci objek diurutkan ulang. */
function jsonb(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(jsonb);
  if (typeof value !== 'object' || value === null) return value;
  return Object.fromEntries(
    Object.entries(value)
      .sort(([a], [b]) => a.length - b.length || a.localeCompare(b))
      .map(([key, item]) => [key, jsonb(item)]),
  );
}

async function bodyOf(request: IncomingMessage): Promise<Buffer> {
  const parts: Buffer[] = [];
  for await (const part of request) parts.push(part as Buffer);
  return Buffer.concat(parts);
}

const withLive = (draft: Row) => ({
  ...draft,
  live: state.articles.find(({ id }) => id === draft.id) ?? null,
});

function send(response: ServerResponse, status: number, value?: unknown) {
  response.writeHead(status, { 'content-type': 'application/json' });
  response.end(value === undefined ? '' : JSON.stringify(value));
}

const denied = { code: '42501', message: 'permission denied' };

async function handle(request: IncomingMessage, response: ServerResponse) {
  const url = new URL(request.url ?? '/', 'http://localhost');
  const { pathname } = url;
  const method = request.method ?? 'GET';
  response.setHeader('access-control-allow-origin', '*');
  response.setHeader('access-control-allow-headers', '*, authorization');
  response.setHeader('access-control-allow-methods', '*');
  response.setHeader('access-control-expose-headers', '*');
  response.setHeader('x-supabase-api-version', '2024-01-01');
  if (method === 'OPTIONS') return send(response, 200);

  const raw = await bodyOf(request);
  const json = () => JSON.parse(raw.toString() || '{}') as Record<string, unknown>;
  const token = request.headers.authorization?.replace('Bearer ', '') ?? '';
  const role = state.tokens.get(token);
  const single = request.headers.accept?.includes('vnd.pgrst.object') ?? false;
  const id = url.searchParams.get('id')?.replace('eq.', '');

  // Pengatur untuk test.
  if (pathname === '/test') {
    const change = json();
    if (change.reset) state = start();
    if (change.expire) state.tokens.clear();
    if ('hook' in change) state.hook = Boolean(change.hook);
    return send(response, 200, { ...state, pictures: [...state.pictures.keys()], tokens: null });
  }

  if (pathname === '/auth/v1/token') {
    const { email, password } = json();
    const who = email === 'admin@verba.test' ? 'admin' : 'user';
    if (password !== 'benar') {
      return send(response, 400, { code: 'invalid_credentials', message: 'Invalid login credentials' });
    }
    const exp = Math.floor(Date.now() / 1000) + 3600;
    const part = (value: unknown) => Buffer.from(JSON.stringify(value)).toString('base64url');
    const access = `${part({ alg: 'HS256' })}.${part({ sub: who, exp, jti: randomUUID() })}.tanda`;
    state.tokens.set(access, who);
    return send(response, 200, {
      access_token: access,
      refresh_token: randomUUID(),
      token_type: 'bearer',
      expires_in: 3600,
      expires_at: exp,
      user: { id: who, email, aud: 'authenticated', app_metadata: {}, user_metadata: {} },
    });
  }
  if (pathname === '/auth/v1/logout') return send(response, 204);

  const picture = pathname.split('/article-images/')[1];
  if (picture && method === 'GET') {
    const file = state.pictures.get(picture);
    response.writeHead(file ? 200 : 404, { 'content-type': 'image/webp' });
    return response.end(file);
  }
  if (picture) {
    if (role !== 'admin') return send(response, 403, denied);
    const type = request.headers['content-type'] ?? '';
    const form = await new Response(new Uint8Array(raw), { headers: { 'content-type': type } }).formData();
    const file = [...form.values()].find((value) => value instanceof Blob);
    if (!file) return send(response, 400, { message: 'Berkas tidak ada' });
    state.pictures.set(picture, Buffer.from(await file.arrayBuffer()));
    return send(response, 200, { Key: picture, Id: randomUUID() });
  }

  if (pathname === '/functions/v1/publish-site') {
    if (role !== 'admin') return send(response, 403, { code: 'not_admin' });
    if (!state.hook) return send(response, 503, { code: 'no_hook' });
    state.builds += 1;
    return send(response, 200, { code: 'started' });
  }

  if (method === 'GET' && pathname === '/rest/v1/categories') return send(response, 200, state.categories);
  if (method === 'GET' && pathname === '/rest/v1/articles') {
    const rows = state.articles.map((row) => ({
      ...row,
      category: state.categories.find((category) => category.id === row.category_id),
    }));
    return send(response, 200, rows);
  }
  if (!role) return send(response, 401, denied);
  if (pathname === '/rest/v1/rpc/is_admin') return send(response, 200, role === 'admin');
  if (role !== 'admin') return send(response, 403, denied);

  if (pathname === '/rest/v1/rpc/publish_article') {
    const { article_id } = json();
    const draft = state.drafts.find((row) => row.id === article_id);
    if (!draft) return send(response, 400, { code: 'P0002', message: 'draft_missing' });
    const before = state.articles.find((row) => row.id === article_id);
    const { edited_at: _, ...fields } = draft;
    state.articles = state.articles.filter((row) => row !== before);
    state.articles.unshift({
      ...fields,
      published_at: before?.published_at ?? new Date().toISOString(),
    });
    return send(response, 204);
  }
  if (pathname === '/rest/v1/articles' && method === 'DELETE') {
    state.articles = state.articles.filter((row) => row.id !== id);
    return send(response, 204);
  }
  if (pathname === '/rest/v1/drafts') {
    if (method === 'DELETE') {
      state.drafts = state.drafts.filter((row) => row.id !== id);
      state.articles = state.articles.filter((row) => row.id !== id);
      return send(response, 204);
    }
    if (method === 'POST' || method === 'PATCH') {
      const old = state.drafts.find((row) => row.id === id);
      if (method === 'PATCH' && !old) return send(response, 406, { code: 'PGRST116', message: '' });
      const saved = {
        ...(jsonb(json()) as Record<string, unknown>),
        id: old?.id ?? randomUUID(),
        edited_at: new Date().toISOString(),
      };
      state.drafts = [...state.drafts.filter((row) => row !== old), saved];
      return send(response, 200, withLive(saved));
    }
    const rows = state.drafts.filter((row) => !id || row.id === id).map(withLive);
    return send(response, 200, single ? rows[0] : rows);
  }
  send(response, 404, { message: `Tidak ditiru: ${method} ${pathname}` });
}

createServer((request, response) => void handle(request, response)).listen(
  Number(process.env.PORT),
);
