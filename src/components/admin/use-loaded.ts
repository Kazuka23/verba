import { useCallback, useEffect, useState } from 'react';
import { data, DataError } from '../../data';

export function errorMessage(error: unknown): string {
  if (error instanceof DataError) return error.message;
  console.error(error);
  // Jangan menyarankan muat ulang: di editor bisa ada tulisan yang belum tersimpan.
  return 'Ada yang tidak beres. Coba lagi sebentar lagi.';
}

/** Memuat data dashboard, dan memuatnya lagi bila tab lain mengubahnya. */
export function useLoaded<T>(load: () => Promise<T>) {
  const [state, setState] = useState<{ value: T | null; error: string | null }>({
    value: null,
    error: null,
  });

  const reload = useCallback(async () => {
    try {
      const value = await load();
      setState({ value, error: null });
    } catch (error) {
      setState((previous) => ({ ...previous, error: errorMessage(error) }));
    }
  }, [load]);

  useEffect(() => {
    void reload();
    return data.onChange(() => void reload());
  }, [reload]);

  return { ...state, reload };
}
