import type { ShellData } from '../../lib/page-data';
import { routes } from '../../lib/routes';
import button from '../ui/button.module.css';
import { PageMessage } from './PageMessage';
import { SiteLayout } from './SiteLayout';

export function MissingScreen({ page }: { page: ShellData }) {
  return (
    <SiteLayout categories={page.categories} current={null}>
      <PageMessage
        title="Halaman tidak ditemukan"
        actions={
          <>
            <a className={button.main} href={routes.home}>
              Ke halaman depan
            </a>
            <a className={button.button} href={routes.search}>
              Cari artikel
            </a>
          </>
        }
      >
        Alamatnya mungkin salah ketik, atau artikelnya sudah ditarik.
      </PageMessage>
    </SiteLayout>
  );
}
