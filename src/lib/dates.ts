const MONTHS = [
  'Januari',
  'Februari',
  'Maret',
  'April',
  'Mei',
  'Juni',
  'Juli',
  'Agustus',
  'September',
  'Oktober',
  'November',
  'Desember',
];
const DAYS = ['Minggu', 'Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu'];
const HOUR = 3_600_000;

/**
 * Tanggal situs selalu mengikuti WIB, jadi hasil build dan hasil di browser
 * pembaca selalu sama. WIB tidak mengenal jam musim panas, cukup digeser 7 jam.
 */
function inWib(date: Date) {
  const shifted = new Date(date.getTime() + 7 * HOUR);
  const month = MONTHS[shifted.getUTCMonth()] ?? '';
  return {
    weekday: DAYS[shifted.getUTCDay()] ?? '',
    day: shifted.getUTCDate(),
    month,
    shortMonth: month.slice(0, 3),
    year: shifted.getUTCFullYear(),
    dayNumber: Math.floor(shifted.getTime() / (24 * HOUR)),
  };
}

/** 28 Des 2026 */
export function shortDate(iso: string): string {
  const { day, shortMonth, year } = inWib(new Date(iso));
  return `${day} ${shortMonth} ${year}`;
}

/** 28 Desember 2026 */
export function longDate(iso: string): string {
  const { day, month, year } = inWib(new Date(iso));
  return `${day} ${month} ${year}`;
}

/** Senin, 28 Desember 2026 */
export function fullDate(date: Date): string {
  const { weekday, day, month, year } = inWib(date);
  return `${weekday}, ${day} ${month} ${year}`;
}

/** Hari ini, Kemarin, atau tanggal pendek. */
export function relativeDay(iso: string, now = new Date()): string {
  const difference = inWib(now).dayNumber - inWib(new Date(iso)).dayNumber;
  if (difference === 0) return 'Hari ini';
  if (difference === 1) return 'Kemarin';
  return shortDate(iso);
}

/** Waktu simpan terakhir: 15.36 (jam perangkat penulis), kemarin, atau 27 Des 2026. */
export function savedTime(iso: string, now = new Date()): string {
  const day = relativeDay(iso, now);
  if (day === 'Kemarin') return 'kemarin';
  if (day !== 'Hari ini') return day;
  const date = new Date(iso);
  const pad = (value: number) => String(value).padStart(2, '0');
  return `${pad(date.getHours())}.${pad(date.getMinutes())}`;
}
