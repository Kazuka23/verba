import { useEffect } from 'react';
import type { DraftSaver } from './draft-saver';

/** Menjaga agar tulisan tidak hilang saat penulis pindah halaman atau menutup tab. */
export function useLeaveGuard(saver: DraftSaver): void {
  useEffect(() => {
    // Tautan di dashboard: simpan dulu, baru pindah.
    const onClick = (event: MouseEvent) => {
      const link = event.target instanceof Element ? event.target.closest('a') : null;
      const opensHere =
        event.button === 0 && !event.metaKey && !event.ctrlKey && !event.shiftKey && !event.altKey;
      if (!saver.dirty || !link?.href || !opensHere || event.defaultPrevented) return;
      if (link.closest('[contenteditable]')) return;
      event.preventDefault();
      // Bila gagal disimpan, onBeforeUnload di bawah yang bertanya kepada penulis.
      void saver.flush().then(() => location.assign(link.href));
    };
    // Tab ditutup atau dimuat ulang: browser menampilkan peringatannya sendiri.
    const onBeforeUnload = (event: BeforeUnloadEvent) => {
      if (!saver.dirty) return;
      void saver.flush();
      event.preventDefault();
    };
    // Di ponsel, pindah aplikasi bisa berarti tab langsung ditutup.
    const onVisibilityChange = () => {
      if (document.visibilityState === 'hidden') void saver.flush();
    };

    document.addEventListener('click', onClick);
    document.addEventListener('visibilitychange', onVisibilityChange);
    window.addEventListener('beforeunload', onBeforeUnload);
    return () => {
      document.removeEventListener('click', onClick);
      document.removeEventListener('visibilitychange', onVisibilityChange);
      window.removeEventListener('beforeunload', onBeforeUnload);
    };
  }, [saver]);
}
