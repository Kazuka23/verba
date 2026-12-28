import type { ArticleFields, ArticleRecord } from '../../../data';

export type SaveStatus = 'idle' | 'saving' | 'failed';

interface Options {
  /** null untuk artikel yang belum pernah disimpan. */
  id: string | null;
  save: (id: string | null, fields: ArticleFields) => Promise<ArticleRecord>;
  onSaved: (record: ArticleRecord) => void;
  onStatus: (status: SaveStatus, error?: unknown) => void;
}

const PAUSE = 800;

/**
 * Autosave. Menyimpan setelah penulis berhenti sejenak, satu per satu, dan
 * selalu memakai versi terbaru. Berdiri di luar React supaya mudah diuji.
 */
export class DraftSaver {
  private waiting: ArticleFields | null = null;
  private running: Promise<boolean> | null = null;
  private timer: ReturnType<typeof setTimeout> | undefined;
  id: string | null;

  constructor(private readonly options: Options) {
    this.id = options.id;
  }

  /** Benar bila masih ada yang belum tersimpan. */
  get dirty(): boolean {
    return this.waiting !== null || this.running !== null;
  }

  change(fields: ArticleFields): void {
    this.waiting = fields;
    this.options.onStatus('saving');
    clearTimeout(this.timer);
    this.timer = setTimeout(() => void this.flush(), PAUSE);
  }

  /** Menyimpan sekarang juga. Hasilnya benar bila semuanya tersimpan. */
  flush(): Promise<boolean> {
    clearTimeout(this.timer);
    this.running ??= this.saveWaiting().finally(() => {
      this.running = null;
    });
    return this.running;
  }

  /** Membuang yang belum tersimpan, dipakai sebelum artikel dihapus. */
  async discard(): Promise<void> {
    clearTimeout(this.timer);
    this.waiting = null;
    await this.running;
    this.waiting = null;
  }

  private async saveWaiting(): Promise<boolean> {
    while (this.waiting) {
      const fields = this.waiting;
      this.waiting = null;
      try {
        const record = await this.options.save(this.id, fields);
        this.id = record.id;
        this.options.onSaved(record);
      } catch (error) {
        // Tetap ditahan supaya bisa dicoba lagi, kecuali sudah ada versi yang lebih baru.
        this.waiting ??= fields;
        this.options.onStatus('failed', error);
        return false;
      }
    }
    this.options.onStatus('idle');
    return true;
  }
}
