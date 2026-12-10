// Clínicas con equipo, en el servidor de Cloudflare (cloudflare/worker.js). Quien da de alta la clínica la
// administra y añade a su equipo por correo; todos trabajan con la misma base, cuya copia va cifrada con la contraseña
// de la clínica: el servidor, y quien lo gestiona, no pueden leerla.
// En cada dispositivo, cada cuenta recuerda en qué clínica trabaja; cada clínica tiene su base
// (fisiolab-u<cuenta>-c<clínica>.sqlite3), su clave de cifrado y su sincronización. Si se llevan a ella los pacientes
// de la cuenta, pasan a la base de la clínica y la de la cuenta se borra del dispositivo.
import type { DatabaseUsage, RequestUsage, StorageUsage } from "./limits";
import type { DbFile } from "../data/db";
import { dbFileFor, type Account } from "./account";
import type { Token } from "./auth";
import { serverCall, ServerError } from "./remote";
import type { ServerInfo } from "./serverStatus";
import type { TeamLogEntry } from "./teamLog";

export type Role = "admin" | "member";
/** `suspended`: el proveedor la ha suspendido (se puede bajar la copia, no subir). */
export type Clinic = { id: string; name: string; role: Role; suspended?: boolean };
/** Una clínica borrada que quien la administraba aún puede recuperar (hasta `purgeAfter`). */
export type DeletedClinic = { id: string; name: string; deletedAt: string; purgeAfter: string };
/**
 * Quién ha entrado según el servidor: sus clínicas, las que borró y aún puede recuperar, si puede crear una y si
 * gestiona el servidor (el panel del proveedor).
 */
export type Me = {
  email: string;
  canCreate: boolean;
  operator?: boolean;
  clinics: Clinic[];
  deleted?: DeletedClinic[];
  /** Su solicitud para dar de alta una clínica, si la ha hecho y aún no se ha aceptado. */
  request?: AccessRequest | null;
  /** Solo para el proveedor: solicitudes por atender. */
  pendingRequests?: number;
  /** Solo para el proveedor: la versión del servidor y si tiene el almacén R2 (src/cloud/serverStatus.ts). Sin esto, el servidor es anterior. */
  server?: ServerInfo;
};
/** Una solicitud de acceso: el nombre de la clínica que quiere dar de alta y si está pendiente o se rechazó. */
export type AccessRequest = { clinic: string; status: "pending" | "rejected"; createdAt: string };
export type OperatorRequest = AccessRequest & { email: string; note: string; answeredAt: string | null };

/** El panel del proveedor (cloudflare/worker.js, /v1/proveedor). */
export type OperatorClinic = {
  id: string;
  name: string;
  createdBy: string;
  createdAt: string;
  members: number;
  admins: string[];
  size: number;
  /** Lo que ocupan sus archivos de pacientes (bytes cifrados). */
  docs?: number;
  lastSync: string | null;
  suspendedAt: string | null;
  deletedAt: string | null;
  deletedBy: string | null;
  declaration: string | null;
  purgeAfter: string | null;
};
export type Creator = { email: string; source: "variable" | "panel"; addedBy?: string; addedAt?: string };
export type Member = { email: string; role: Role; addedAt: string };
/** Lo que ocupan los archivos (cloudflare/worker.js, GET /documentos): los de la clínica y todo el almacén, con su tope. */
export type DocsUsage = { enabled: false } | { enabled: true; count: number; used: number; total: number; cap: number; warnAt: number; maxBytes: number };

export const ROLE_LABELS: Record<Role, string> = { admin: "Administra", member: "Equipo" };

/** La clínica elegida en este dispositivo. `adopt`: al abrir su base por primera vez, llevar a ella los pacientes de la cuenta. */
export type ChosenClinic = Clinic & { adopt?: boolean };

const key = (a: Account) => `fisiolab.clinic.${a.sub}`;
const NOTICE_KEY = "fisiolab.clinic.notice";
const OPERATOR_KEY = "fisiolab.operator";

/** Si esta cuenta gestiona el servidor (lo último que dijo el servidor): para enseñar «Proveedor» en Ajustes. */
export const isOperator = (a: Account) => localStorage.getItem(`${OPERATOR_KEY}.${a.sub}`) === "1";
export function rememberOperator(a: Account, operator: boolean) {
  if (operator) localStorage.setItem(`${OPERATOR_KEY}.${a.sub}`, "1");
  else localStorage.removeItem(`${OPERATOR_KEY}.${a.sub}`);
}

export function chosenClinic(a: Account): ChosenClinic | null {
  try {
    const c = JSON.parse(localStorage.getItem(key(a)) ?? "null") as ChosenClinic | null;
    return c?.id ? c : null;
  } catch {
    return null;
  }
}

export function chooseClinic(a: Account, c: ChosenClinic) {
  localStorage.setItem(key(a), JSON.stringify(c));
}

/** Volver a la pantalla de elegir clínica (su base se queda en el dispositivo). */
export function forgetClinic(a: Account) {
  localStorage.removeItem(key(a));
}

/** Ya se han llevado los pacientes de la cuenta (o no había): no se vuelve a intentar. */
export function adoptedIntoClinic(a: Account) {
  const c = chosenClinic(a);
  if (c?.adopt) chooseClinic(a, { id: c.id, name: c.name, role: c.role });
}

/** La base de la clínica en el dispositivo. */
export function clinicDbFile(a: Account, c: ChosenClinic): DbFile {
  const own = dbFileFor(a).name;
  return { name: `${own}-c${c.id.replace(/[^0-9a-zA-Z]/g, "")}`, from: c.adopt ? own : undefined, member: a.sub };
}

/** De quién son la clave de cifrado y la sincronización en este dispositivo: la cuenta en esa clínica. */
export const clinicScope = (a: Account, c: Clinic) => `${a.sub}.c${c.id}`;

/** Un aviso para la pantalla de elegir clínica (p. ej., que te han quitado de una), una sola vez. */
export function setClinicNotice(text: string) {
  sessionStorage.setItem(NOTICE_KEY, text);
}
export function takeClinicNotice(): string | null {
  const text = sessionStorage.getItem(NOTICE_KEY);
  sessionStorage.removeItem(NOTICE_KEY);
  return text;
}

const json = (data: unknown): RequestInit => ({ headers: { "Content-Type": "application/json" }, body: JSON.stringify(data) });
const path = (id: string, rest = "") => `/v1/clinicas/${encodeURIComponent(id)}${rest}`;

/** Lo que la app pide al servidor sobre clínicas y equipo. */
export function clinicApi(baseUrl: string) {
  const call = (t: Token, p: string, init?: RequestInit) => serverCall(baseUrl, t, p, init);
  return {
    me: async (t: Token) => (await (await call(t, "/v1/yo")).json()) as Me,
    /** Pedir al proveedor permiso para dar de alta una clínica, y retirar la petición. */
    requestAccess: async (t: Token, clinic: string, note: string) =>
      (await (await call(t, "/v1/solicitud", { method: "POST", ...json({ clinic, note }) })).json()) as AccessRequest,
    withdrawRequest: async (t: Token) => {
      await call(t, "/v1/solicitud", { method: "DELETE" });
    },
    create: async (t: Token, name: string) => (await (await call(t, "/v1/clinicas", { method: "POST", ...json({ name }) })).json()) as Clinic,
    rename: async (t: Token, id: string, name: string) => (await (await call(t, path(id), { method: "PATCH", ...json({ name }) })).json()) as Clinic,
    /** A la papelera 30 días, con la declaración de quien la borra. Devuelve hasta cuándo se puede recuperar. */
    remove: async (t: Token, id: string, declaration: string) =>
      ((await (await call(t, path(id), { method: "DELETE", ...json({ declaration }) })).json()) as { purgeAfter: string }).purgeAfter,
    restore: async (t: Token, id: string) => {
      await call(t, path(id, "/recuperar"), { method: "POST" });
    },
    members: async (t: Token, id: string) => ((await (await call(t, path(id, "/miembros"))).json()) as { members: Member[] }).members,
    /** El registro de la clínica en el servidor (src/cloud/teamLog.ts); null si el servidor aún no lo tiene. */
    log: async (t: Token, id: string): Promise<TeamLogEntry[] | null> => {
      try {
        return ((await (await call(t, path(id, "/registro"))).json()) as { entries: TeamLogEntry[] | null }).entries;
      } catch (e) {
        if (e instanceof ServerError && e.status === 404) return null;
        throw e;
      }
    },
    putMember: async (t: Token, id: string, email: string, role: Role) =>
      (await (await call(t, path(id, `/miembros/${encodeURIComponent(email.trim().toLowerCase())}`), { method: "PUT", ...json({ role }) })).json()) as Member,
    removeMember: async (t: Token, id: string, email: string) => {
      await call(t, path(id, `/miembros/${encodeURIComponent(email)}`), { method: "DELETE" });
    },
    /** La clave de la copia cerrada con el código de recuperación (crypt.ts), o null si aún no hay. */
    getRecovery: async (t: Token, id: string) => ((await (await call(t, path(id, "/recuperacion"))).json()) as { blob: string | null }).blob,
    putRecovery: async (t: Token, id: string, blob: string) => {
      await call(t, path(id, "/recuperacion"), { method: "PUT", ...json({ blob }) });
    },
    /** Formularios para el paciente (src/clinical/patientForms.ts): van y vuelven cifrados con la clave del enlace. */
    forms: {
      /** `maxDocs`: si pide archivos al paciente, cuántos como mucho. */
      create: async (t: Token, id: string, form: { id: string; request: string; expiresAt: string; maxDocs?: number }) => {
        try {
          await call(t, path(id, "/formularios"), { method: "POST", ...json(form) });
        } catch (e) {
          // Un servidor de antes de los formularios no conoce la ruta.
          if (e instanceof ServerError && e.status === 404)
            throw new ServerError("El servidor de la clínica aún no tiene los formularios: hay que actualizarlo (cloudflare/README.md, «Al actualizar el servidor»).", 404);
          throw e;
        }
      },
      /** Los que el paciente ya ha contestado y nadie ha recogido. */
      answered: async (t: Token, id: string) =>
        ((await (await call(t, path(id, "/formularios"))).json()) as { forms: { id: string; response: string; answeredAt: string }[] }).forms,
      remove: async (t: Token, id: string, formId: string) => {
        await call(t, path(id, `/formularios/${encodeURIComponent(formId)}`), { method: "DELETE" });
      },
    },
    /** Archivos del paciente (src/documents): van y vienen cifrados por la app; el servidor los guarda en R2. */
    docs: {
      usage: async (t: Token, id: string) => (await (await call(t, path(id, "/documentos"))).json()) as DocsUsage,
      put: async (t: Token, id: string, docId: string, sealed: Uint8Array) => {
        await call(t, path(id, `/documentos/${encodeURIComponent(docId)}`), { method: "PUT", headers: { "Content-Type": "application/octet-stream" }, body: sealed as BodyInit });
      },
      get: async (t: Token, id: string, docId: string) => new Uint8Array(await (await call(t, path(id, `/documentos/${encodeURIComponent(docId)}`))).arrayBuffer()),
      remove: async (t: Token, id: string, docId: string) => {
        await call(t, path(id, `/documentos/${encodeURIComponent(docId)}`), { method: "DELETE" });
      },
      /** Quedarse con uno que subió un paciente (si no, se borra al recoger su formulario). */
      keep: async (t: Token, id: string, docId: string) => {
        await call(t, path(id, `/documentos/${encodeURIComponent(docId)}/guardar`), { method: "POST" });
      },
    },
    /** Panel del proveedor: solo para OPERATOR_EMAILS. */
    operator: {
      overview: async (t: Token) =>
        (await (await call(t, "/v1/proveedor")).json()) as {
          /** La versión del servidor (src/cloud/serverStatus.ts); los anteriores al 27-10-2026 no la dicen. */
          version?: string;
          clinics: OperatorClinic[];
          creators: Creator[];
          requests?: OperatorRequest[];
          documents?: StorageUsage;
          database?: DatabaseUsage;
        },
      /** Aceptar (podrá dar de alta su clínica) o rechazar una solicitud; o borrarla (podrá volver a pedirlo). */
      answer: async (t: Token, email: string, accept: boolean) => {
        await call(t, `/v1/proveedor/solicitudes/${encodeURIComponent(email)}`, { method: "POST", ...json({ accept }) });
      },
      dropRequest: async (t: Token, email: string) => {
        await call(t, `/v1/proveedor/solicitudes/${encodeURIComponent(email)}`, { method: "DELETE" });
      },
      contract: async (t: Token) => ((await (await call(t, "/v1/proveedor/contrato")).json()) as { html: string }).html,
      /** Lo que falta en la instalación del servidor (desde el 09-12-2026; los anteriores lo decían en /v1/salud). */
      health: async (t: Token) => (await (await call(t, "/v1/proveedor/salud")).json()) as { ok: boolean; problems: string[]; version: string },
      /** Las peticiones de hoy de toda la cuenta de Cloudflare (src/cloud/limits.ts, RequestUsage). */
      requests: async (t: Token) => (await (await call(t, "/v1/proveedor/peticiones")).json()) as RequestUsage,
      addCreator: async (t: Token, email: string) => {
        await call(t, `/v1/proveedor/altas/${encodeURIComponent(email.trim().toLowerCase())}`, { method: "PUT" });
      },
      removeCreator: async (t: Token, email: string) => {
        await call(t, `/v1/proveedor/altas/${encodeURIComponent(email)}`, { method: "DELETE" });
      },
      suspend: async (t: Token, id: string, suspended: boolean) => {
        await call(t, `/v1/proveedor/clinicas/${encodeURIComponent(id)}/suspender`, { method: "POST", ...json({ suspended }) });
      },
      restore: async (t: Token, id: string) => {
        await call(t, `/v1/proveedor/clinicas/${encodeURIComponent(id)}/recuperar`, { method: "POST" });
      },
    },
  };
}
export type ClinicApi = ReturnType<typeof clinicApi>;
