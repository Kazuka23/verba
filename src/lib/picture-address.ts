import { data } from '../data';
import { routes } from './routes';

/**
 * Gambar baru masuk ke situs saat build berikutnya. Dashboard tidak bisa
 * menunggu, jadi di sana gambar diambil langsung dari penyimpanannya.
 */
export function pictureAddress(src: string): string {
  const inDashboard =
    typeof location !== 'undefined' && location.pathname.startsWith(routes.admin);
  return inDashboard && data.pictureNow ? data.pictureNow(src) : src;
}
