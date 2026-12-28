import { openDB, type DBSchema, type IDBPDatabase } from 'idb';
import { DataError, type ArticleRecord, type Category } from '../types';
import { sampleCategories, sampleRecords } from './samples';

/** Penanda di localStorage: browser ini sudah punya data sendiri. */
export const CHANGE_KEY = 'verba:demo';
export const DB_NAME = 'verba-demo';

export interface StoredCategory extends Category {
  position: number;
}

export interface DemoSchema extends DBSchema {
  articles: { key: string; value: ArticleRecord };
  categories: { key: string; value: StoredCategory };
}

type Database = IDBPDatabase<DemoSchema>;

let connection: Promise<Database> | null = null;

function open(): Promise<Database> {
  connection ??= connect().catch((error: unknown) => {
    connection = null;
    throw error;
  });
  return connection;
}

/** Membuka database. Saat pertama kali dibuat, isinya langsung artikel contoh. */
async function connect(): Promise<Database> {
  let reason: unknown;
  try {
    return await openDB<DemoSchema>(DB_NAME, 1, {
      upgrade(database, _from, _to, transaction) {
        const articles = database.createObjectStore('articles', { keyPath: 'id' });
        const categories = database.createObjectStore('categories', { keyPath: 'id' });
        Promise.all([
          ...sampleRecords().map((record) => articles.put(record)),
          ...storedSampleCategories().map((category) => categories.put(category)),
          transaction.done,
        ]).catch((error: unknown) => {
          reason = error;
        });
      },
      blocking() {
        void connection?.then((database) => database.close());
        connection = null;
      },
      terminated() {
        connection = null;
      },
    });
  } catch (error) {
    // Bila pengisian awal gagal, openDB hanya menyebut "dibatalkan" tanpa alasannya.
    throw reason ?? error;
  }
}

export function storedSampleCategories(): StoredCategory[] {
  return sampleCategories.map((category, position) => ({ ...category, position }));
}

export function hasLocalData(): boolean {
  try {
    return localStorage.getItem(CHANGE_KEY) !== null;
  } catch {
    return false;
  }
}

/** Memberi tahu tab lain, dan menandai bahwa HTML hasil build sudah ketinggalan. */
export function markChanged(): void {
  try {
    localStorage.setItem(CHANGE_KEY, new Date().toISOString());
  } catch {
    // Tanpa penanda, halaman publik tetap memakai isi hasil build.
  }
}

export function clearMark(): void {
  try {
    localStorage.removeItem(CHANGE_KEY);
  } catch {
    // Lihat markChanged.
  }
}

/** Menjalankan pekerjaan pada database dan menerjemahkan galatnya. */
export async function withStore<T>(work: (database: Database) => Promise<T>): Promise<T> {
  let database: Database;
  try {
    database = await open();
  } catch (error) {
    throw isFull(error)
      ? new DataError(FULL)
      : new DataError(
          'Penyimpanan browser tidak bisa dibuka. Izinkan situs ini menyimpan data, lalu coba lagi.',
        );
  }
  try {
    return await work(database);
  } catch (error) {
    throw isFull(error) ? new DataError(FULL) : error;
  }
}

const FULL = 'Penyimpanan browser penuh. Hapus beberapa gambar atau artikel dulu.';

function isFull(error: unknown): boolean {
  return error instanceof DOMException && error.name === 'QuotaExceededError';
}
