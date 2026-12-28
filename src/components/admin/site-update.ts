import { useSyncExternalStore } from 'react';
import { data } from '../../data';
import { errorMessage } from './use-loaded';

export type SiteUpdate =
  | { kind: 'none' }
  | { kind: 'building'; since: number }
  | { kind: 'failed'; reason: string };

/** Disimpan, karena menghapus artikel langsung membuka halaman lain. */
const KEY = 'verba:situs';
/** Build biasanya jauh lebih cepat. Setelah ini pemberitahuannya tidak berguna lagi. */
const BUILD_TIME = 5 * 60 * 1000;
const NONE: SiteUpdate = { kind: 'none' };

const listeners = new Set<() => void>();
let current: SiteUpdate | null = null;

function read(): SiteUpdate {
  current ??= load();
  if (current.kind === 'building' && Date.now() - current.since > BUILD_TIME) current = NONE;
  return current;
}

function load(): SiteUpdate {
  try {
    return (JSON.parse(localStorage.getItem(KEY) ?? 'null') as SiteUpdate | null) ?? NONE;
  } catch {
    return NONE;
  }
}

function set(next: SiteUpdate): void {
  current = next;
  try {
    localStorage.setItem(KEY, JSON.stringify(next));
  } catch {
    // Pemberitahuan tetap tampil selama halaman ini terbuka.
  }
  listeners.forEach((listener) => listener());
}

/**
 * Dipanggil setelah sesuatu yang dilihat pembaca berubah. Tidak pernah gagal:
 * perubahannya sendiri sudah tersimpan, jadi masalahnya cukup diberitahukan.
 */
export async function updateSite(): Promise<void> {
  if (!data.updateSite) return;
  set({ kind: 'building', since: Date.now() });
  try {
    await data.updateSite();
  } catch (error) {
    set({ kind: 'failed', reason: errorMessage(error) });
  }
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  const timer = setInterval(listener, 30_000);
  return () => {
    listeners.delete(listener);
    clearInterval(timer);
  };
}

export const useSiteUpdate = (): SiteUpdate => useSyncExternalStore(subscribe, read, () => NONE);
