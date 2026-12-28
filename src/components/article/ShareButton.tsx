import { useEffect, useState } from 'react';
import button from '../ui/button.module.css';

const IDLE = 'Bagikan';

/** Membuka menu berbagi di ponsel, atau menyalin tautan di perangkat lain. */
export function ShareButton({ title, disabled = false }: { title: string; disabled?: boolean }) {
  const [label, setLabel] = useState(IDLE);

  useEffect(() => {
    if (label === IDLE) return;
    const timer = setTimeout(() => setLabel(IDLE), 2500);
    return () => clearTimeout(timer);
  }, [label]);

  async function share() {
    const url = location.origin + location.pathname;
    if ('share' in navigator) {
      // Galat di sini hampir selalu berarti pembaca menutup menu berbagi.
      await navigator.share({ title, url }).catch(() => undefined);
      return;
    }
    try {
      await (navigator as Navigator).clipboard.writeText(url);
      setLabel('Tautan disalin');
    } catch {
      setLabel('Gagal menyalin');
    }
  }

  return (
    <button
      type="button"
      className={button.button}
      disabled={disabled}
      onClick={() => void share()}
    >
      <span aria-live="polite">{label}</span>
    </button>
  );
}
