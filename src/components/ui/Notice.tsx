import type { ReactNode } from 'react';
import styles from './Notice.module.css';

/** Pita di paling atas halaman. */
export function Notice({ children }: { children: ReactNode }) {
  return (
    <aside className={styles.notice} aria-label="Pemberitahuan">
      <p>{children}</p>
    </aside>
  );
}
