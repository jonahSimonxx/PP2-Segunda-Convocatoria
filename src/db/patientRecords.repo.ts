import { getDb } from './database';
import { PatientData, PatientRecord, SyncStatus } from '../types/models';
import { createId } from '../utils/id';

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
