import { useEffect, useLayoutEffect, useState, useSyncExternalStore } from 'react';
import { data } from '../data';

/**
 * Halaman publik dibuat saat build. Kalau data di browser sudah berbeda (mode
 * demo pernah dipakai), isinya dimuat ulang dengan pemuat yang sama.
 */
export function useFresh<T>(initial: T, load: (key: string) => Promise<T>, key = ''): T {
  const [state, setState] = useState({ value: initial, settled: false });

  useEffect(() => {
    let active = true;
    const refresh = async () => {
      let value = initial;
      if (data.changedSinceBuild()) {
        // Bila penyimpanan browser bermasalah, isi hasil build tetap layak dibaca.
        value = await load(key).catch(() => initial);
      }
      if (active) setState({ value, settled: true });
    };
    void refresh();
    const stop = data.onChange(() => void refresh());
    return () => {
      active = false;
      stop();
    };
  }, [initial, load, key]);

  // Pasangan skrip di BaseLayout yang menahan isi lama.
  useLayoutEffect(() => {
    if (state.settled) delete document.documentElement.dataset.pending;
  }, [state.settled]);

  return state.value;
}

export function useDocumentTitle(title: string): void {
  useEffect(() => {
    document.title = title;
  }, [title]);
}

const never = () => () => undefined;

/** Nilai yang baru diketahui di browser, misalnya tanggal hari ini. */
export function useClientValue<T extends string | null>(read: () => T, server: T): T {
  return useSyncExternalStore(never, read, () => server);
}
