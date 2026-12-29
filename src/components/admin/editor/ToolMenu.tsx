import { useEffect, useId, useRef, useState, type KeyboardEvent, type ReactNode } from 'react';
import type { Option } from '../../../lib/formats';
import styles from './Toolbar.module.css';

interface Props {
  label: string;
  sign: ReactNode;
  options: Option[];
  value: string;
  onPick: (value: string) => void;
  tabIndex: number;
  /** Contoh kecil di samping nama pilihan, misalnya kotak warna. */
  sample?: 'color' | 'highlight' | 'size' | 'font';
}

/** Tombol toolbar yang membuka daftar pilihan. */
export function ToolMenu({ label, sign, options, value, onPick, tabIndex, sample }: Props) {
  const [isOpen, setIsOpen] = useState(false);
  const root = useRef<HTMLDivElement>(null);
  const button = useRef<HTMLButtonElement>(null);
  const menuId = useId();

  useEffect(() => {
    if (!isOpen) return;
    root.current?.querySelector<HTMLElement>('[aria-checked="true"]')?.focus();
    const closeOutside = (event: PointerEvent) => {
      if (!root.current?.contains(event.target as Node)) setIsOpen(false);
    };
    // Escape harus menutup daftar di mana pun fokusnya sedang berada.
    const closeByKey = (event: globalThis.KeyboardEvent) => {
      if (event.key !== 'Escape') return;
      event.preventDefault();
      setIsOpen(false);
      button.current?.focus();
    };
    document.addEventListener('pointerdown', closeOutside);
    document.addEventListener('keydown', closeByKey, true);
    return () => {
      document.removeEventListener('pointerdown', closeOutside);
      document.removeEventListener('keydown', closeByKey, true);
    };
  }, [isOpen]);

  function handleKeys(event: KeyboardEvent<HTMLDivElement>) {
    // Panah di dalam daftar memilih di dalam daftar, bukan berpindah tombol toolbar.
    event.stopPropagation();
    if (event.key === 'Tab') {
      setIsOpen(false);
      button.current?.focus();
      return;
    }
    const items = Array.from(event.currentTarget.querySelectorAll('button'));
    const index = items.findIndex((item) => item === document.activeElement);
    const target = {
      ArrowDown: index + 1,
      ArrowUp: index - 1,
      Home: 0,
      End: items.length - 1,
    }[event.key];
    if (target === undefined) return;
    event.preventDefault();
    items[(target + items.length) % items.length]?.focus();
  }

  return (
    <div ref={root} className={styles.menuRoot}>
      <button
        ref={button}
        type="button"
        data-tool
        className={styles.opener}
        tabIndex={tabIndex}
        aria-label={label}
        title={label}
        aria-haspopup="menu"
        aria-expanded={isOpen}
        aria-controls={isOpen ? menuId : undefined}
        data-changed={value !== '' || undefined}
        onClick={() => setIsOpen(!isOpen)}
      >
        {sign}
      </button>
      {isOpen && (
        <div
          id={menuId}
          className={styles.menu}
          role="menu"
          aria-label={label}
          tabIndex={-1}
          onKeyDown={handleKeys}
        >
          {options.map((option) => (
            <button
              key={option.value}
              type="button"
              role="menuitemradio"
              tabIndex={-1}
              aria-checked={option.value === value}
              onClick={() => {
                setIsOpen(false);
                onPick(option.value);
              }}
            >
              {sample && (
                <span
                  className={styles.sample}
                  aria-hidden="true"
                  {...{ [`data-${sample}`]: option.value || undefined }}
                >
                  Aa
                </span>
              )}
              {option.label}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
