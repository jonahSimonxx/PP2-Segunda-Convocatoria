import {
  getPendingPatientRecords,
  markRecordsSyncError,
  markRecordsSynced,
  upsertSyncedPatientRecords,
} from '../db/patientRecords.repo';
import {
  getPendingCrdChildren,
  markChildrenSyncError,
  markChildrenSynced,
  upsertSyncedCrdChildren,
} from '../db/crdChildren.repo';
import { pullCrdRecords, pushCrdRecords } from './syncApi';

export interface SyncSummary {
  pushed: number;
  pulled: number;
  failed: number;
}

async function downloadAndMerge(): Promise<number> {
  const payload = await pullCrdRecords();
  const records = await upsertSyncedPatientRecords(payload.records);
  const children = await upsertSyncedCrdChildren(payload.children);
  return records + children;
}

/** Descarga los CRDs y registros anidados del servidor sin subir cambios locales. */
export async function pullOnly(): Promise<number> {
  return downloadAndMerge();
}

/** Sube pendientes/errores y luego incorpora los datos actuales del servidor. */
export async function syncNow(): Promise<SyncSummary> {
  const [pending, pendingChildren] = await Promise.all([
    getPendingPatientRecords(),
    getPendingCrdChildren(),
  ]);

  let pushed = 0;
  let failed = 0;

  if (pending.length > 0 || pendingChildren.length > 0) {
    const result = await pushCrdRecords(pending, pendingChildren);
    const failures = result.failed ?? [];
    const failedRecords = failures.filter((item) => item.kind === 'records');
    const failedChildren = failures.filter((item) => item.kind !== 'records');

    await markRecordsSynced(result.synced?.records ?? []);
    await markChildrenSynced([
      ...(result.synced?.doses ?? []),
      ...(result.synced?.visits ?? []),
      ...(result.synced?.adverseEvents ?? []),
    ]);
    if (failedRecords.length > 0) {
      await markRecordsSyncError(failedRecords);
    }
    if (failedChildren.length > 0) {
      await markChildrenSyncError(failedChildren);
    }

    pushed =
      (result.synced?.records?.length ?? 0) +
      (result.synced?.doses?.length ?? 0) +
      (result.synced?.visits?.length ?? 0) +
      (result.synced?.adverseEvents?.length ?? 0);
    failed = failures.length;
  }

  const pulled = await downloadAndMerge();
  return { pushed, pulled, failed };
}
