import styles from './SiteUpdateNotice.module.css';
import { updateSite, useSiteUpdate } from './site-update';

/** Pembaca baru melihat perubahan setelah situs dibangun ulang. */
export function SiteUpdateNotice() {
  const update = useSiteUpdate();
  return (
    <div aria-live="polite">
      {update.kind === 'building' && (
        <p className={styles.notice}>
          Situs sedang diperbarui. Perubahannya terlihat oleh pembaca dalam beberapa menit.
        </p>
      )}
      {update.kind === 'failed' && (
        <p className={`${styles.notice} ${styles.failed}`}>
          <span>Perubahan sudah tersimpan, tetapi situs belum diperbarui. {update.reason}</span>
          <button type="button" onClick={() => void updateSite()}>
            Coba lagi
          </button>
        </p>
      )}
    </div>
  );
}
