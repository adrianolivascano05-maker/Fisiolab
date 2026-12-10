// El registro de la clínica que guarda el servidor (cloudflare/src/audit.js): quién hizo qué y cuándo, sin contenido.
// Lo ve quien la administra, en Ajustes › Equipo › Cambios del equipo.

export type TeamLogEntry = { at: string; actor: string; action: string; target: string };

/** Cada línea en una frase. */
export function teamLogText(e: TeamLogEntry): string {
  switch (e.action) {
    case "creada":
      return `${e.actor} creó la clínica «${e.target}»`;
    case "nombre":
      return `${e.actor} cambió el nombre de la clínica a «${e.target}»`;
    case "miembro":
      return `${e.actor} añadió o cambió a ${e.target}`;
    case "baja":
      return `${e.actor} quitó del equipo a ${e.target}`;
    case "salio":
      return `${e.actor} salió del equipo`;
    case "borrada":
      return `${e.actor} borró la clínica (se podía recuperar 30 días)`;
    case "recuperada":
      return `${e.actor} recuperó la clínica borrada`;
    case "clave_recuperacion":
      return `${e.actor} guardó una clave de recuperación nueva`;
    case "copia_borrada":
      return `${e.actor} borró la copia de la clínica del servidor`;
    case "archivo_borrado":
      return `${e.actor} borró del todo un archivo de un paciente`;
    case "otra_cuenta":
      return `Alguien intentó entrar con el correo ${e.actor} desde otra cuenta de Google (no se le dejó)`;
    default:
      return `${e.actor}: ${e.action}${e.target ? ` (${e.target})` : ""}`;
  }
}

/** Correos con intentos desde otra cuenta de Google en los últimos `days` días (para el aviso en Equipo). */
export function otherAccountAttempts(entries: TeamLogEntry[], now = Date.now(), days = 30): string[] {
  const since = now - days * 86_400_000;
  return [...new Set(entries.filter((e) => e.action === "otra_cuenta" && Date.parse(e.at) >= since).map((e) => e.actor))];
}
