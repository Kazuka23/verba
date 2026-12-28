const MAX_LENGTH = 70;

/** Mengubah judul menjadi alamat: "Belajar C++ & Go" menjadi "belajar-cpp-dan-go". */
export function slugify(text: string): string {
  const slug = text
    .toLowerCase()
    .replace(/c\+\+/g, 'cpp')
    .replace(/c#/g, 'csharp')
    .replace(/&/g, ' dan ')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/['’]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');

  if (slug.length <= MAX_LENGTH) return slug;
  // Potong di batas kata supaya alamat tidak berakhir dengan kata terpenggal.
  const cut = slug.slice(0, MAX_LENGTH + 1);
  return cut.slice(0, Math.max(cut.lastIndexOf('-'), 0) || MAX_LENGTH);
}

/** Menambah akhiran angka bila alamat sudah dipakai. */
export function uniqueSlug(base: string, taken: Iterable<string>): string {
  const used = new Set(taken);
  if (!base || !used.has(base)) return base;
  let number = 2;
  while (used.has(`${base}-${number}`)) number += 1;
  return `${base}-${number}`;
}
