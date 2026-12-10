// @ts-check

// ---------- Registro de la clínica (auditoría) ----------
//
// Quién hizo qué y cuándo en una clínica, sin ningún contenido: altas, bajas y cambios de papel en el equipo, cambiar
// el nombre, borrar o recuperar la clínica, guardar la clave de recuperación, borrar la copia o un archivo, y que
// alguien intentara entrar con el correo de otra persona del equipo desde otra cuenta de Google. Lo ve quien la
// administra (Ajustes › Equipo). Se borra a los 365 días.

/** @typedef {import("./types.js").D1Database} D1Database */

/** Días que se guarda cada línea. */
export const AUDIT_DAYS = 365;

/**
 * Apunta una línea. `oncePerHour`: no se repite la misma (acción y quién) en una hora (para lo que alguien de fuera
 * puede provocar sin parar). Si la tabla aún no existe (falta ejecutar schema.sql), no se apunta y no se rompe nada.
 * @param {D1Database} db
 * @param {{ clinicId: string, actor: string, action: string, target?: string, now: number, oncePerHour?: boolean }} e
 */
export async function audit(db, e) {
  const at = new Date(e.now).toISOString();
  try {
    await db.batch([
      db
        .prepare(
          `INSERT INTO audit (clinic_id, at, actor, action, target)
           SELECT ?, ?, ?, ?, ?
           WHERE NOT (? AND EXISTS (SELECT 1 FROM audit WHERE clinic_id = ? AND action = ? AND actor = ? AND at > ?))`,
        )
        .bind(e.clinicId, at, e.actor, e.action, (e.target ?? "").slice(0, 200), e.oncePerHour ? 1 : 0, e.clinicId, e.action, e.actor, new Date(e.now - 3_600_000).toISOString()),
      db.prepare("DELETE FROM audit WHERE clinic_id = ? AND at < ?").bind(e.clinicId, new Date(e.now - AUDIT_DAYS * 86_400_000).toISOString()),
    ]);
  } catch {
    /* sin la tabla: sin registro */
  }
}

/**
 * Las últimas líneas de una clínica, la más reciente primero. Null si aún no hay tabla.
 * @param {D1Database} db
 * @param {string} clinicId
 */
export async function auditLog(db, clinicId) {
  try {
    const { results = [] } = await db.prepare("SELECT at, actor, action, target FROM audit WHERE clinic_id = ? ORDER BY at DESC, id DESC LIMIT 100").bind(clinicId).all();
    return results.map((r) => ({ at: String(r.at), actor: String(r.actor), action: String(r.action), target: String(r.target ?? "") }));
  } catch {
    return null;
  }
}
