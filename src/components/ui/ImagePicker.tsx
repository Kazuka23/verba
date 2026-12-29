import { useRef, type ReactNode } from 'react';
import { PICTURE_TYPES } from '../../data';

interface Props {
  className?: string;
  tabIndex?: number;
  /** Benar selama gambar sebelumnya masih diproses. */
  busy: boolean;
  onPick: (file: File) => void;
  children: ReactNode;
}

/** Tombol yang membuka pemilih gambar milik perangkat. */
export function ImagePicker({ className, tabIndex, busy, onPick, children }: Props) {
  const input = useRef<HTMLInputElement>(null);
  return (
    <>
      <button
        type="button"
        className={className}
        tabIndex={tabIndex}
        // Hanya di toolbar editor, yang berpindah tombol dengan panah.
        data-tool={tabIndex === undefined ? undefined : ''}
        disabled={busy}
        onClick={() => input.current?.click()}
      >
        {children}
      </button>
      <input
        ref={input}
        type="file"
        hidden
        accept={PICTURE_TYPES.join(',')}
        onChange={(event) => {
          const file = event.target.files?.[0];
          // Dikosongkan supaya berkas yang sama bisa dipilih lagi.
          event.target.value = '';
          if (file) onPick(file);
        }}
      />
    </>
  );
}
