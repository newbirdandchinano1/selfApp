import * as SQLite from 'expo-sqlite';
import { DB_NAME } from './constants';

let databasePromise: Promise<SQLite.SQLiteDatabase> | null = null;

export async function getDatabase() {
  if (!databasePromise) {
    databasePromise = SQLite.openDatabaseAsync(DB_NAME);
  }

  return databasePromise;
}

/** resetDatabase 清库后丢掉缓存 Promise，下次 getDatabase 重新 open。 */
export function clearDatabasePromise(): void {
  databasePromise = null;
}
