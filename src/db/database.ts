import * as SQLite from 'expo-sqlite';
import { SCHEMA_SQL } from './schema';

let dbPromise: Promise<SQLite.SQLiteDatabase> | null = null;

export async function getDb(): Promise<SQLite.SQLiteDatabase> {
  if (!dbPromise) {
    dbPromise = SQLite.openDatabaseAsync('pp2_segunda_convocatoria.db');
  }
  return dbPromise;
}

async function migrateFormFieldsTypeConstraint(db: SQLite.SQLiteDatabase): Promise<void> {
  const table = await db.getFirstAsync<{ sql: string }>(
    "SELECT sql FROM sqlite_master WHERE type = 'table' AND name = 'form_fields'",
  );

  if (!table?.sql) return;

  const requiredTypes = ['string', 'number', 'date', 'select', 'calculated'];
  const supportsRequiredTypes = requiredTypes.every((type) => table.sql.includes(`'${type}'`));

  if (supportsRequiredTypes) return;

  // SQLite no permite modificar un CHECK existente: se recrea la tabla.
  // Los campos se vuelven a generar automáticamente al sincronizar el esquema.
  await db.execAsync('DROP TABLE IF EXISTS form_fields;');
  await db.execAsync(SCHEMA_SQL);
}

export async function initDatabase(): Promise<void> {
  const db = await getDb();
  await db.execAsync('PRAGMA foreign_keys = ON;');
  await db.execAsync(SCHEMA_SQL);
  await migrateFormFieldsTypeConstraint(db);
}
