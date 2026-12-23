import { getDb } from './database';
import { PatientData, PatientRecord, SyncStatus } from '../types/models';
import { createId } from '../utils/id';
import { PullRecord } from '../services/syncApi';

export async function listPatientRecords(): Promise<PatientRecord[]> {
  const db = await getDb();
  return db.getAllAsync<PatientRecord>(
    `SELECT * FROM patient_records ORDER BY captured_at DESC, created_at DESC`,
  );
}

export async function getPatientRecord(id: string): Promise<PatientRecord | null> {
  const db = await getDb();
  return db.getFirstAsync<PatientRecord>('SELECT * FROM patient_records WHERE id = ?', [id]);
}

export async function getPatientRecordByCode(code: string): Promise<PatientRecord | null> {
  const db = await getDb();
  const rows = await db.getAllAsync<PatientRecord>('SELECT * FROM patient_records');
  const target = code.trim().toUpperCase();
  return rows.find((row) => {
    try {
      const data = JSON.parse(row.data) as { codigo_inclusion?: unknown };
      return typeof data.codigo_inclusion === 'string' && data.codigo_inclusion.trim().toUpperCase() === target;
    } catch {
      return false;
    }
  }) ?? null;
}

export async function createPatientRecord(
  schemaVersionId: number | null,
  data: PatientData,
): Promise<string> {
  const db = await getDb();
  const id = createId();
  await db.runAsync(
    `INSERT INTO patient_records (id, schema_version_id, data, sync_status)
     VALUES (?, ?, ?, 'pending')`,
    [id, schemaVersionId, JSON.stringify(data)],
  );
  return id;
}

export async function updatePatientRecord(id: string, data: PatientData): Promise<void> {
  const db = await getDb();
  await db.runAsync(
    `UPDATE patient_records
     SET data = ?, sync_status = 'pending', sync_error = NULL, synced_at = NULL
     WHERE id = ?`,
    [JSON.stringify(data), id],
  );
}

export async function deletePatientRecord(id: string): Promise<void> {
  const db = await getDb();
  await db.withTransactionAsync(async () => {
    await db.runAsync('DELETE FROM crd_children WHERE record_id = ?', [id]);
    await db.runAsync('DELETE FROM patient_records WHERE id = ?', [id]);
  });
}

export async function getPendingPatientRecords(): Promise<PatientRecord[]> {
  const db = await getDb();
  return db.getAllAsync<PatientRecord>(
    `SELECT * FROM patient_records WHERE sync_status IN ('pending', 'error') ORDER BY captured_at ASC`,
  );
}

export async function markRecordsSynced(ids: string[]): Promise<void> {
  if (ids.length === 0) return;
  const db = await getDb();
  const placeholders = ids.map(() => '?').join(', ');
  await db.runAsync(
    `UPDATE patient_records
     SET sync_status = 'synced', sync_error = NULL, synced_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now')
     WHERE id IN (${placeholders})`,
    ids,
  );
}

export async function markRecordsSyncError(
  failures: Array<{ id: string; error: string }>,
): Promise<void> {
  if (failures.length === 0) return;
  const db = await getDb();
  await db.withTransactionAsync(async () => {
    for (const failure of failures) {
      await db.runAsync(
        `UPDATE patient_records
         SET sync_status = 'error', sync_error = ?
         WHERE id = ?`,
        [failure.error, failure.id],
      );
    }
  });
}

function isValidJson(value: string): boolean {
  try {
    JSON.parse(value);
    return true;
  } catch {
    return false;
  }
}

/**
 * Incorpora CRDs descargados del servidor. Nunca sobrescribe registros
 * locales en estado 'pending' o 'error': el trabajo sin sincronizar manda.
 */
export async function upsertSyncedPatientRecords(rows: PullRecord[]): Promise<number> {
  if (rows.length === 0) return 0;
  const db = await getDb();
  const now = new Date().toISOString();
  let applied = 0;

  await db.withTransactionAsync(async () => {
    for (const row of rows) {
      const data = isValidJson(row.data) ? row.data : '{}';
      const existing = await db.getFirstAsync<PatientRecord>(
        'SELECT * FROM patient_records WHERE id = ?',
        [row.id],
      );
      if (existing && existing.sync_status !== 'synced') continue;

      const capturedAt = row.capturedAt ?? existing?.captured_at ?? now;
      const createdAt = row.createdAt ?? existing?.created_at ?? now;
      const schemaVersionId = row.schemaVersionId ?? existing?.schema_version_id ?? null;

      if (existing) {
        await db.runAsync(
          `UPDATE patient_records
           SET data = ?, schema_version_id = ?, sync_status = 'synced',
               sync_error = NULL, synced_at = ?, captured_at = ?, created_at = ?, updated_at = ?
           WHERE id = ?`,
          [data, schemaVersionId, now, capturedAt, createdAt, now, row.id],
        );
      } else {
        await db.runAsync(
          `INSERT INTO patient_records
             (id, schema_version_id, data, sync_status, sync_error, synced_at, captured_at, created_at, updated_at)
           VALUES (?, ?, ?, 'synced', NULL, ?, ?, ?, ?)`,
          [row.id, schemaVersionId, data, now, capturedAt, createdAt, now],
        );
      }
      applied += 1;
    }
  });

  return applied;
}
