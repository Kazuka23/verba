import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { DraftSaver, type SaveStatus } from '../../src/components/admin/editor/draft-saver';
import type { ArticleFields, ArticleRecord } from '../../src/data';
import { makeFields } from './helpers';

const PAUSE = 800;
const titled = (title: string) => makeFields({ title });

/** Penyimpanan tiruan: setiap simpanan selesai hanya saat diperintah. */
function setUp(id: string | null = null) {
  const calls: { id: string | null; title: string; finish: () => void; fail: () => void }[] = [];
  const statuses: SaveStatus[] = [];
  const saved: string[] = [];
  const saver = new DraftSaver({
    id,
    save: (currentId, fields: ArticleFields) =>
      new Promise<ArticleRecord>((resolve, reject) => {
        calls.push({
          id: currentId,
          title: fields.title,
          finish: () => resolve({ id: currentId ?? 'baru', author: '', draft: fields, editedAt: '', live: null }),
          fail: () => reject(new Error('penuh')),
        });
      }),
    onSaved: (record) => saved.push(record.draft.title),
    onStatus: (status) => statuses.push(status),
  });
  return { saver, calls, statuses, saved };
}

beforeEach(() => void vi.useFakeTimers());
afterEach(() => void vi.useRealTimers());

describe('autosave', () => {
  it('menyimpan sekali setelah penulis berhenti mengetik', async () => {
    const { saver, calls, statuses, saved } = setUp();
    for (const title of ['H', 'Ha', 'Hal', 'Halo']) {
      saver.change(titled(title));
      await vi.advanceTimersByTimeAsync(PAUSE - 1);
    }
    expect(calls).toHaveLength(0);
    expect(saver.dirty).toBe(true);

    await vi.advanceTimersByTimeAsync(1);
    expect(calls.map((call) => call.title)).toEqual(['Halo']);
    calls[0]?.finish();
    await vi.runAllTimersAsync();
    expect(saved).toEqual(['Halo']);
    expect(saver.dirty).toBe(false);
    expect(statuses.at(-1)).toBe('idle');
  });

  it('membuat satu artikel saja, walau perubahan datang saat simpanan pertama berjalan', async () => {
    const { saver, calls, saved } = setUp();
    saver.change(titled('satu'));
    const done = saver.flush();
    saver.change(titled('dua'));
    saver.change(titled('tiga'));
    await vi.advanceTimersByTimeAsync(PAUSE);
    // Simpanan kedua menunggu yang pertama selesai.
    expect(calls).toHaveLength(1);

    calls[0]?.finish();
    await vi.advanceTimersByTimeAsync(0);
    expect(calls[1]).toMatchObject({ id: 'baru', title: 'tiga' });
    calls[1]?.finish();
    await expect(done).resolves.toBe(true);
    expect(saved).toEqual(['satu', 'tiga']);
    expect(calls).toHaveLength(2);
  });

  it('menahan tulisan yang gagal disimpan, lalu menyimpannya saat dicoba lagi', async () => {
    const { saver, calls, statuses, saved } = setUp('a1');
    saver.change(titled('penting'));
    const first = saver.flush();
    calls[0]?.fail();
    await expect(first).resolves.toBe(false);
    expect(saver.dirty).toBe(true);
    expect(statuses.at(-1)).toBe('failed');

    const second = saver.flush();
    calls[1]?.finish();
    await expect(second).resolves.toBe(true);
    expect(saved).toEqual(['penting']);
    expect(saver.dirty).toBe(false);
  });

  it('memakai versi terbaru bila simpanan lama gagal', async () => {
    const { saver, calls, saved } = setUp('a1');
    saver.change(titled('lama'));
    const first = saver.flush();
    saver.change(titled('baru'));
    calls[0]?.fail();
    await first;
    const second = saver.flush();
    expect(calls[1]?.title).toBe('baru');
    calls[1]?.finish();
    await second;
    expect(saved).toEqual(['baru']);
  });

  it('tidak menyimpan apa pun bila tidak ada perubahan', async () => {
    const { saver, calls } = setUp('a1');
    await expect(saver.flush()).resolves.toBe(true);
    expect(calls).toHaveLength(0);
  });

  it('berhenti menyimpan setelah dibuang', async () => {
    const { saver, calls } = setUp('a1');
    saver.change(titled('batal'));
    await saver.discard();
    await vi.advanceTimersByTimeAsync(PAUSE * 2);
    expect(calls).toHaveLength(0);
    expect(saver.dirty).toBe(false);
  });
});
