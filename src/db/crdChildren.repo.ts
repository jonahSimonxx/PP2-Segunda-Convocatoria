import { getDb } from './database';
import { ChildKind, CrdChildRecord, PatientData, PatientRecord } from '../types/models';
import { createId } from '../utils/id';
import { PullChild } from '../services/syncApi';

export async function listCrdChildren(
  recordId: string,
  kind?: ChildKind,
): Promise<CrdChildRecord[]> {
  const db = await getDb();
  if (kind) {
    return db.getAllAsync<CrdChildRecord>(
      `SELECT * FROM crd_children WHERE record_id = ? AND kind = ?
       ORDER BY captured_at ASC, created_at ASC`,
      [recordId, kind],
    );
  }
  return db.getAllAsync<CrdChildRecord>(
    `SELECT * FROM crd_children WHERE record_id = ? ORDER BY kind ASC, captured_at ASC`,
    [recordId],
  );
}

export async function getCrdChild(id: string): Promise<CrdChildRecord | null> {
  const db = await getDb();
  return db.getFirstAsync<CrdChildRecord>('SELECT * FROM crd_children WHERE id = ?', [id]);
}

export async function createCrdChild(
  recordId: string,
  kind: ChildKind,
  data: PatientData,
): Promise<string> {
  const db = await getDb();
  const id = createId();
  await db.runAsync(
    `INSERT INTO crd_children (id, record_id, kind, data, sync_status)
     VALUES (?, ?, ?, ?, 'pending')`,
    [id, recordId, kind, JSON.stringify(data)],
  );
  return id;
}

export async function updateCrdChild(id: string, data: PatientData): Promise<void> {
  const db = await getDb();
  await db.runAsync(
    `UPDATE crd_children
     SET data = ?, sync_status = 'pending', sync_error = NULL, synced_at = NULL
     WHERE id = ?`,
    [JSON.stringify(data), id],
  );
}

export async function deleteCrdChild(id: string): Promise<void> {
  const db = await getDb();
  await db.runAsync('DELETE FROM crd_children WHERE id = ?', [id]);
}

export async function getPendingCrdChildren(): Promise<CrdChildRecord[]> {
  const db = await getDb();
  return db.getAllAsync<CrdChildRecord>(
    `SELECT * FROM crd_children WHERE sync_status IN ('pending', 'error') ORDER BY captured_at ASC`,
  );
}

export async function markChildrenSynced(ids: string[]): Promise<void> {
  if (ids.length === 0) return;
  const db = await getDb();
  const placeholders = ids.map(() => '?').join(', ');
  await db.runAsync(
    `UPDATE crd_children
     SET sync_status = 'synced', sync_error = NULL,
         synced_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now')
     WHERE id IN (${placeholders})`,
    ids,
  );
}

export async function markChildrenSyncError(
  failures: Array<{ id: string; error: string }>,
): Promise<void> {
  if (failures.length === 0) return;
  const db = await getDb();
  await db.withTransactionAsync(async () => {
    for (const failure of failures) {
      await db.runAsync(
        `UPDATE crd_children SET sync_status = 'error', sync_error = ? WHERE id = ?`,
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
 * Incorpora dosis, visitas y eventos adversos descargados del servidor.
 * Solo aplica hijos cuyo CRD padre esté sincronizado localmente y no
 * sobrescribe registros locales pendientes o con error.
 */
export async function upsertSyncedCrdChildren(rows: PullChild[]): Promise<number> {
  if (rows.length === 0) return 0;
  const db = await getDb();
  const now = new Date().toISOString();
  let applied = 0;

  await db.withTransactionAsync(async () => {
    for (const row of rows) {
      const parent = await db.getFirstAsync<PatientRecord>(
        'SELECT id, sync_status FROM patient_records WHERE id = ?',
        [row.recordId],
      );
      if (!parent || parent.sync_status !== 'synced') continue;

      const existing = await db.getFirstAsync<CrdChildRecord>(
        'SELECT * FROM crd_children WHERE id = ?',
        [row.id],
      );
      if (existing && existing.sync_status !== 'synced') continue;

      const data = isValidJson(row.data) ? row.data : '{}';
      const capturedAt = row.capturedAt ?? existing?.captured_at ?? now;
      const createdAt = row.createdAt ?? existing?.created_at ?? now;

      if (existing) {
        await db.runAsync(
          `UPDATE crd_children
           SET data = ?, sync_status = 'synced', sync_error = NULL,
               synced_at = ?, captured_at = ?, created_at = ?, updated_at = ?
           WHERE id = ?`,
          [data, now, capturedAt, createdAt, now, row.id],
        );
      } else {
        await db.runAsync(
          `INSERT INTO crd_children
             (id, record_id, kind, data, sync_status, sync_error, synced_at, captured_at, created_at, updated_at)
           VALUES (?, ?, ?, ?, 'synced', NULL, ?, ?, ?, ?)`,
          [row.id, row.recordId, row.kind, data, now, capturedAt, createdAt, now],
        );
      }
      applied += 1;
    }
  });

  return applied;
}
