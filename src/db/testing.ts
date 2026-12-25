import Dexie from 'dexie';
import { afterEach } from 'vitest';
import { StockDatabase } from './database';

const opened: Dexie[] = [];

/** Base en mémoire, supprimée après chaque test. */
export function openTestDatabase(name = 'test'): StockDatabase {
  return track(new StockDatabase(name));
}

export function track<T extends Dexie>(database: T): T {
  opened.push(database);
  return database;
}

afterEach(async () => {
  opened.splice(0).forEach((database) => database.close());
  await Promise.all((await Dexie.getDatabaseNames()).map((name) => Dexie.delete(name)));
});
