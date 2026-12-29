import styles from './Icon.module.css';

const shapes = {
  search: (
    <>
      <circle cx="11" cy="11" r="7" />
      <path d="m20 20-4-4" />
    </>
  ),
  moon: <path d="M20 14.5A8.5 8.5 0 0 1 9.5 4 8.5 8.5 0 1 0 20 14.5Z" />,
  undo: <path d="m9 14-5-5 5-5M4 9h10.5a5.5 5.5 0 0 1 0 11H11" />,
  redo: <path d="m15 14 5-5-5-5M20 9H9.5a5.5 5.5 0 0 0 0 11H13" />,
  left: <path d="M4 6h16M4 10h10M4 14h16M4 18h10" />,
  center: <path d="M4 6h16M7 10h10M4 14h16M7 18h10" />,
  right: <path d="M4 6h16M10 10h10M4 14h16M10 18h10" />,
  justify: <path d="M4 6h16M4 10h16M4 14h16M4 18h16" />,
  spacing: <path d="M12 6h9M12 12h9M12 18h9M5 5v14M2.5 7.5 5 5l2.5 2.500M2.5 16.5 5 19l2.5-2.5" />,
  size: <path d="M3 19 9 5l6 14M5.2 14h7.600M15 19l3-7 3 7M16 17h4" />,
  marker: <path d="m9 14 8.5-9 3 3-9 8.5-4 1zM4 21h16" />,
  list: <path d="M9 6h12M9 12h12M9 18h12M4 6h.01M4 12h.01M4 18h.01" />,
  numbers: <path d="M10 6h11M10 12h11M10 18h11M3.5 4.5 5 4v5M3.5 14.500c0-1.5 3-1.5 3 .2 0 1.3-3 2.3-3 4.300h3" />,
  divider: <path d="M3 12h18M7 6h10M7 18h10" />,
  code: <path d="m8 7-5 5 5 5M16 7l5 5-5 5" />,
  trash: <path d="M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3" />,
};

/** Hiasan saja. Nama tombol tetap ditulis lewat aria-label. */
export function Icon({ name }: { name: keyof typeof shapes }) {
  return (
    <svg className={styles.icon} viewBox="0 0 24 24" aria-hidden="true">
      {shapes[name]}
    </svg>
  );
}
