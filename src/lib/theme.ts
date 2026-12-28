export const THEME_KEY = 'verba:tema';

/** Membalik tema yang sedang tampil dan mengingat pilihannya. */
export function toggleTheme(): void {
  const root = document.documentElement;
  const isDark = root.dataset.theme
    ? root.dataset.theme === 'dark'
    : matchMedia('(prefers-color-scheme: dark)').matches;
  const next = isDark ? 'light' : 'dark';
  root.dataset.theme = next;
  try {
    localStorage.setItem(THEME_KEY, next);
  } catch {
    // Tanpa penyimpanan, pilihan tema berlaku sampai halaman ditutup.
  }
}
