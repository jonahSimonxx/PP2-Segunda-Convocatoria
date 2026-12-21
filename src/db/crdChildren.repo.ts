import { getDb } from './database';
import { ChildKind, CrdChildRecord, PatientData } from '../types/models';
import { createId } from '../utils/id';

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
