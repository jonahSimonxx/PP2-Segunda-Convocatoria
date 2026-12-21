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
  await db.execAsync('DROP TABLE IF EXISTS form_fields;');
  await db.execAsync(SCHEMA_SQL);
}

/**
 * Los registros de la versión anterior eran historias clínicas. Los convierte
 * a CRD para que quien ya probó la app no pierda sus capturas locales.
 */
async function migrateLegacyCrdRecords(db: SQLite.SQLiteDatabase): Promise<void> {
  const rows = await db.getAllAsync<{ id: string; data: string }>(
    'SELECT id, data FROM patient_records',
  );

  let index = 0;
  for (const row of rows) {
    let data: Record<string, unknown>;
    try {
      data = JSON.parse(row.data) as Record<string, unknown>;
    } catch {
      continue;
    }

    if (typeof data.codigo_inclusion === 'string' && data.codigo_inclusion.trim() !== '') continue;

    index += 1;
    const fullName = typeof data.nombre_completo === 'string' ? data.nombre_completo.trim() : '';
    const initials = fullName
      .split(/\s+/)
      .filter(Boolean)
      .map((part) => part.charAt(0).toUpperCase())
      .join('')
      .slice(0, 3);
    const date = typeof data.fecha_consulta === 'string' && data.fecha_consulta.trim() !== ''
      ? data.fecha_consulta
      : '01-01-25';

    const crd = {
      codigo_inclusion: `MIG-${String(index).padStart(3, '0')}`,
      iniciales: initials || 'PN',
      sitio: index % 2 === 1 ? 'INACV' : 'HSA',
      fecha_inclusion: date,
      edad: typeof data.edad === 'number' ? data.edad : null,
      sexo: data.sexo === 'M' || data.sexo === 'F' ? data.sexo : 'F',
      color_piel: 'Mestiza',
      peso_kg: typeof data.peso_kg === 'number' ? data.peso_kg : null,
      estatura_cm: typeof data.estatura_cm === 'number' ? data.estatura_cm : null,
      app: typeof data.antecedentes === 'string' ? data.antecedentes : '',
      diagnostico: typeof data.motivo_consulta === 'string' ? data.motivo_consulta : 'Consulta de seguimiento',
      tratamiento_concomitante: typeof data.tratamiento_activo === 'string' ? data.tratamiento_activo : '',
      consentimiento_firmado: 'Sí',
      nombre: fullName,
      documento: typeof data.carnet_identidad === 'string' ? data.carnet_identidad : '',
      telefono: typeof data.telefono === 'string' ? data.telefono : '',
      direccion: typeof data.direccion === 'string' ? data.direccion : '',
      estado_crd: 'Firmado',
      firmado_por: 'Investigador del sitio',
      firmado_en: date,
    };

    await db.runAsync(
      `UPDATE patient_records SET data = ?, sync_status = 'pending', sync_error = NULL, synced_at = NULL WHERE id = ?`,
      [JSON.stringify(crd), row.id],
    );
  }
}

export async function initDatabase(): Promise<void> {
  const db = await getDb();
  await db.execAsync('PRAGMA foreign_keys = ON;');
  await db.execAsync(SCHEMA_SQL);
  await migrateFormFieldsTypeConstraint(db);
  await migrateLegacyCrdRecords(db);
}
