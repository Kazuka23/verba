import type { ReactNode } from 'react';
import styles from './page.module.css';

interface Props {
  title: string;
  children: ReactNode;
  actions?: ReactNode;
}

/** Halaman yang isinya hanya sebuah pesan, misalnya 404 atau situs tanpa artikel. */
export function PageMessage({ title, children, actions }: Props) {
  return (
    <section className={styles.page}>
      <h1>{title}</h1>
      <p className={styles.intro}>{children}</p>
      {actions && <div className={styles.actions}>{actions}</div>}
    </section>
  );
}
