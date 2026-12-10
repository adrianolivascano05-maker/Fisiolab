// @ts-check
// Generado por «npm run worker» a partir de cloudflare/src/*.js: no lo edites a mano (edita el módulo y vuelve a
// generarlo). Es el archivo que se pega en el panel de Cloudflare (README.md de esta carpeta).
// Servidor de datos de OmniClin en Cloudflare (Workers + D1). Guarda la copia CIFRADA de la base de cada clínica;
// Google solo sirve para saber quién es. Cómo instalarlo: README.md de esta carpeta.
//
// Clínicas: quien está en ALLOWED_EMAILS puede crear una clínica y queda como su administrador; el administrador
// añade a su equipo por correo (sin tocar Cloudflare). Todos los de una clínica comparten su copia, que va cifrada
// con la contraseña de la clínica: el servidor (y quien lo gestiona) solo ve nombres de clínica, correos y bytes
// ilegibles, nunca un paciente.
//
// La copia viaja y se guarda como texto base64 (la app la codifica y la decodifica): así el servidor nunca
// convierte bytes, que en D1 cuesta mucho tiempo de proceso. Si hay almacén R2 (DOCS), la de cada clínica va allí en
// bytes, subida por trozos de 8 MiB y bajada de un tirón sin pasar por la memoria del servidor: así no hay tope de
// 50 MB ni hace falta juntarla aquí (ver «Copia en R2», abajo).
//
// Se pega tal cual en el editor del panel de Cloudflare: JavaScript sin dependencias ni compilación.
//
// Rutas:
//   OPTIONS *              permiso CORS para la app (preflight)
//   GET    /v1/salud       { ok: true, version } sin sesión: para comprobar la instalación (y qué versión está pegada)
//   GET    /v1/yo          { email, canCreate, clinics: [{ id, name, role }] }: las clínicas de quien entra
//   POST   /v1/solicitud   { clinic, note } → pide permiso para dar de alta una clínica (cualquier cuenta de Google)
//   DELETE /v1/solicitud   retira la solicitud pendiente
//   POST   /v1/clinicas    { name } → crea una clínica (solo ALLOWED_EMAILS); quien la crea, administrador
//   PATCH  /v1/clinicas/:id                    { name } → cambia el nombre (administrador)
//   DELETE /v1/clinicas/:id                    borra la clínica, su equipo y su copia (administrador)
//   GET    /v1/clinicas/:id/miembros           { members: [{ email, role, addedAt }] } (cualquiera del equipo)
//   PUT    /v1/clinicas/:id/miembros/:correo   { role: "admin" | "member" } → añade o cambia (administrador)
//   DELETE /v1/clinicas/:id/miembros/:correo   quita a alguien (administrador, o uno mismo para salir)
//   GET    /v1/clinicas/:id/copia/info         { version, size, updatedAt }; size, en bytes aproximados
//                                              (si aún no hay copia: { version: null, size: 0, updatedAt: null })
//   GET    /v1/clinicas/:id/copia              la copia en base64 (text/plain), con ETag: "<versión>" (404 si no hay)
//   PUT    /v1/clinicas/:id/copia              guarda una copia en base64: If-None-Match: * (crear) o
//                                              If-Match: <versión> (sustituir)
//   DELETE /v1/clinicas/:id/copia              borra la copia (administrador; 204, también si no había)
//   Sincronización por cambios (la app nueva añade ?v=2 a las rutas de la copia; ver abajo):
//   GET    /v1/clinicas/:id/copia/info?v=2     además { epoch, base, last, deltas, deltaSize, forms } (forms: respuestas
//                                              de pacientes por recoger, para no tener que preguntarlo aparte)
//   PUT    /v1/clinicas/:id/copia?v=2&seq=N    la copia entera, que ya lleva los cambios hasta N (se borran)
//   GET    /v1/clinicas/:id/copia/cambios?v=2&desde=N  { epoch, base, deltas: [{ seq, data }], more }
//   POST   /v1/clinicas/:id/copia/cambios?v=2  un lote de cambios cifrado, en base64 → { seq }
//   Copia en R2 (la app nueva añade además &trozos=1; ver abajo):
//   GET    /v1/clinicas/:id/copia/info         además { pieces }: si se puede subir a R2 (hay almacén DOCS)
//   GET    /v1/clinicas/:id/copia              si está en R2, los bytes (application/octet-stream), con su ETag
//   POST   /v1/clinicas/:id/copia/subida       empieza a subir una copia (If-None-Match o If-Match, como el PUT)
//                                              → { version, upload, partBytes }
//   PUT    /v1/clinicas/:id/copia/subida/:versión/:n?id=…   el trozo n (1, 2…), de partBytes justos menos el
//                                              último → { part, etag }
//   POST   /v1/clinicas/:id/copia/subida/:versión/fin?id=…&seq=N   { parts: [{ part, etag }], size } → la junta (si
//                                              ocupa size bytes) y pasa a ser
//                                              la vigente (con la misma condición): { version, size, updatedAt,
//                                              epoch, base }
//   DELETE /v1/clinicas/:id/copia/subida/:versión?id=…      deja la subida (R2 borra solo las que nadie acaba a
//                                              los 7 días)
//   GET    /v1/clinicas/:id/recuperacion       { blob, updatedAt } (administrador): la clave de la copia cerrada con el
//                                              código de recuperación de la clínica (sin el código no sirve de nada)
//   PUT    /v1/clinicas/:id/recuperacion       { blob } → la guarda (administrador)
//   POST   /v1/clinicas/:id/recuperar          deshace el borrado de la clínica en los 30 días siguientes (administrador)
//   GET    /v1/clinicas/:id/registro           { entries: [{ at, actor, action, target }] | null } (administrador): quién
//                                              hizo qué, sin contenido (audit.js); null si falta la tabla
//   GET    /v1/proveedor                       quien gestiona el servidor (OPERATOR_EMAILS): las clínicas (nombre,
//                                              equipo, tamaño, último uso, estado), las altas y las bajas; nunca pacientes
//   PUT    /v1/proveedor/altas/:correo         da de alta a quien puede crear clínicas (además de ALLOWED_EMAILS)
//   DELETE /v1/proveedor/altas/:correo         se la quita (las clínicas que ya creó siguen)
//   POST   /v1/proveedor/clinicas/:id/suspender  { suspended } → suspende (no se sube nada; se puede bajar) o reactiva
//   POST   /v1/proveedor/clinicas/:id/recuperar  deshace el borrado de una clínica en sus 30 días
//   GET    /v1/proveedor/contrato              { html }: el borrador del contrato de encargado del tratamiento
//   GET    /v1/proveedor/peticiones            { configured, today, errors, since, limit, warnAt, error? }: las
//                                              peticiones de hoy de toda la cuenta (estadísticas de Cloudflare)
//   POST   /v1/proveedor/solicitudes/:correo   { accept } → acepta (puede dar de alta su clínica) o rechaza una solicitud
//   DELETE /v1/proveedor/solicitudes/:correo   la borra (podrá volver a pedirlo)
//   Formularios para el paciente (anamnesis o cuestionarios que rellena desde su móvil con un enlace):
//   POST   /v1/clinicas/:id/formularios        { id, request, expiresAt } → deja el formulario cifrado (equipo)
//   GET    /v1/clinicas/:id/formularios        { forms: [{ id, response, answeredAt }] }: los ya respondidos (equipo)
//   DELETE /v1/clinicas/:id/formularios/:fid   recogido (se borran las respuestas y el formulario; queda que ya se
//                                              respondió) o anulado (se borra entero) (equipo; 204 aunque no estuviera)
//   GET    /v1/formularios/:fid                { request, expiresAt, answered } SIN sesión: lo abre el paciente
//   POST   /v1/formularios/:fid/respuesta      { response } SIN sesión: sus respuestas, cifradas, una sola vez
//   Documentos (los informes en PDF de cada paciente), cifrados en el dispositivo y guardados en R2 (si hay enlace DOCS):
//   GET    /v1/clinicas/:id/documentos         { enabled, count, used, total, cap, warnAt, maxBytes } (equipo):
//                                              lo que ocupan los de la clínica y el almacén entero (el tope es de todo)
//   PUT    /v1/clinicas/:id/documentos/:did    guarda un documento cifrado (bytes; equipo); si ya está, no lo repite
//   GET    /v1/clinicas/:id/documentos/:did    lo baja (bytes; equipo; también suspendida)
//   DELETE /v1/clinicas/:id/documentos/:did    lo borra (equipo; 204 aunque no estuviera)
//   POST   /v1/clinicas/:id/documentos/:did/guardar  se queda con uno que subió un paciente (si no, se borra al
//                                              recoger o anular su formulario)
//   PUT    /v1/formularios/:fid/documentos/:n  SIN sesión: el documento n (1, 2…) del paciente, cifrado con la clave
//                                              del enlace; solo en los formularios que piden documentos (maxDocs)
//   /v1/copia y /v1/copia/info                 lo mismo con la copia personal de cada cuenta de ALLOWED_EMAILS
//                                              (versiones anteriores de la app, sin clínicas)
// Una clínica tiene siempre al menos un administrador: no se puede quitar ni bajar al último.
// Borrar una clínica (DELETE /v1/clinicas/:id, con la declaración de quien la borra) la deja 30 días en la papelera:
// nadie puede usarla, pero se puede recuperar entera; después se borra para siempre (al pasar por /v1/yo o por el
// panel del proveedor). Una clínica suspendida no puede subir nada, pero sí bajar su copia.
//
// Sincronización por cambios: en vez de subir y bajar la copia entera en cada cambio, cada dispositivo sube solo lo
// que ha cambiado (un lote cifrado con número correlativo) y baja lo de los demás. La primera vez que una versión
// nueva de la app sincroniza una clínica, la pasa a este modo (sube la copia con ?v=2&seq=0); desde entonces las
// versiones anteriores de la app reciben 426 («actualiza la app») en las rutas de la copia.
//
// Copia en R2: con almacén R2, la app nueva sube la copia entera de la clínica allí, por trozos («copias/clinic:<id>/
// <versión>»), y en heads se apunta con parts = 0 y su tamaño en bytes. Desde entonces, las versiones de la app que no
// saben leerla (sin &trozos=1) reciben 426 en las rutas de la copia. Sin almacén, todo sigue en D1 como antes. La
// copia cuenta para lo que ocupa el almacén, pero nunca se rechaza por el tope: los documentos sí.
//
// Enlace a la base D1: DB. Enlace a R2 (opcional): DOCS, el almacén de los documentos y de las copias; sin él, la app
// no ofrece documentos. Variables: GOOGLE_CLIENT_ID, ALLOWED_EMAILS, ALLOWED_ORIGINS, OPERATOR_EMAILS (quien gestiona
// el servidor: ve el panel del proveedor), DOCS_CAP_GB (opcional: el tope del almacén en GB; 10 si no está) y D1_CAP_MB
// (opcional: lo que puede ocupar la base, para avisar en el panel; 500 si no está, lo del plan gratuito). Para ver en
// el panel las peticiones de hoy: CF_ACCOUNT_ID (el ID de la cuenta) y el secreto CF_API_TOKEN (un token de Cloudflare
// de solo lectura, «Account Analytics: Read»); DAILY_REQUESTS (opcional: 100 000 si no está; 0 en el plan de pago,
// que no tiene límite al día).
// Nunca se escribe en el registro el contenido de una petición ni el token.

// Los tipos que comparten los módulos del servidor (solo JSDoc: no hay código).

/**
 * @typedef {object} D1Result
 * @property {Record<string, unknown>[]} [results]
 * @property {{ changes?: number, size_after?: number }} [meta]
 */
/**
 * @typedef {{
 *   bind(...values: unknown[]): D1Statement,
 *   run(): Promise<D1Result>,
 *   all(): Promise<D1Result>,
 *   first(): Promise<Record<string, unknown> | null>,
 * }} D1Statement
 */
/** @typedef {{ prepare(sql: string): D1Statement, batch(statements: D1Statement[]): Promise<D1Result[]> }} D1Database */
/**
 * Una subida por trozos a R2.
 * @typedef {{
 *   uploadId: string,
 *   uploadPart(partNumber: number, value: Uint8Array): Promise<{ partNumber: number, etag: string }>,
 *   complete(parts: { partNumber: number, etag: string }[]): Promise<{ size: number }>,
 *   abort(): Promise<void>,
 * }} R2MultipartUpload
 */
/**
 * La parte de un almacén R2 que se usa.
 * @typedef {{
 *   put(key: string, value: Uint8Array): Promise<unknown>,
 *   get(key: string): Promise<{ body: ReadableStream, size: number } | null>,
 *   delete(keys: string | string[]): Promise<void>,
 *   createMultipartUpload(key: string): Promise<R2MultipartUpload>,
 *   resumeMultipartUpload(key: string, uploadId: string): R2MultipartUpload,
 * }} R2Bucket
 */
/**
 * @typedef {object} Env
 * @property {D1Database} DB
 * @property {R2Bucket} [DOCS] el almacén de los documentos (R2, en la UE); sin él no hay documentos
 * @property {string} [GOOGLE_CLIENT_ID] el ID de cliente de Google de la app
 * @property {string} [ALLOWED_EMAILS] correos que pueden crear clínicas, separados por comas o espacios (vacío: nadie)
 * @property {string} [ALLOWED_ORIGINS] direcciones de la app, separadas por comas (solo https; http://localhost solo con DEV)
 * @property {string} [DEV] "1" en un servidor de pruebas: admite http://localhost en ALLOWED_ORIGINS
 * @property {string} [OPERATOR_EMAILS] correos de quien gestiona el servidor (el panel del proveedor)
 * @property {string} [DOCS_CAP_GB] el tope del almacén R2, en GB (10 si no está)
 * @property {string} [CLINIC_DOCS_CAP_GB] el tope de documentos de cada clínica, en GB (5 si no está)
 * @property {string} [D1_CAP_MB] lo que puede ocupar la base D1, en MB, para los avisos del panel (500 si no está)
 * @property {string} [CF_ACCOUNT_ID] el ID de la cuenta de Cloudflare, para leer sus estadísticas
 * @property {string} [CF_API_TOKEN] token de Cloudflare de solo lectura (Account Analytics: Read); un secreto
 * @property {string} [DAILY_REQUESTS] peticiones al día del plan (100 000 si no está; 0: sin límite al día)
 */
/**
 * Quién ha entrado. `expiresIn`: segundos que le quedan al token (para no guardarlo más tiempo).
 * @typedef {{ sub: string, email: string, expiresIn?: number }} Identity
 */
/**
 * Lo que las pruebas pueden cambiar. `verifyToken` rechaza si el token no vale (401); por defecto pregunta a Google.
 * @typedef {object} Deps
 * @property {(token: string, env: Env) => Promise<Identity>} [verifyToken]
 * @property {() => number} [now] milisegundos, como Date.now
 * @property {typeof fetch} [fetch] para preguntar a la API de Cloudflare (las pruebas la cambian)
 */
/**
 * La copia vigente de una cuenta. `chars`: caracteres de su texto base64 (la columna `size`). Con parts = 0, la
 * copia está en R2 y `chars` son sus bytes.
 * @typedef {{ version: string, parts: number, chars: number, updatedAt: string }} Head
 */

/**
 * @typedef {{ epoch: string, seq: number }} Base
 * La sincronización por cambios de una copia: desde qué cambio la copia entera ya lo lleva todo (seq) y su época.
 */

// ---------- Límites y constantes ----------

/**
 * La versión de este servidor (el día del último cambio; «.2» si es el segundo de ese día). La app la compara con la que espera
 * (src/cloud/serverStatus.ts) y, si es anterior, avisa a quien gestiona el servidor de que pegue el worker.js nuevo.
 */
const SERVER_VERSION = "2026-12-09";

/** Las copias cifradas por la app (src/cloud/crypt.ts) empiezan por «CENITENC1»: en base64, así. */
const MAGIC = "Q0VOSVRFTkMx";

/** Caracteres por trozo (1 MB, todo ASCII): D1 no admite filas de más de 2 MB. */
const PART_CHARS = 1_000_000;

/** Tamaño máximo de una copia: 50 MB, en caracteres de base64. */
const MAX_CHARS = Math.ceil((50 * 1024 * 1024) / 3) * 4;

/** Trozos por viaje a D1, al escribir y al leer. */
const PARTS_PER_TRIP = 4;

/** La copia en R2: empieza por «CENITENC2» (cifrada por trozos, src/cloud/crypt.ts) y se sube en trozos de 8 MiB. */
const COPY_MAGIC = new TextEncoder().encode("CENITENC2");

const COPY_PART_BYTES = 8 * 1024 * 1024;

/** Tamaño máximo de una copia en R2: de sobra (una clínica de 10.000 pacientes ocupa unos 54 MB). */
const MAX_COPY_BYTES = 2 * 1024 * 1024 * 1024;

/** Lotes de cambios por respuesta, y caracteres como mucho (se piden los siguientes con «more»). */
const DELTAS_PER_TRIP = 100;

const DELTA_TRIP_CHARS = 3_000_000;

/** Días que una clínica borrada se puede recuperar antes de borrarse para siempre. */
const DELETE_GRACE_DAYS = 30;

/** Solicitudes de acceso pendientes como mucho (para que nadie llene la base pidiendo sin parar). */
const MAX_PENDING_REQUESTS = 200;

/** Solicitudes nuevas al día (UTC) en todo el servidor, y pendientes a la vez de un mismo dominio de empresa. */
const MAX_REQUESTS_PER_DAY = 20;
const MAX_PENDING_PER_DOMAIN = 3;

/** Correos personales: muchas personas distintas comparten dominio, así que no cuentan para el tope por dominio. */
const PERSONAL_DOMAINS = new Set([
  "gmail.com",
  "googlemail.com",
  "hotmail.com",
  "hotmail.es",
  "outlook.com",
  "outlook.es",
  "live.com",
  "msn.com",
  "yahoo.com",
  "yahoo.es",
  "icloud.com",
  "me.com",
  "protonmail.com",
  "proton.me",
]);

/** Personas como mucho en el equipo de una clínica. */
const MAX_MEMBERS = 100;

// Formularios para el paciente: la app los cifra con una clave que va solo en el enlace (después de «#», que el
// navegador no manda al servidor), así que aquí no hay más que bytes ilegibles. El id lo pone la app al azar.
const FORM_ID = /^[A-Za-z0-9_-]{22,64}$/;

/** Caracteres del formulario cifrado y de las respuestas cifradas (base64). */
const MAX_FORM_CHARS = 200_000;

const MAX_ANSWER_CHARS = 400_000;

/** Un enlace vale como mucho estos días; las respuestas que nadie recoge se borran a los 60. */
const MAX_FORM_DAYS = 30;

const KEEP_ANSWERS_DAYS = 60;

/** Formularios sin recoger a la vez en una clínica. */
const MAX_OPEN_FORMS = 500;

// Documentos: la app los cifra antes de subirlos («CENITDOC1», vector de inicio y AES-GCM) con una clave que solo está
// en la base de la clínica (o en el enlace del paciente), así que en R2 solo hay bytes ilegibles. Cada uno se guarda
// en R2 como «<clínica>/<id>» y en la tabla documents se apunta lo que ocupa, para el tope de todo el almacén.
const DOC_MAGIC = new TextEncoder().encode("CENITDOC1");

/** Id de un documento: el que pone la app al azar, o «<formulario>.<n>» si lo subió un paciente con su enlace. */
const DOC_ID = /^[A-Za-z0-9_-]{22,64}(\.(?:[1-9]|10))?$/;

/** Un documento, como mucho: 5 MB y lo que añade el cifrado (con margen). */
const MAX_DOC_BYTES = 5 * 1024 * 1024 + 64 * 1024;

/** Tope de todo el almacén si no se dice otro con DOCS_CAP_GB (el nivel gratuito de R2 es de 10 GB al mes). */
const DOCS_CAP_GB = 10;

/** Desde qué parte del tope se avisa (en la app y en el panel del proveedor). */
const WARN_SHARE = 0.7;

/** Lo que puede ocupar la base D1, en MB, si no se dice otro con D1_CAP_MB: 500 en el plan gratuito (10 000 de pago). */
const D1_CAP_MB = 500;

/** Peticiones al día del plan gratuito de Workers, para toda la cuenta (se ponen a cero a las 00:00 UTC). */
const DAILY_REQUESTS = 100_000;

/** Documentos que puede subir un paciente con un mismo enlace, como mucho. */
const MAX_DOCS_PER_FORM = 10;

/** Documentos de pacientes sin recoger que se limpian en cada pasada. */
const DOC_PURGE_BATCH = 100;

/** Tokens comprobados que se recuerdan, y durante cuánto como mucho (segundos). */
const CACHE_ENTRIES = 200;

const CACHE_SECONDS = 60;

/** Subidas de la copia por trozos abiertas a la vez en una clínica, y días que vale una (R2 tira las que nadie acaba). */
const MAX_OPEN_UPLOADS = 5;
const UPLOAD_DAYS = 7;

/** Lotes de cambios sin juntar en una clínica (la app sube la copia entera a los 200 o 2 MB; esto solo frena abusos). */
const MAX_DELTAS = 2000;

/** Lo que pueden ocupar los documentos de una clínica si CLINIC_DOCS_CAP_GB no dice otra cosa (GB). */
const CLINIC_DOCS_CAP_GB = 5;

/** Veces que el paciente puede cambiar un documento que ya ha subido con su enlace (antes de enviar el formulario). */
const MAX_DOC_REWRITES = 5;

export default {
  /**
   * @param {Request} request
   * @param {Env} env
   * @param {unknown} _ctx
   */
  fetch(request, env, _ctx) {
    return handle(request, env);
  },
};

/** Solo para las pruebas: el tope de peticiones por IP vuelve a cero (cloudflare/src/ratelimit.js). */
export function resetLimitsForTests() {
  resetRateLimits();
  resetGoogleKeys();
  resetStoredBytes();
  resetAlerts();
}

/**
 * Atiende una petición. Las pruebas pasan `deps` para no llamar a Google.
 * @param {Request} request
 * @param {Env} env
 * @param {Deps} [deps]
 * @returns {Promise<Response>}
 */
export async function handle(request, env, deps = {}) {
  const now = deps.now ?? Date.now;
  const started = Date.now();
  const verifyToken = deps.verifyToken ?? verifyGoogleToken;
  const cors = corsHeaders(request, env);
  /** @type {Response} */
  let response;
  try {
    response = await route(request, env, { verifyToken, now, fetch: deps.fetch }, cors !== null);
  } catch (err) {
    if (err instanceof HttpError) {
      response = json(err.status, { error: err.message, ...err.extra });
    } else {
      // Solo el tipo y el mensaje del error: nunca el contenido de la petición ni el token.
      console.error("Error interno:", err instanceof Error ? `${err.name}: ${err.message.slice(0, 200)}` : "desconocido");
      response = json(500, { error: "Error interno del servidor. Inténtalo de nuevo en unos minutos." });
    }
  }
  response.headers.set("Cache-Control", "no-store");
  // El navegador no adivina el tipo: lo que dice ser texto o JSON no se ejecuta nunca como otra cosa.
  response.headers.set("X-Content-Type-Options", "nosniff");
  if (cors) for (const [name, value] of Object.entries(cors)) response.headers.set(name, value);
  // Lo técnico de la petición, sin datos (activity.js); y los rechazos, para el panel del proveedor.
  logRequest(request.method, new URL(request.url).pathname, response.status, Date.now() - started);
  noteStatus(response.status, now());
  await flushAlerts(env.DB, now());
  return response;
}

/**
 * @param {Request} request
 * @param {Env} env
 * @param {{ verifyToken: NonNullable<Deps["verifyToken"]>, now: () => number, fetch?: typeof fetch }} deps
 * @param {boolean} originAllowed
 * @returns {Promise<Response>}
 */
async function route(request, env, deps, originAllowed) {
  const path = new URL(request.url).pathname.replace(/\/+$/, "");
  const method = request.method;

  if (method === "OPTIONS") {
    if (!originAllowed) throw new HttpError(403, "Esta dirección no tiene permiso para usar el servidor (ALLOWED_ORIGINS).");
    return new Response(null, { status: 204 });
  }
  if (path === "/v1/salud" && method === "GET") {
    hit("public", clientIp(request), PUBLIC_PER_MINUTE, deps.now());
    return health(env);
  }

  // Lo que abre el paciente con su enlace: sin sesión (no tiene cuenta), con el id del formulario.
  const pub = /^\/v1\/formularios\/([A-Za-z0-9_-]{22,64})(\/respuesta)?$/.exec(path);
  if (pub) hit("public", clientIp(request), PUBLIC_PER_MINUTE, deps.now());
  if (pub) return publicForm(request, database(env), /** @type {string} */ (pub[1]), pub[2] !== undefined, deps.now);
  const pubDoc = /^\/v1\/formularios\/([A-Za-z0-9_-]{22,64})\/documentos\/([1-9]|10)$/.exec(path);
  if (pubDoc) {
    if (method !== "PUT") throw notFound();
    hit("public", clientIp(request), PUBLIC_PER_MINUTE, deps.now());
    return publicFormDoc(request, env, /** @type {string} */ (pubDoc[1]), Number(pubDoc[2]), deps.now);
  }

  // La copia personal (versiones anteriores de la app): solo las cuentas de ALLOWED_EMAILS.
  if (path === "/v1/copia" || path === "/v1/copia/info") {
    if (!copyMethod(path.slice(3), method)) throw notFound();
    const who = await authenticate(request, env, deps);
    if (!(await canCreate(env, database(env), who))) throw new HttpError(403, "Esta cuenta de Google no tiene permiso para usar el servidor de la clínica.");
    return copyRoute(request, database(env), who.sub, path.endsWith("/info"), deps.now);
  }

  if (path === "/v1/yo" && method === "GET") return me(database(env), env, await authenticate(request, env, deps), deps.now);
  if (path === "/v1/solicitud" && ["POST", "DELETE"].includes(method)) return accessRequest(request, env, await authenticate(request, env, deps), deps.now);
  if (path === "/v1/proveedor" || path.startsWith("/v1/proveedor/")) return operatorRoute(request, env, deps, path.slice("/v1/proveedor".length));
  if (path === "/v1/clinicas" && method === "POST") {
    const who = await authenticate(request, env, deps);
    if (!(await canCreate(env, database(env), who))) throw new HttpError(403, "Tu cuenta no puede crear clínicas en este servidor: pide que te den de alta.");
    return createClinic(request, database(env), who, deps.now);
  }

  const m = /^\/v1\/clinicas\/([A-Za-z0-9-]{1,64})(\/.*)?$/.exec(path);
  if (!m) throw notFound();
  const id = /** @type {string} */ (m[1]);
  const rest = m[2] ?? "";
  const member = /^\/miembros\/([^/]+)$/.exec(rest);
  const form = /^\/formularios\/([A-Za-z0-9_-]{22,64})$/.exec(rest);
  const doc = /^\/documentos\/([^/]+?)(\/guardar)?$/.exec(rest);
  const upload = /^\/copia\/subida(?:\/([0-9a-f-]{36})(?:\/([1-9]\d{0,4}|fin))?)?$/.exec(rest);
  const known =
    (rest === "" && ["PATCH", "DELETE"].includes(method)) ||
    (rest === "/miembros" && method === "GET") ||
    (member !== null && ["PUT", "DELETE"].includes(method)) ||
    (rest === "/recuperacion" && ["GET", "PUT"].includes(method)) ||
    (rest === "/recuperar" && method === "POST") ||
    (rest === "/registro" && method === "GET") ||
    copyMethod(rest, method) ||
    (rest === "/copia/cambios" && ["GET", "POST"].includes(method)) ||
    (upload !== null && method === (!upload[1] || upload[2] === "fin" ? "POST" : upload[2] ? "PUT" : "DELETE")) ||
    (rest === "/formularios" && ["GET", "POST"].includes(method)) ||
    (form !== null && method === "DELETE") ||
    (rest === "/documentos" && method === "GET") ||
    (doc !== null && !doc[2] && ["GET", "PUT", "DELETE"].includes(method)) ||
    (doc !== null && !!doc[2] && method === "POST");
  if (!known) throw notFound();

  const who = await authenticate(request, env, deps);
  const db = database(env);
  // Quien no es del equipo no sabe ni si la clínica existe.
  // El papel y el estado de la clínica, en un solo viaje a la base (esta ruta la usa cada dispositivo cada minuto).
  // Con la cuenta de Google que entró la primera vez con ese correo (su «sub», que no cambia): si con el mismo correo
  // entra otra cuenta (un correo de empresa reasignado, una cuenta borrada y creada otra vez), no pasa.
  const email = who.email.trim().toLowerCase();
  const row = await db
    .prepare(
      `SELECT m.role, s.suspended_at, s.deleted_at, ms.sub FROM members m LEFT JOIN clinic_status s ON s.clinic_id = m.clinic_id
       LEFT JOIN member_subs ms ON ms.clinic_id = m.clinic_id AND ms.email = m.email WHERE m.clinic_id = ? AND m.email = ?`,
    )
    .bind(id, email)
    .first();
  if (!row) throw new HttpError(403, "Tu cuenta no forma parte de esta clínica.");
  if (row.sub === null || row.sub === undefined) {
    await db.prepare("INSERT OR IGNORE INTO member_subs (clinic_id, email, sub, since) VALUES (?, ?, ?, ?)").bind(id, email, who.sub, new Date(deps.now()).toISOString()).run();
  } else if (row.sub !== who.sub) {
    // Queda en el registro de la clínica (lo ve quien la administra), una vez por hora como mucho.
    await audit(db, { clinicId: id, actor: email, action: "otra_cuenta", now: deps.now(), oncePerHour: true });
    throw new HttpError(403, "Esta cuenta de Google no es la que se añadió a la clínica con este correo. Pide a quien la administra que te quite del equipo y te vuelva a añadir.");
  }
  const role = row.role === "admin" ? "admin" : "member";
  /** Apunta en el registro de la clínica lo que acaba de hacer quien llama. */
  const log = (/** @type {string} */ action, target = "") => audit(db, { clinicId: id, actor: email, action, target, now: deps.now() });
  const admin = () => {
    if (role !== "admin") throw new HttpError(403, "Solo quien administra la clínica puede hacerlo.");
  };
  const status = { suspendedAt: row.suspended_at ? String(row.suspended_at) : null, deletedAt: row.deleted_at ? String(row.deleted_at) : null };
  if (rest === "/recuperar") {
    admin();
    if (!status?.deletedAt) return json(200, { restored: false });
    await db.prepare("UPDATE clinic_status SET deleted_at = NULL, deleted_by = NULL, declaration = NULL, purge_after = NULL WHERE clinic_id = ?").bind(id).run();
    await log("recuperada");
    return json(200, { restored: true });
  }
  if (status?.deletedAt) throw new HttpError(410, "Esta clínica está borrada. Quien la administraba puede recuperarla durante 30 días.");
  // Suspendida: se puede mirar y bajar la copia (la clínica tiene que poder conservar sus historias), pero no cambiar nada.
  const writes = method !== "GET";
  if (status?.suspendedAt && writes && rest !== "") {
    throw new HttpError(423, "La clínica está suspendida: no se guardan cambios en el servidor. Habla con quien os da la app.");
  }

  if (rest === "" && method === "PATCH") {
    admin();
    const name = clinicName(await readJson(request));
    await db.prepare("UPDATE clinics SET name = ? WHERE id = ?").bind(name, id).run();
    await log("nombre", name);
    return json(200, { id, name, role });
  }
  if (rest === "" && method === "DELETE") {
    admin();
    // A la papelera, con la declaración de quien la borra; se borra del todo a los 30 días.
    const body = await readJson(request);
    const declaration = typeof body === "object" && body !== null && "declaration" in body && typeof body.declaration === "string" ? body.declaration.trim() : "";
    if (declaration.length < 20 || declaration.length > 4000) throw new HttpError(400, "Falta la declaración de quien borra la clínica.");
    const at = new Date(deps.now());
    const purge = new Date(at.getTime() + DELETE_GRACE_DAYS * 86_400_000);
    await db
      .prepare(
        `INSERT INTO clinic_status (clinic_id, deleted_at, deleted_by, declaration, purge_after) VALUES (?, ?, ?, ?, ?)
         ON CONFLICT (clinic_id) DO UPDATE SET deleted_at = excluded.deleted_at, deleted_by = excluded.deleted_by,
           declaration = excluded.declaration, purge_after = excluded.purge_after`,
      )
      .bind(id, at.toISOString(), who.email.trim().toLowerCase(), declaration, purge.toISOString())
      .run();
    await log("borrada");
    return json(200, { purgeAfter: purge.toISOString() });
  }
  if (rest === "/recuperacion") {
    admin();
    if (method === "GET") {
      const row = await db.prepare("SELECT blob, updated_at FROM recovery WHERE clinic_id = ?").bind(id).first();
      return json(200, { blob: row ? String(row.blob) : null, updatedAt: row ? String(row.updated_at) : null });
    }
    const body = await readJson(request);
    const blob = typeof body === "object" && body !== null && "blob" in body && typeof body.blob === "string" ? body.blob : "";
    if (!blob || blob.length > 4000) throw new HttpError(400, "Falta la clave de recuperación.");
    const at = new Date(deps.now()).toISOString();
    await db
      .prepare("INSERT INTO recovery (clinic_id, blob, updated_at) VALUES (?, ?, ?) ON CONFLICT (clinic_id) DO UPDATE SET blob = excluded.blob, updated_at = excluded.updated_at")
      .bind(id, blob, at)
      .run();
    await log("clave_recuperacion");
    return json(200, { updatedAt: at });
  }
  if (rest === "/miembros") {
    const { results = [] } = await db
      .prepare("SELECT email, role, added_at FROM members WHERE clinic_id = ? ORDER BY role = 'admin' DESC, email")
      .bind(id)
      .all();
    return json(200, { members: results.map((r) => ({ email: String(r.email), role: String(r.role), addedAt: String(r.added_at) })) });
  }
  if (member) {
    let email;
    try {
      email = normalEmail(decodeURIComponent(/** @type {string} */ (member[1])));
    } catch {
      throw new HttpError(400, "Ese correo no es válido.");
    }
    if (method === "PUT") {
      admin();
      const res = await putMember(request, db, id, email, who, deps.now);
      const added = /** @type {{ role?: string }} */ (await res.clone().json());
      await log("miembro", `${email} · ${added.role === "admin" ? "administra" : "miembro"}`);
      return res;
    }
    if (email !== normalEmail(who.email)) admin();
    const res = await removeMember(db, id, email);
    await log(email === normalEmail(who.email) ? "salio" : "baja", email);
    return res;
  }
  if (rest === "/formularios" || form) return clinicForms(request, db, env.DOCS, id, form?.[1] ?? null, who, deps.now);
  if (rest === "/documentos") return docsUsage(db, env, id);
  if (doc) {
    const res = await clinicDoc(request, db, env, id, /** @type {string} */ (doc[1]), !!doc[2], deps.now);
    if (method === "DELETE") await log("archivo_borrado", /** @type {string} */ (doc[1]));
    return res;
  }
  if (rest === "/registro") {
    admin();
    return json(200, { entries: await auditLog(db, id) });
  }
  // La copia de la clínica: todo el equipo la baja y la sube; borrarla, solo quien administra.
  if (rest === "/copia" && method === "DELETE") {
    admin();
    const res = await clinicCopy(request, db, env.DOCS, clinicOwner(id), rest, deps.now);
    await log("copia_borrada");
    return res;
  }
  return clinicCopy(request, db, env.DOCS, clinicOwner(id), rest, deps.now);
}

// ---------- La copia de una clínica: rutas, trozos en R2 y cambios ----------

/**
 * @param {D1Database} db
 * @param {string} owner
 * @returns {Promise<Base | null>}
 */
async function getBase(db, owner) {
  const row = await db.prepare("SELECT epoch, seq FROM delta_base WHERE owner = ?").bind(owner).first();
  return row ? { epoch: String(row.epoch), seq: Number(row.seq) } : null;
}

const OLD_APP =
  "Esta clínica usa ya la sincronización nueva: actualiza la app en este dispositivo (ciérrala del todo y vuelve a abrirla). Lo que tengas sin subir se sube al actualizar.";

/**
 * La copia de una clínica, con la sincronización por cambios (?v=2) o como en las versiones anteriores de la app.
 * @param {Request} request
 * @param {D1Database} db
 * @param {R2Bucket | undefined} docs el almacén R2, si lo hay: allí va la copia de la app nueva (&trozos=1)
 * @param {string} owner
 * @param {string} rest «/copia», «/copia/info», «/copia/cambios» o «/copia/subida…»
 * @param {() => number} now
 */
async function clinicCopy(request, db, docs, owner, rest, now) {
  const params = new URL(request.url).searchParams;
  const v2 = params.get("v") === "2";
  // La app que sabe leer la copia en R2. Las anteriores no: si la copia está allí, tienen que actualizarse.
  const pieces = v2 && params.get("trozos") === "1";
  const base = await getBase(db, owner);
  // Una versión anterior de la app no sabe de los cambios: si sube o baja la copia entera, se pierde lo de los demás.
  if (base && !v2) throw new HttpError(426, OLD_APP);
  if (!v2) {
    if (rest === "/copia/cambios" || upload(rest)) throw notFound();
    return copyRoute(request, db, owner, rest.endsWith("/info"), now);
  }
  if (!pieces) {
    if (upload(rest)) throw notFound();
    if ((await getHead(db, owner))?.parts === 0) throw new HttpError(426, OLD_APP);
  }
  if (upload(rest)) return copyUpload(request, db, docs, owner, rest, params, now);

  if (rest === "/copia/info") {
    const head = await getHead(db, owner);
    // Y cuántas respuestas de pacientes esperan: así la app no tiene que preguntarlo aparte cada minuto.
    const stats = await db
      .prepare(
        `SELECT count(*) AS n, coalesce(sum(length(data)), 0) AS chars, max(seq) AS last,
                (SELECT count(*) FROM patient_forms WHERE clinic_id = ? AND response IS NOT NULL) AS forms
           FROM deltas WHERE owner = ?`,
      )
      .bind(owner.slice("clinic:".length), owner)
      .first();
    return json(200, {
      version: head?.version ?? null,
      size: head ? headBytes(head) : 0,
      updatedAt: head?.updatedAt ?? null,
      ...(pieces ? { pieces: !!docs } : {}),
      epoch: base?.epoch ?? null,
      base: base?.seq ?? null,
      last: Math.max(Number(stats?.last ?? 0), base?.seq ?? 0),
      deltas: Number(stats?.n ?? 0),
      deltaSize: approxBytes(Number(stats?.chars ?? 0)),
      forms: Number(stats?.forms ?? 0),
    });
  }

  if (rest === "/copia/cambios") {
    if (!base) throw new HttpError(409, "Esta clínica aún no usa la sincronización por cambios: sube primero la copia entera.");
    if (request.method === "POST") {
      const text = await readText(request, PART_CHARS, () => new HttpError(413, "El lote de cambios es demasiado grande: la app tiene que partirlo."));
      if (!(text.length > MAGIC.length && text.startsWith(MAGIC))) throw new HttpError(415, "Solo se guardan copias cifradas.");
      // El número siguiente al último que hay (o al de la copia entera, si ya se borraron los anteriores).
      // Con un tope de lotes sin juntar (la app sube la copia entera mucho antes): comprobado en la misma orden.
      const row = await db
        .prepare(
          `INSERT INTO deltas (owner, seq, data, created_at)
           SELECT ?, max(coalesce((SELECT max(seq) FROM deltas WHERE owner = ?), 0), coalesce((SELECT seq FROM delta_base WHERE owner = ?), 0)) + 1, ?, ?
           WHERE (SELECT count(*) FROM deltas WHERE owner = ?) < ?
           RETURNING seq`,
        )
        .bind(owner, owner, owner, text, new Date(now()).toISOString(), owner, MAX_DELTAS)
        .first();
      if (!row) throw new HttpError(507, "Hay demasiados cambios sin juntar en el servidor: la app tiene que subir la copia entera.");
      return json(200, { seq: Number(row?.seq) });
    }
    const since = Number(params.get("desde") ?? "0");
    if (!Number.isSafeInteger(since) || since < 0) throw new HttpError(400, "«desde» tiene que ser un número.");
    // Si la copia entera ya lleva lo que pide (y lo anterior se ha borrado), tiene que bajarse la copia.
    if (since < base.seq) return json(200, { epoch: base.epoch, base: base.seq, deltas: [], more: false });
    // Primero solo cuánto ocupa cada lote (uno más de los que caben, para saber si quedan), y después se leen solo los
    // que caben en este viaje: así nunca se cargan en memoria lotes que no se van a mandar.
    const { results: sizes = [] } = await db
      .prepare("SELECT seq, length(data) AS chars FROM deltas WHERE owner = ? AND seq > ? ORDER BY seq LIMIT ?")
      .bind(owner, since, DELTAS_PER_TRIP + 1)
      .all();
    let take = 0;
    let chars = 0;
    for (const r of sizes.slice(0, DELTAS_PER_TRIP)) {
      if (take && chars + Number(r.chars) > DELTA_TRIP_CHARS) break;
      take++;
      chars += Number(r.chars);
    }
    const last = take ? Number(sizes[take - 1]?.seq) : since;
    const { results = [] } = take
      ? await db.prepare("SELECT seq, data FROM deltas WHERE owner = ? AND seq > ? AND seq <= ? ORDER BY seq").bind(owner, since, last).all()
      : { results: [] };
    const deltas = results.map((r) => ({ seq: Number(r.seq), data: String(r.data) }));
    return json(200, { epoch: base.epoch, base: base.seq, deltas, more: take < sizes.length });
  }

  if (request.method === "PUT") {
    const seq = seqOf(params);
    const res = await writeCopy(request, db, owner, now, docs);
    const body = /** @type {Record<string, unknown>} */ (await res.json());
    return json(200, { ...body, ...(await settleDeltas(db, owner, seq)) }, { ETag: res.headers.get("ETag") ?? "" });
  }
  if (request.method === "GET") {
    const copy = await readR2Copy(db, docs, owner);
    if (copy) return copy;
  }
  if (request.method === "DELETE") {
    // Sin copia no hay base: la próxima subida empieza otra época, y los dispositivos vuelven a empezar.
    const head = await getHead(db, owner);
    if (head?.parts === 0 && docs) await docs.delete(copyKey(owner, head.version));
    await db.batch([db.prepare("DELETE FROM deltas WHERE owner = ?").bind(owner), db.prepare("DELETE FROM delta_base WHERE owner = ?").bind(owner)]);
  }
  return copyRoute(request, db, owner, false, now);
}

/** Si es una de las rutas de la subida por trozos. */
const upload = (/** @type {string} */ rest) => rest.startsWith("/copia/subida");

/** Dónde está en R2 la copia `version` de una clínica. */
const copyKey = (/** @type {string} */ owner, /** @type {string} */ version) => `copias/${owner}/${version}`;

/** Los bytes de una copia: en R2 (parts = 0), los que son; en D1, los de su base64. */
const headBytes = (/** @type {Head} */ head) => (head.parts === 0 ? head.chars : approxBytes(head.chars));

/** @param {URLSearchParams} params */
function seqOf(params) {
  const seq = Number(params.get("seq"));
  if (!params.has("seq") || !Number.isSafeInteger(seq) || seq < 0) throw new HttpError(400, "Falta «seq»: hasta qué cambio lleva esta copia.");
  return seq;
}

/**
 * Una copia entera nueva ya lleva los cambios hasta `seq`: esos sobran. La primera vez, la clínica pasa a la
 * sincronización por cambios. Devuelve su época y hasta dónde llega.
 * @param {D1Database} db
 * @param {string} owner
 * @param {number} seq
 */
async function settleDeltas(db, owner, seq) {
  await db.batch([
    db
      .prepare("INSERT INTO delta_base (owner, epoch, seq) VALUES (?, ?, ?) ON CONFLICT (owner) DO UPDATE SET seq = max(seq, excluded.seq)")
      .bind(owner, crypto.randomUUID(), seq),
    db.prepare("DELETE FROM deltas WHERE owner = ? AND seq <= (SELECT seq FROM delta_base WHERE owner = ?)").bind(owner, owner),
  ]);
  const after = await getBase(db, owner);
  return { epoch: after?.epoch ?? null, base: after?.seq ?? seq };
}

/**
 * La copia vigente si está en R2: los bytes tal cual, sin pasar por la memoria del servidor. null si está en D1 (o no
 * hay). Si otra subida la sustituye justo antes de leerla, se vuelve a mirar una vez.
 * @param {D1Database} db
 * @param {R2Bucket | undefined} docs
 * @param {string} owner
 */
async function readR2Copy(db, docs, owner) {
  for (let attempt = 0; attempt < 2; attempt++) {
    const head = await getHead(db, owner);
    if (head?.parts !== 0) return null;
    if (!docs) throw new HttpError(500, "La copia de la clínica está en el almacén R2, pero falta el enlace «DOCS» con él.");
    const object = await docs.get(copyKey(owner, head.version));
    if (object) return new Response(object.body, { status: 200, headers: { "Content-Type": "application/octet-stream", ETag: `"${head.version}"` } });
  }
  throw new HttpError(503, "La copia se está cambiando en este momento. Inténtalo de nuevo en unos segundos.");
}

/**
 * Subir la copia de una clínica a R2 por trozos: empezar, cada trozo, terminar (pasa a ser la vigente con la misma
 * condición que el PUT, If-None-Match o If-Match) o dejarlo. Así ninguna petición lleva más de 8 MiB y el servidor
 * nunca tiene la copia entera en memoria.
 * @param {Request} request
 * @param {D1Database} db
 * @param {R2Bucket | undefined} docs
 * @param {string} owner
 * @param {string} rest
 * @param {URLSearchParams} params
 * @param {() => number} now
 */
async function copyUpload(request, db, docs, owner, rest, params, now) {
  if (!docs) throw new HttpError(501, "Este servidor no tiene almacén R2: la copia se sube entera.");
  const [, version, step] = /** @type {RegExpExecArray} */ (/^\/copia\/subida(?:\/([0-9a-f-]{36})(?:\/(\d+|fin))?)?$/.exec(rest));
  if (!version) {
    const { expected, create } = precondition(request);
    const current = await getHead(db, owner);
    if (create ? current !== null : current?.version !== expected) throw conflict(current);
    // Las abiertas de hace más de 7 días ya no valen (R2 las tira solo); y como mucho unas pocas a la vez por clínica.
    const at = now();
    await db.prepare("DELETE FROM copy_uploads WHERE owner = ? AND created_at < ?").bind(owner, new Date(at - UPLOAD_DAYS * 86_400_000).toISOString()).run();
    const open = await db.prepare("SELECT count(*) AS n FROM copy_uploads WHERE owner = ?").bind(owner).first();
    if (Number(open?.n ?? 0) >= MAX_OPEN_UPLOADS) throw new HttpError(429, "Hay demasiadas subidas de la copia a medias: espera unos minutos y vuelve a intentarlo.");
    const v = crypto.randomUUID();
    const started = await docs.createMultipartUpload(copyKey(owner, v));
    // Se apunta: solo se aceptan trozos, final o anulación de las subidas que ha abierto el servidor.
    await db
      .prepare("INSERT INTO copy_uploads (owner, version, upload_id, created_at) VALUES (?, ?, ?, ?)")
      .bind(owner, v, started.uploadId, new Date(at).toISOString())
      .run();
    return json(200, { version: v, upload: started.uploadId, partBytes: COPY_PART_BYTES });
  }
  const id = params.get("id") ?? "";
  if (!id) throw new HttpError(400, "Falta «id»: la subida.");
  const known = await db.prepare("SELECT 1 AS ok FROM copy_uploads WHERE owner = ? AND version = ? AND upload_id = ?").bind(owner, version, id).first();
  if (!known) throw new HttpError(404, "Esa subida de la copia no existe o ya ha terminado: se volverá a empezar.");
  const forget = () => db.prepare("DELETE FROM copy_uploads WHERE owner = ? AND version = ?").bind(owner, version).run();
  const up = docs.resumeMultipartUpload(copyKey(owner, version), id);
  if (request.method === "DELETE") {
    await up.abort().catch(() => {});
    await forget();
    return new Response(null, { status: 204 });
  }
  if (step !== "fin") {
    const n = Number(step);
    if (n > MAX_COPY_BYTES / COPY_PART_BYTES) throw new HttpError(413, "La copia pasa de 2 GB, el máximo que guarda este servidor.");
    const bytes = await readBytes(request, COPY_PART_BYTES, () => new HttpError(413, "Cada trozo de la copia tiene que ser de 8 MiB como mucho."));
    if (n === 1 && !(bytes.byteLength > COPY_MAGIC.length && COPY_MAGIC.every((b, i) => bytes[i] === b))) {
      throw new HttpError(415, "Solo se guardan copias cifradas.");
    }
    const part = await up.uploadPart(n, bytes);
    return json(200, { part: part.partNumber, etag: part.etag });
  }

  // Terminar: se junta en R2 y pasa a ser la vigente si nadie ha subido otra entre medias.
  const { expected, create } = precondition(request);
  const seq = seqOf(params);
  const body = await readJson(request);
  const list = typeof body === "object" && body !== null && "parts" in body && Array.isArray(body.parts) ? body.parts : [];
  const parts = list.map((p) => ({ partNumber: Number(p?.part), etag: String(p?.etag ?? "") }));
  if (!parts.length || parts.some((p, i) => p.partNumber !== i + 1 || !p.etag)) throw new HttpError(400, "Faltan los trozos de la copia («parts»), por orden.");
  // Lo que ocupa entera, según la app: si R2 junta otra cosa (faltaba un trozo), no se guarda.
  const size = typeof body === "object" && body !== null && "size" in body ? Number(body.size) : NaN;
  if (!Number.isSafeInteger(size) || size <= 0) throw new HttpError(400, "Falta lo que ocupa la copia («size»).");
  const key = copyKey(owner, version);
  let object;
  try {
    object = await up.complete(parts);
  } catch {
    throw new HttpError(502, "No se ha podido juntar la copia en el almacén: se volverá a subir.");
  }
  await forget();
  if (object.size !== size) {
    await docs.delete(key);
    throw new HttpError(400, "A la copia le faltan trozos: se volverá a subir.");
  }
  const updatedAt = new Date(now()).toISOString();
  const headWrite = create
    ? db.prepare("INSERT INTO heads (owner, version, parts, size, updated_at) VALUES (?, ?, 0, ?, ?) ON CONFLICT(owner) DO NOTHING").bind(owner, version, object.size, updatedAt)
    : db.prepare("UPDATE heads SET version = ?, parts = 0, size = ?, updated_at = ? WHERE owner = ? AND version = ?").bind(version, object.size, updatedAt, owner, expected);
  const result = await headWrite.run();
  if (result.meta?.changes !== 1) {
    // Otra subida ha llegado antes: esta sobra.
    await docs.delete(key);
    throw conflict(await getHead(db, owner));
  }
  // Lo de la copia anterior sobra: en R2, o sus trozos en D1 (si la clínica la tenía allí), si esta sigue vigente.
  // Nunca la de la versión que acaba de quedar vigente.
  if (expected && expected !== version) await docs.delete(copyKey(owner, expected));
  await db
    .prepare("DELETE FROM parts WHERE owner = ? AND EXISTS (SELECT 1 FROM heads WHERE owner = ? AND version = ?)")
    .bind(owner, owner, version)
    .run();
  return json(200, { version, size: object.size, updatedAt, ...(await settleDeltas(db, owner, seq)) }, { ETag: `"${version}"` });
}

/** Las rutas de una copia: «/copia» con GET, PUT o DELETE y «/copia/info» con GET. */
const copyMethod = (/** @type {string} */ p, /** @type {string} */ method) =>
  (p === "/copia" && ["GET", "PUT", "DELETE"].includes(method)) || (p === "/copia/info" && method === "GET");

/**
 * Leer, guardar o borrar una copia (la de una clínica o la personal).
 * @param {Request} request
 * @param {D1Database} db
 * @param {string} owner
 * @param {boolean} info solo cuánto ocupa y su versión
 * @param {() => number} now
 */
async function copyRoute(request, db, owner, info, now) {
  if (info) {
    const head = await getHead(db, owner);
    return json(200, head ? { version: head.version, size: approxBytes(head.chars), updatedAt: head.updatedAt } : { version: null, size: 0, updatedAt: null });
  }
  if (request.method === "GET") {
    const copy = await readCopy(db, owner);
    if (!copy) throw new HttpError(404, "Aún no hay ninguna copia guardada.");
    return new Response(copy.text, {
      status: 200,
      headers: { "Content-Type": "text/plain; charset=utf-8", ETag: `"${copy.head.version}"` },
    });
  }
  if (request.method === "PUT") return writeCopy(request, db, owner, now);

  // DELETE: la copia vigente y cualquier trozo que quede.
  await db.batch([db.prepare("DELETE FROM heads WHERE owner = ?").bind(owner), db.prepare("DELETE FROM parts WHERE owner = ?").bind(owner)]);
  return new Response(null, { status: 204 });
}

// ---------- La copia en D1 ----------

/**
 * @param {D1Database} db
 * @param {string} owner
 * @returns {Promise<Head | null>}
 */
async function getHead(db, owner) {
  const row = await db.prepare("SELECT version, parts, size, updated_at FROM heads WHERE owner = ?").bind(owner).first();
  if (!row) return null;
  return { version: String(row.version), parts: Number(row.parts), chars: Number(row.size), updatedAt: String(row.updated_at) };
}

/**
 * La copia vigente, o null si no hay. Si a mitad de la lectura otra subida la sustituye (faltan trozos),
 * se vuelve a empezar una vez; si sigue igual, 503 para que la app lo intente más tarde.
 * @param {D1Database} db
 * @param {string} owner
 */
async function readCopy(db, owner) {
  for (let attempt = 0; attempt < 2; attempt++) {
    const head = await getHead(db, owner);
    if (!head) return null;
    const text = await readParts(db, owner, head);
    if (text !== null) return { head, text };
  }
  throw new HttpError(503, "La copia se está cambiando en este momento. Inténtalo de nuevo en unos segundos.");
}

/**
 * Los trozos de una versión, por orden, unidos en un solo texto; null si falta alguno.
 * @param {D1Database} db
 * @param {string} owner
 * @param {Head} head
 * @returns {Promise<string | null>}
 */
async function readParts(db, owner, head) {
  /** @type {string[]} */
  const texts = [];
  let chars = 0;
  const select = db.prepare("SELECT idx, data FROM parts WHERE owner = ? AND version = ? AND idx >= ? AND idx < ? ORDER BY idx");
  for (let from = 0; from < head.parts; from += PARTS_PER_TRIP) {
    const to = Math.min(from + PARTS_PER_TRIP, head.parts);
    const { results = [] } = await select.bind(owner, head.version, from, to).all();
    if (results.length !== to - from) return null;
    for (let i = 0; i < results.length; i++) {
      const row = /** @type {Record<string, unknown>} */ (results[i]);
      if (Number(row.idx) !== from + i || typeof row.data !== "string") return null;
      texts.push(row.data);
      chars += row.data.length;
    }
  }
  return chars === head.chars ? texts.join("") : null;
}

/**
 * La condición de una subida: If-None-Match: * (crear) o If-Match con la versión que sustituye. 428 si no hay.
 * @param {Request} request
 */
function precondition(request) {
  const ifMatch = request.headers.get("If-Match");
  const expected = ifMatch === null ? null : parseEtag(ifMatch);
  const create = ifMatch === null && (request.headers.get("If-None-Match") ?? "").trim() === "*";
  if (expected === null && !create) {
    throw new HttpError(428, "Falta la condición de la subida: If-None-Match: * para crear la copia o If-Match con su versión para sustituirla.");
  }
  return { expected, create };
}

/**
 * Guarda una copia nueva. Los trozos van con una versión nueva y la copia vigente solo cambia al final, con una
 * escritura condicionada a la versión que dice el dispositivo: así nunca se pisa lo que subió otro.
 * @param {Request} request
 * @param {D1Database} db
 * @param {string} owner
 * @param {() => number} now
 * @param {R2Bucket} [docs] si la copia que sustituye estaba en R2, se borra de allí
 */
async function writeCopy(request, db, owner, now, docs) {
  const { expected, create } = precondition(request);
  const tooBig = () => new HttpError(413, "La copia pasa de 50 MB, el máximo que guarda este servidor.");
  // Base64: un byte por carácter. Por trozos, cortando en cuanto pasa del máximo.
  const text = await readText(request, MAX_CHARS, tooBig);
  if (!(text.length > MAGIC.length && text.startsWith(MAGIC))) throw new HttpError(415, "Solo se guardan copias cifradas.");

  // Si la condición ya no se cumple, se dice antes de escribir nada.
  const current = await getHead(db, owner);
  if (create ? current !== null : current?.version !== expected) throw conflict(current);

  const version = crypto.randomUUID();
  const chars = text.length;
  const parts = Math.ceil(chars / PART_CHARS);
  const updatedAt = new Date(now()).toISOString();
  try {
    await insertParts(db, owner, version, text, "INSERT");
  } catch (err) {
    await deleteVersion(db, owner, version).catch(() => {});
    throw err;
  }

  const headWrite = create
    ? db
        .prepare("INSERT INTO heads (owner, version, parts, size, updated_at) VALUES (?, ?, ?, ?, ?) ON CONFLICT(owner) DO NOTHING")
        .bind(owner, version, parts, chars, updatedAt)
    : db
        .prepare("UPDATE heads SET version = ?, parts = ?, size = ?, updated_at = ? WHERE owner = ? AND version = ?")
        .bind(version, parts, chars, updatedAt, owner, expected);
  const result = await headWrite.run();
  if (result.meta?.changes !== 1) {
    // Otra subida ha llegado antes: fuera los trozos de esta.
    await deleteVersion(db, owner, version);
    throw conflict(await getHead(db, owner));
  }

  // Fuera los trozos de las demás versiones (la anterior y los restos de subidas cortadas), pero solo si esta
  // sigue siendo la vigente: si otra subida ya la ha sustituido, no se toca lo suyo.
  await db
    .prepare("DELETE FROM parts WHERE owner = ? AND version <> ? AND EXISTS (SELECT 1 FROM heads WHERE owner = ? AND version = ?)")
    .bind(owner, version, owner, version)
    .run();
  // Si otra subida casi simultánea ha borrado trozos de esta, se vuelven a poner (la copia vigente nunca queda coja).
  const kept = await db.prepare("SELECT count(*) AS n FROM parts WHERE owner = ? AND version = ?").bind(owner, version).first();
  if (Number(kept?.n) !== parts) await insertParts(db, owner, version, text, "INSERT OR REPLACE");
  if (current?.parts === 0 && docs) await docs.delete(copyKey(owner, current.version));

  return json(200, { version, size: approxBytes(chars), updatedAt }, { ETag: `"${version}"` });
}

/**
 * Escribe los trozos de una versión, varios por viaje (cada viaje es una transacción).
 * @param {D1Database} db
 * @param {string} owner
 * @param {string} version
 * @param {string} text la copia en base64
 * @param {"INSERT" | "INSERT OR REPLACE"} verb
 */
async function insertParts(db, owner, version, text, verb) {
  const insert = db.prepare(`${verb} INTO parts (owner, version, idx, data) VALUES (?, ?, ?, ?)`);
  const parts = Math.ceil(text.length / PART_CHARS);
  for (let from = 0; from < parts; from += PARTS_PER_TRIP) {
    const trip = [];
    for (let i = from; i < Math.min(from + PARTS_PER_TRIP, parts); i++) {
      trip.push(insert.bind(owner, version, i, text.slice(i * PART_CHARS, (i + 1) * PART_CHARS)));
    }
    await db.batch(trip);
  }
}

/**
 * @param {D1Database} db
 * @param {string} owner
 * @param {string} version
 */
async function deleteVersion(db, owner, version) {
  await db.prepare("DELETE FROM parts WHERE owner = ? AND version = ?").bind(owner, version).run();
}

/** @param {Head | null} current */
function conflict(current) {
  return new HttpError(412, "La copia del servidor ha cambiado: hay que bajarla y juntarla antes de subir esta.", {
    version: current ? current.version : null,
  });
}

// ---------- Clínicas y equipo ----------

/** La copia de una clínica se guarda en heads/parts con este «owner» (los de la copia personal son números). */
const clinicOwner = (/** @type {string} */ id) => `clinic:${id}`;

/** @param {string} email */
function normalEmail(email) {
  const e = email.trim().toLowerCase();
  if (e.length > 254 || !/^[^\s@/]+@[^\s@/]+\.[^\s@/]+$/.test(e)) throw new HttpError(400, "Ese correo no es válido.");
  return e;
}

/**
 * Si la cuenta puede crear clínicas (y usar la copia personal): su correo está en ALLOWED_EMAILS o el proveedor la
 * ha dado de alta desde su panel (tabla creators).
 * @param {Env} env
 * @param {D1Database} db
 * @param {{ email: string }} who
 */
async function canCreate(env, db, who) {
  const email = who.email.trim().toLowerCase();
  if (inList(env.ALLOWED_EMAILS, email)) return true;
  return (await db.prepare("SELECT 1 AS ok FROM creators WHERE email = ?").bind(email).first()) !== null;
}

/**
 * Si el correo está en una lista de la configuración.
 * @param {string | undefined} value
 * @param {string} email
 */
const inList = (value, email) =>
  list(value)
    .map((e) => e.toLowerCase())
    .includes(email);

/**
 * El estado de una clínica (suspendida, borrada), o null si nunca ha tenido ninguno.
 * @param {D1Database} db
 * @param {string} id
 */
async function clinicStatus(db, id) {
  const row = await db.prepare("SELECT suspended_at, deleted_at FROM clinic_status WHERE clinic_id = ?").bind(id).first();
  return row ? { suspendedAt: row.suspended_at ? String(row.suspended_at) : null, deletedAt: row.deleted_at ? String(row.deleted_at) : null } : null;
}

/**
 * Borra para siempre las clínicas que llevan más de 30 días en la papelera.
 * @param {D1Database} db
 * @param {() => number} now
 * @param {R2Bucket} [docs]
 */
async function purgeExpired(db, now, docs) {
  const { results = [] } = await db
    .prepare("SELECT clinic_id FROM clinic_status WHERE deleted_at IS NOT NULL AND purge_after < ?")
    .bind(new Date(now()).toISOString())
    .all();
  for (const r of results) await removeClinic(db, String(r.clinic_id), docs);
}

/**
 * Borra una clínica del todo: su copia (en D1 o en R2), su equipo, su clave de recuperación, sus documentos y su estado.
 * @param {D1Database} db
 * @param {string} id
 * @param {R2Bucket} [docs]
 */
async function removeClinic(db, id, docs) {
  const owner = clinicOwner(id);
  const { results: files = [] } = await db.prepare("SELECT id FROM documents WHERE clinic_id = ?").bind(id).all();
  const head = await getHead(db, owner);
  await deleteDocs(docs, [...files.map((r) => docKey(id, String(r.id))), ...(head?.parts === 0 ? [copyKey(owner, head.version)] : [])]);
  await db.batch([
    db.prepare("DELETE FROM documents WHERE clinic_id = ?").bind(id),
    db.prepare("DELETE FROM doc_requests WHERE form_id IN (SELECT id FROM patient_forms WHERE clinic_id = ?)").bind(id),
    db.prepare("DELETE FROM heads WHERE owner = ?").bind(owner),
    db.prepare("DELETE FROM parts WHERE owner = ?").bind(owner),
    db.prepare("DELETE FROM deltas WHERE owner = ?").bind(owner),
    db.prepare("DELETE FROM delta_base WHERE owner = ?").bind(owner),
    db.prepare("DELETE FROM copy_uploads WHERE owner = ?").bind(owner),
    db.prepare("DELETE FROM member_subs WHERE clinic_id = ?").bind(id),
    db.prepare("DELETE FROM audit WHERE clinic_id = ?").bind(id),
    db.prepare("DELETE FROM members WHERE clinic_id = ?").bind(id),
    db.prepare("DELETE FROM recovery WHERE clinic_id = ?").bind(id),
    db.prepare("DELETE FROM patient_forms WHERE clinic_id = ?").bind(id),
    db.prepare("DELETE FROM clinic_status WHERE clinic_id = ?").bind(id),
    db.prepare("DELETE FROM clinics WHERE id = ?").bind(id),
  ]);
}

/**
 * El papel de un correo en una clínica, o null si no es del equipo (o la clínica no existe).
 * @param {D1Database} db
 * @param {string} id
 * @param {string} email
 * @returns {Promise<"admin" | "member" | null>}
 */
async function roleIn(db, id, email) {
  const row = await db.prepare("SELECT role FROM members WHERE clinic_id = ? AND email = ?").bind(id, email.trim().toLowerCase()).first();
  return row ? (row.role === "admin" ? "admin" : "member") : null;
}

/**
 * Quién ha entrado: sus clínicas (las suspendidas, marcadas), las que borró y aún puede recuperar, si puede crear
 * clínicas y si gestiona el servidor.
 * @param {D1Database} db
 * @param {Env} env
 * @param {{ email: string }} who
 * @param {() => number} now
 */
async function me(db, env, who, now) {
  await purgeExpired(db, now, env.DOCS);
  const email = who.email.trim().toLowerCase();
  const { results = [] } = await db
    .prepare(
      `SELECT c.id, c.name, m.role, s.suspended_at, s.deleted_at, s.purge_after FROM members m JOIN clinics c ON c.id = m.clinic_id
         LEFT JOIN clinic_status s ON s.clinic_id = c.id WHERE m.email = ? ORDER BY c.name COLLATE NOCASE, c.id`,
    )
    .bind(email)
    .all();
  const operator = inList(env.OPERATOR_EMAILS, email);
  const req = await db.prepare("SELECT clinic, status, created_at FROM access_requests WHERE email = ?").bind(email).first();
  const pending = operator ? await db.prepare("SELECT count(*) AS n FROM access_requests WHERE status = 'pending'").first() : null;
  return json(200, {
    email,
    canCreate: await canCreate(env, db, who),
    operator,
    request: req ? { clinic: String(req.clinic), status: String(req.status), createdAt: String(req.created_at) } : null,
    // A quien gestiona el servidor: lo que tiene pendiente en Cloudflare (la versión pegada y si hay almacén R2).
    ...(operator ? { pendingRequests: Number(pending?.n ?? 0), server: { version: SERVER_VERSION, docs: !!env.DOCS } } : {}),
    clinics: results
      .filter((r) => !r.deleted_at)
      .map((r) => ({ id: String(r.id), name: String(r.name), role: String(r.role), ...(r.suspended_at ? { suspended: true } : {}) })),
    deleted: results
      .filter((r) => r.deleted_at && r.role === "admin")
      .map((r) => ({ id: String(r.id), name: String(r.name), deletedAt: String(r.deleted_at), purgeAfter: String(r.purge_after) })),
  });
}

/**
 * Pedir permiso para dar de alta una clínica (POST) o retirar la petición (DELETE). Cualquier cuenta de Google que
 * entre puede pedirlo; lo decide el proveedor desde su panel. Una solicitud por correo; si se rechazó, no se puede
 * repetir hasta que el proveedor la borre.
 * @param {Request} request
 * @param {Env} env
 * @param {Identity} who
 * @param {() => number} now
 */
async function accessRequest(request, env, who, now) {
  const db = database(env);
  const email = normalEmail(who.email);
  if (request.method === "DELETE") {
    await db.prepare("DELETE FROM access_requests WHERE email = ? AND status = 'pending'").bind(email).run();
    return new Response(null, { status: 204 });
  }
  if (await canCreate(env, db, who)) throw new HttpError(409, "Tu cuenta ya puede dar de alta su clínica.");
  const body = await readJson(request);
  const field = (/** @type {string} */ k, /** @type {number} */ max) => {
    const v = typeof body === "object" && body !== null && k in body ? /** @type {Record<string, unknown>} */ (body)[k] : "";
    return typeof v === "string" ? v.replace(/\s+/g, " ").trim().slice(0, max) : "";
  };
  const clinic = field("clinic", 80);
  const note = field("note", 500);
  if (!clinic) throw new HttpError(400, "Escribe el nombre de la clínica.");
  const existing = await db.prepare("SELECT status FROM access_requests WHERE email = ?").bind(email).first();
  if (existing?.status === "rejected") throw new HttpError(409, "Tu solicitud no se ha aceptado. Si crees que es un error, habla con quien te ofreció la app.");
  const at = new Date(now()).toISOString();
  if (existing) {
    await db.prepare("UPDATE access_requests SET clinic = ?, note = ? WHERE email = ?").bind(clinic, note, email).run();
  } else {
    // Una nueva, con los topes comprobados en la misma orden (dos a la vez no se cuelan): pendientes en total, nuevas
    // hoy y pendientes del mismo dominio de empresa (los correos personales, como Gmail, no cuentan por dominio).
    const domain = email.slice(email.lastIndexOf("@") + 1);
    const company = PERSONAL_DOMAINS.has(domain) ? "" : domain;
    const day = `${at.slice(0, 10)}T00:00:00.000Z`;
    const { meta } = await db
      .prepare(
        `INSERT INTO access_requests (email, clinic, note, status, created_at)
         SELECT ?, ?, ?, 'pending', ?
         WHERE (SELECT count(*) FROM access_requests WHERE status = 'pending') < ?
           AND (SELECT count(*) FROM access_requests WHERE created_at >= ?) < ?
           AND (? = '' OR (SELECT count(*) FROM access_requests WHERE status = 'pending' AND substr(email, instr(email, '@') + 1) = ?) < ?)
         ON CONFLICT (email) DO NOTHING`,
      )
      .bind(email, clinic, note, at, MAX_PENDING_REQUESTS, day, MAX_REQUESTS_PER_DAY, company, company, MAX_PENDING_PER_DOMAIN)
      .run();
    if (!meta?.changes) throw new HttpError(429, "Ahora mismo hay demasiadas solicitudes. Inténtalo más tarde.");
  }
  const row = await db.prepare("SELECT created_at FROM access_requests WHERE email = ?").bind(email).first();
  return json(200, { clinic, status: "pending", createdAt: String(row?.created_at ?? at) });
}

// ---------- Panel del proveedor ----------

/**
 * Lo que ve y hace quien gestiona el servidor (OPERATOR_EMAILS). Nunca toca la copia de una clínica: solo sus datos
 * de servicio (nombre, equipo, tamaño, fechas y estado).
 * @param {Request} request
 * @param {Env} env
 * @param {{ verifyToken: NonNullable<Deps["verifyToken"]>, now: () => number, fetch?: typeof fetch }} deps
 * @param {string} rest
 */
async function operatorRoute(request, env, deps, rest) {
  const method = request.method;
  const alta = /^\/altas\/([^/]+)$/.exec(rest);
  const clinicAction = /^\/clinicas\/([A-Za-z0-9-]{1,64})\/(suspender|recuperar)$/.exec(rest);
  const answer = /^\/solicitudes\/([^/]+)$/.exec(rest);
  const known =
    (answer !== null && ["POST", "DELETE"].includes(method)) ||
    (rest === "" && method === "GET") ||
    (rest === "/contrato" && method === "GET") ||
    (rest === "/peticiones" && method === "GET") ||
    (rest === "/salud" && method === "GET") ||
    (alta !== null && ["PUT", "DELETE"].includes(method)) ||
    (clinicAction !== null && method === "POST");
  if (!known) throw notFound();
  const who = await authenticate(request, env, deps);
  const email = who.email.trim().toLowerCase();
  if (!inList(env.OPERATOR_EMAILS, email)) throw new HttpError(403, "Solo quien gestiona el servidor puede verlo.");
  // Qué falta en la instalación, con detalle (antes de tocar la base: puede que sea eso lo que falta).
  if (rest === "/salud") {
    const problems = await installProblems(env);
    return json(200, { ok: problems.length === 0, problems, version: SERVER_VERSION });
  }
  const db = database(env);

  if (rest === "/contrato") return json(200, { html: CONTRACT_HTML });
  if (rest === "/peticiones") return json(200, await requestUsage(env, deps));
  if (answer) {
    let target;
    try {
      target = normalEmail(decodeURIComponent(/** @type {string} */ (answer[1])));
    } catch {
      throw new HttpError(400, "Ese correo no es válido.");
    }
    if (method === "DELETE") {
      await db.prepare("DELETE FROM access_requests WHERE email = ?").bind(target).run();
      return new Response(null, { status: 204 });
    }
    const body = await readJson(request);
    const accept = typeof body === "object" && body !== null && "accept" in body && body.accept === true;
    const at = new Date(deps.now()).toISOString();
    const exists = await db.prepare("SELECT 1 AS ok FROM access_requests WHERE email = ?").bind(target).first();
    if (!exists) throw new HttpError(404, "Esa solicitud ya no está.");
    if (accept) {
      await db.batch([
        db.prepare("INSERT INTO creators (email, added_by, added_at) VALUES (?, ?, ?) ON CONFLICT (email) DO NOTHING").bind(target, email, at),
        db.prepare("DELETE FROM access_requests WHERE email = ?").bind(target),
      ]);
    } else {
      await db.prepare("UPDATE access_requests SET status = 'rejected', answered_at = ? WHERE email = ?").bind(at, target).run();
    }
    return json(200, { accepted: accept });
  }
  if (alta) {
    let target;
    try {
      target = normalEmail(decodeURIComponent(/** @type {string} */ (alta[1])));
    } catch {
      throw new HttpError(400, "Ese correo no es válido.");
    }
    if (method === "PUT") {
      // Si lo había pedido, su solicitud ya está atendida.
      await db.batch([
        db.prepare("INSERT INTO creators (email, added_by, added_at) VALUES (?, ?, ?) ON CONFLICT (email) DO NOTHING").bind(target, email, new Date(deps.now()).toISOString()),
        db.prepare("DELETE FROM access_requests WHERE email = ?").bind(target),
      ]);
    } else {
      await db.prepare("DELETE FROM creators WHERE email = ?").bind(target).run();
    }
    return new Response(null, { status: 204 });
  }
  if (clinicAction) {
    const id = /** @type {string} */ (clinicAction[1]);
    const exists = await db.prepare("SELECT 1 AS ok FROM clinics WHERE id = ?").bind(id).first();
    if (!exists) throw new HttpError(404, "Esa clínica no existe.");
    if (clinicAction[2] === "recuperar") {
      await db.prepare("UPDATE clinic_status SET deleted_at = NULL, deleted_by = NULL, declaration = NULL, purge_after = NULL WHERE clinic_id = ?").bind(id).run();
      return json(200, { restored: true });
    }
    const body = await readJson(request);
    const suspended = typeof body === "object" && body !== null && "suspended" in body && body.suspended === true;
    await db
      .prepare("INSERT INTO clinic_status (clinic_id, suspended_at) VALUES (?, ?) ON CONFLICT (clinic_id) DO UPDATE SET suspended_at = excluded.suspended_at")
      .bind(id, suspended ? new Date(deps.now()).toISOString() : null)
      .run();
    return json(200, { suspended });
  }

  await purgeExpired(db, deps.now, env.DOCS);
  const { results: clinics = [] } = await db
    .prepare(
      `SELECT c.id, c.name, c.created_by, c.created_at,
              (SELECT count(*) FROM members m WHERE m.clinic_id = c.id) AS members,
              (SELECT group_concat(m.email, ', ') FROM members m WHERE m.clinic_id = c.id AND m.role = 'admin') AS admins,
              (CASE WHEN h.parts = 0 THEN h.size ELSE h.size * 3 / 4 END)
                + coalesce((SELECT sum(length(d.data)) FROM deltas d WHERE d.owner = h.owner), 0) * 3 / 4 AS size,
              (SELECT coalesce(sum(f.size), 0) FROM documents f WHERE f.clinic_id = c.id) AS docs,
              max(h.updated_at, coalesce((SELECT max(d.created_at) FROM deltas d WHERE d.owner = h.owner), '')) AS updated_at, s.suspended_at, s.deleted_at, s.deleted_by, s.declaration, s.purge_after
         FROM clinics c LEFT JOIN heads h ON h.owner = 'clinic:' || c.id LEFT JOIN clinic_status s ON s.clinic_id = c.id
        ORDER BY c.name COLLATE NOCASE`,
    )
    .all();
  const { results: creators = [] } = await db.prepare("SELECT email, added_by, added_at FROM creators ORDER BY email").all();
  const { results: requests = [] } = await db
    .prepare("SELECT email, clinic, note, status, created_at, answered_at FROM access_requests ORDER BY status = 'pending' DESC, created_at")
    .all();
  const str = (/** @type {unknown} */ v) => (v === null || v === undefined ? null : String(v));
  // all() y no first(): D1 dice en meta.size_after cuánto ocupa la base entera (para avisar antes de su límite).
  const { results: [stored] = [], meta } = await db
    .prepare("SELECT (SELECT coalesce(sum(size), 0) FROM documents) AS docs, (SELECT coalesce(sum(size), 0) FROM heads WHERE parts = 0) AS copies")
    .all();
  const dbCap = Math.round((Number(env.D1_CAP_MB) > 0 ? Number(env.D1_CAP_MB) : D1_CAP_MB) * 1e6);
  return json(200, {
    version: SERVER_VERSION,
    documents: { enabled: !!env.DOCS, total: Number(stored?.docs ?? 0) + Number(stored?.copies ?? 0), copies: Number(stored?.copies ?? 0), ...docsLimits(env) },
    database: { bytes: typeof meta?.size_after === "number" ? meta.size_after : null, cap: dbCap, warnAt: Math.round(dbCap * WARN_SHARE) },
    clinics: clinics.map((r) => ({
      id: String(r.id),
      name: String(r.name),
      createdBy: String(r.created_by),
      createdAt: String(r.created_at),
      members: Number(r.members),
      admins: str(r.admins)?.split(", ") ?? [],
      size: Number(r.size ?? 0),
      docs: Number(r.docs ?? 0),
      lastSync: str(r.updated_at),
      suspendedAt: str(r.suspended_at),
      deletedAt: str(r.deleted_at),
      deletedBy: str(r.deleted_by),
      declaration: str(r.declaration),
      purgeAfter: str(r.purge_after),
    })),
    requests: requests.map((r) => ({
      email: String(r.email),
      clinic: String(r.clinic),
      note: String(r.note),
      status: String(r.status),
      createdAt: String(r.created_at),
      answeredAt: str(r.answered_at),
    })),
    creators: [
      ...list(env.ALLOWED_EMAILS).map((e) => ({ email: e.toLowerCase(), source: "variable" })),
      ...creators.map((r) => ({ email: String(r.email), source: "panel", addedBy: String(r.added_by), addedAt: String(r.added_at) })),
    ],
  });
}

/** @param {unknown} body */
function clinicName(body) {
  const name = typeof body === "object" && body !== null && "name" in body && typeof body.name === "string" ? body.name.trim().replace(/\s+/g, " ") : "";
  if (!name || name.length > 80) throw new HttpError(400, "El nombre de la clínica tiene que tener entre 1 y 80 caracteres.");
  return name;
}

/**
 * @param {Request} request
 * @param {D1Database} db
 * @param {{ email: string }} who
 * @param {() => number} now
 */
async function createClinic(request, db, who, now) {
  const name = clinicName(await readJson(request));
  const id = crypto.randomUUID();
  const email = who.email.trim().toLowerCase();
  const at = new Date(now()).toISOString();
  await db.batch([
    db.prepare("INSERT INTO clinics (id, name, created_by, created_at) VALUES (?, ?, ?, ?)").bind(id, name, email, at),
    db.prepare("INSERT INTO members (clinic_id, email, role, added_by, added_at) VALUES (?, ?, 'admin', ?, ?)").bind(id, email, email, at),
  ]);
  await audit(db, { clinicId: id, actor: email, action: "creada", target: name, now: now() });
  return json(201, { id, name, role: "admin" });
}

/**
 * Añade a alguien al equipo o le cambia el papel. Al último administrador no se le puede quitar.
 * @param {Request} request
 * @param {D1Database} db
 * @param {string} id
 * @param {string} email
 * @param {{ email: string }} who
 * @param {() => number} now
 */
async function putMember(request, db, id, email, who, now) {
  const body = await readJson(request);
  const role = typeof body === "object" && body !== null && "role" in body ? body.role : undefined;
  if (role !== "admin" && role !== "member") throw new HttpError(400, "El papel tiene que ser «admin» o «member».");
  const current = await roleIn(db, id, email);
  if (!current) {
    const row = await db.prepare("SELECT count(*) AS n FROM members WHERE clinic_id = ?").bind(id).first();
    if (Number(row?.n) >= MAX_MEMBERS) throw new HttpError(409, `El equipo ya tiene ${MAX_MEMBERS} personas, el máximo.`);
  }
  const at = new Date(now()).toISOString();
  const result = await db
    .prepare(
      `INSERT INTO members (clinic_id, email, role, added_by, added_at) VALUES (?, ?, ?, ?, ?)
       ON CONFLICT (clinic_id, email) DO UPDATE SET role = excluded.role
       WHERE excluded.role = 'admin' OR members.role <> 'admin'
          OR (SELECT count(*) FROM members WHERE clinic_id = excluded.clinic_id AND role = 'admin') > 1`,
    )
    .bind(id, email, role, who.email.trim().toLowerCase(), at)
    .run();
  if (current === "admin" && role === "member" && result.meta?.changes !== 1) throw lastAdmin();
  const row = await db.prepare("SELECT email, role, added_at FROM members WHERE clinic_id = ? AND email = ?").bind(id, email).first();
  return json(200, { email, role: String(row?.role), addedAt: String(row?.added_at) });
}

/**
 * @param {D1Database} db
 * @param {string} id
 * @param {string} email
 */
async function removeMember(db, id, email) {
  const current = await roleIn(db, id, email);
  if (!current) return new Response(null, { status: 204 });
  const result = await db
    .prepare(
      `DELETE FROM members WHERE clinic_id = ? AND email = ?
         AND (role <> 'admin' OR (SELECT count(*) FROM members WHERE clinic_id = ? AND role = 'admin') > 1)`,
    )
    .bind(id, email, id)
    .run();
  if (result.meta?.changes !== 1) throw lastAdmin();
  // Si se le vuelve a añadir, la cuenta de Google que entre entonces es la que vale.
  await db.prepare("DELETE FROM member_subs WHERE clinic_id = ? AND email = ?").bind(id, email).run();
  return new Response(null, { status: 204 });
}

const lastAdmin = () => new HttpError(409, "La clínica tiene que tener al menos un administrador: nombra antes a otro.");

/**
 * Las peticiones de hoy de toda la cuenta, según las estadísticas de Cloudflare (su API GraphQL, con un token de solo
 * lectura). Contarlas aquí costaría una escritura por petición. Si falta el token o la API falla, lo dice sin
 * romper el panel. El token nunca sale en la respuesta.
 * @param {Env} env
 * @param {{ now: () => number, fetch?: typeof fetch }} deps
 */
async function requestUsage(env, deps) {
  const n = Number(env.DAILY_REQUESTS);
  const limit = env.DAILY_REQUESTS !== undefined && env.DAILY_REQUESTS !== "" && Number.isFinite(n) && n >= 0 ? Math.round(n) : DAILY_REQUESTS;
  // Los rechazos de las últimas 24 horas (activity.js): no dependen del token de Cloudflare.
  const base = { limit, warnAt: Math.round(limit * WARN_SHARE), rejected: env.DB ? await recentAlerts(env.DB, deps.now()) : null };
  const account = (env.CF_ACCOUNT_ID ?? "").trim();
  const token = (env.CF_API_TOKEN ?? "").trim();
  if (!account || !token) return { configured: false, ...base };
  const now = new Date(deps.now());
  const since = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate())).toISOString();
  const query = `query ($account: string, $start: string, $end: string) {
    viewer { accounts(filter: { accountTag: $account }) {
      workersInvocationsAdaptive(limit: 10000, filter: { datetime_geq: $start, datetime_leq: $end }) {
        sum { requests errors }
        dimensions { scriptName }
      }
    } }
  }`;
  const failed = (/** @type {string} */ error) => ({ configured: true, today: null, errors: null, since, ...base, error });
  try {
    const res = await (deps.fetch ?? fetch)("https://api.cloudflare.com/client/v4/graphql", {
      method: "POST",
      headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
      body: JSON.stringify({ query, variables: { account, start: since, end: now.toISOString() } }),
      signal: AbortSignal.timeout(8000),
    });
    if (res.status === 401 || res.status === 403) return failed("Cloudflare no acepta el token CF_API_TOKEN: revisa que tenga el permiso «Account Analytics: Read».");
    if (!res.ok) return failed(`Cloudflare no ha respondido bien (${res.status}). Inténtalo más tarde.`);
    const body = /** @type {any} */ (await res.json());
    if (body?.errors?.length) return failed(`Cloudflare dice: ${String(body.errors[0]?.message ?? "error").slice(0, 200)}`);
    const accounts = body?.data?.viewer?.accounts;
    if (!Array.isArray(accounts) || !accounts.length) return failed("Cloudflare no encuentra esa cuenta: revisa CF_ACCOUNT_ID.");
    /** @type {{ sum?: { requests?: number, errors?: number } }[]} */
    const rows = accounts[0]?.workersInvocationsAdaptive ?? [];
    const sum = (/** @type {"requests" | "errors"} */ k) => rows.reduce((t, r) => t + Number(r?.sum?.[k] ?? 0), 0);
    return { configured: true, today: sum("requests"), errors: sum("errors"), since, ...base };
  } catch {
    return failed("No se ha podido preguntar a Cloudflare. Inténtalo más tarde.");
  }
}

// ---------- Formularios para el paciente ----------

/** Cuándo se limpiaron los formularios por última vez en esta instancia del servidor (ms), y cada cuánto como mucho. */
let lastFormsPurge = -Infinity;

const PURGE_EVERY_MS = 10 * 60_000;

/**
 * Borra los formularios caducados sin responder, los ya recogidos al caducar y las respuestas que nadie ha recogido en
 * 60 días; con ellos, los documentos que subieron los pacientes y nadie ha guardado.
 * @param {D1Database} db
 * @param {() => number} now
 * @param {R2Bucket} [docs]
 */
async function purgeForms(db, now, docs) {
  const at = now();
  // Cada dispositivo pregunta cada minuto: con limpiar como mucho cada 10 minutos basta (lo caducado no se puede
  // abrir de todos modos, publicForm lo mira).
  if (Math.abs(at - lastFormsPurge) < PURGE_EVERY_MS) return;
  lastFormsPurge = at;
  await db
    .prepare("DELETE FROM patient_forms WHERE ((answered_at IS NULL OR response IS NULL) AND expires_at < ?) OR (answered_at IS NOT NULL AND answered_at < ?)")
    .bind(new Date(at).toISOString(), new Date(at - KEEP_ANSWERS_DAYS * 86_400_000).toISOString())
    .run();
  // Una tanda cada vez: si quedan más, se borran en la pasada siguiente.
  const { results = [] } = await db
    .prepare("SELECT clinic_id, id FROM documents WHERE form_id IS NOT NULL AND form_id NOT IN (SELECT id FROM patient_forms) LIMIT ?")
    .bind(DOC_PURGE_BATCH)
    .all();
  await forgetDocs(db, docs, results.map((r) => ({ clinicId: String(r.clinic_id), id: String(r.id) })));
  await db.prepare("DELETE FROM doc_requests WHERE form_id NOT IN (SELECT id FROM patient_forms)").run();
  await db.prepare("DELETE FROM form_doc_writes WHERE form_id NOT IN (SELECT id FROM patient_forms)").run();
}

/**
 * El equipo deja un formulario, recoge las respuestas o lo borra.
 * @param {Request} request
 * @param {D1Database} db
 * @param {R2Bucket | undefined} docs
 * @param {string} clinicId
 * @param {string | null} formId
 * @param {{ email: string }} who
 * @param {() => number} now
 */
async function clinicForms(request, db, docs, clinicId, formId, who, now) {
  if (formId) {
    // Recogido: se borra lo cifrado, pero se recuerda que se respondió (si el paciente vuelve a abrir el enlace, lo ve).
    // Anulado sin responder: se borra entero. Los documentos que subió y la clínica no ha guardado, fuera.
    const { results = [] } = await db.prepare("SELECT id FROM documents WHERE clinic_id = ? AND form_id = ?").bind(clinicId, formId).all();
    await forgetDocs(db, docs, results.map((r) => ({ clinicId, id: String(r.id) })));
    // doc_requests no lleva la clínica: se borra solo si el formulario es de esta clínica (antes de borrarlo).
    await db.batch([
      db.prepare("DELETE FROM doc_requests WHERE form_id = ? AND EXISTS (SELECT 1 FROM patient_forms WHERE clinic_id = ? AND id = ?)").bind(formId, clinicId, formId),
      db.prepare("UPDATE patient_forms SET request = '', response = NULL WHERE clinic_id = ? AND id = ? AND answered_at IS NOT NULL").bind(clinicId, formId),
      db.prepare("DELETE FROM patient_forms WHERE clinic_id = ? AND id = ? AND answered_at IS NULL").bind(clinicId, formId),
    ]);
    return new Response(null, { status: 204 });
  }
  await purgeForms(db, now, docs);
  if (request.method === "GET") {
    const { results = [] } = await db
      .prepare("SELECT id, response, answered_at FROM patient_forms WHERE clinic_id = ? AND response IS NOT NULL ORDER BY answered_at LIMIT 50")
      .bind(clinicId)
      .all();
    return json(200, { forms: results.map((r) => ({ id: String(r.id), response: String(r.response), answeredAt: String(r.answered_at) })) });
  }
  const body = await readBigJson(request, MAX_FORM_CHARS);
  const id = typeof body.id === "string" ? body.id : "";
  if (!FORM_ID.test(id)) throw new HttpError(400, "El formulario no tiene un id válido.");
  if (!isBase64(body.request, MAX_FORM_CHARS)) throw new HttpError(400, "Falta el formulario cifrado, o es demasiado grande.");
  const expires = typeof body.expiresAt === "string" ? Date.parse(body.expiresAt) : NaN;
  if (!(expires > now() && expires <= now() + MAX_FORM_DAYS * 86_400_000)) throw new HttpError(400, `El enlace tiene que caducar en ${MAX_FORM_DAYS} días como mucho.`);
  // Si pide documentos al paciente, cuántos como mucho (y solo si el servidor tiene dónde guardarlos).
  const maxDocs = body.maxDocs === undefined ? 0 : Number(body.maxDocs);
  if (!Number.isInteger(maxDocs) || maxDocs < 0 || maxDocs > MAX_DOCS_PER_FORM) throw new HttpError(400, `Un enlace puede pedir ${MAX_DOCS_PER_FORM} documentos como mucho.`);
  if (maxDocs && !docs) throw noDocs();
  const open = await db.prepare("SELECT COUNT(*) AS n FROM patient_forms WHERE clinic_id = ? AND (answered_at IS NULL OR response IS NOT NULL)").bind(clinicId).first();
  if (Number(open?.n) >= MAX_OPEN_FORMS) throw new HttpError(429, "La clínica tiene demasiados formularios sin recoger. Abre la app para recoger las respuestas.");
  // Comprobar y guardar en una sola orden: si dos dispositivos mandan el mismo formulario a la vez, el segundo
  // recibe 409 (no un error interno).
  const { meta } = await db
    .prepare("INSERT INTO patient_forms (id, clinic_id, created_by, created_at, expires_at, request) VALUES (?, ?, ?, ?, ?, ?) ON CONFLICT (id) DO NOTHING")
    .bind(id, clinicId, normalEmail(who.email), new Date(now()).toISOString(), new Date(expires).toISOString(), body.request)
    .run();
  if (!meta?.changes) throw new HttpError(409, "Ese formulario ya existe.");
  if (maxDocs) await db.prepare("INSERT OR REPLACE INTO doc_requests (form_id, max_docs) VALUES (?, ?)").bind(id, maxDocs).run();
  return json(201, { id });
}

/**
 * El paciente abre su formulario (GET) o manda sus respuestas (POST …/respuesta), sin sesión: el id largo y al azar
 * hace de llave, y lo que hay dentro solo se lee con la clave del enlace.
 * @param {Request} request
 * @param {D1Database} db
 * @param {string} id
 * @param {boolean} answer
 * @param {() => number} now
 */
async function publicForm(request, db, id, answer, now) {
  if (request.method !== (answer ? "POST" : "GET")) throw notFound();
  // Sin limpiar aquí: lo hace el equipo al recoger (una petición sin sesión no debe poder hacer trabajar a la base).
  const gone = () => new HttpError(404, "Este enlace ya no vale: ha caducado o la clínica lo ha anulado. Pide otro a tu fisioterapeuta.");
  const row = await db.prepare("SELECT clinic_id, expires_at, request, answered_at FROM patient_forms WHERE id = ?").bind(id).first();
  if (!row || (row.answered_at === null && Date.parse(String(row.expires_at)) < now())) throw gone();
  const status = await clinicStatus(db, String(row.clinic_id));
  if (status?.deletedAt) throw gone();
  if (!answer) return json(200, { request: String(row.request), expiresAt: String(row.expires_at), answered: row.answered_at !== null });
  if (row.answered_at !== null) throw new HttpError(409, "Este formulario ya se envió. Si quieres cambiar algo, díselo a tu fisioterapeuta.");
  if (Date.parse(String(row.expires_at)) < now()) throw gone();
  if (status?.suspendedAt) throw new HttpError(423, "Ahora mismo la clínica no puede recibir formularios. Inténtalo más tarde o díselo a tu fisioterapeuta.");
  const body = await readBigJson(request, MAX_ANSWER_CHARS);
  if (!isBase64(body.response, MAX_ANSWER_CHARS)) throw new HttpError(400, "Faltan las respuestas, o son demasiado largas.");
  const { meta } = await db
    .prepare("UPDATE patient_forms SET response = ?, answered_at = ? WHERE id = ? AND answered_at IS NULL")
    .bind(body.response, new Date(now()).toISOString(), id)
    .run();
  if (!meta?.changes) throw new HttpError(409, "Este formulario ya se envió. Si quieres cambiar algo, díselo a tu fisioterapeuta.");
  return json(200, { ok: true });
}

// ---------- Documentos (R2) ----------

const noDocs = () =>
  new HttpError(501, "El servidor de la clínica aún no tiene el almacén de documentos (R2): quien lo gestiona tiene que activarlo (cloudflare/README.md, «Documentos»).");

const full = (/** @type {number} */ cap) =>
  new HttpError(507, `El almacén de documentos está lleno (${cap / 1e9} GB, el tope que ha puesto quien gestiona el servidor): borra los documentos que ya no hagan falta.`);

/**
 * El tope del almacén (DOCS_CAP_GB, o 10 GB) y desde cuándo se avisa (al 70 %). Y el de cada clínica
 * (CLINIC_DOCS_CAP_GB, o 5 GB, nunca más que el de todo): una sola clínica no puede llenarlo para las demás.
 * @param {Env} env
 */
function docsLimits(env) {
  const gb = Number(env.DOCS_CAP_GB);
  const cap = Math.round((Number.isFinite(gb) && gb > 0 ? gb : DOCS_CAP_GB) * 1e9);
  const per = Number(env.CLINIC_DOCS_CAP_GB);
  const clinicCap = Math.min(cap, Math.round((Number.isFinite(per) && per > 0 ? per : CLINIC_DOCS_CAP_GB) * 1e9));
  return { cap, warnAt: Math.round(cap * WARN_SHARE), clinicCap };
}

const clinicFull = (/** @type {number} */ cap) =>
  new HttpError(507, `Esta clínica ha llegado a su tope de documentos (${cap / 1e9} GB): borra los que ya no hagan falta o habla con quien os da la app.`);

/** Lo que ocupan los documentos de una clínica (también los que han subido sus pacientes). */
async function clinicBytes(/** @type {D1Database} */ db, /** @type {string} */ clinicId) {
  const row = await db.prepare("SELECT coalesce(sum(size), 0) AS bytes FROM documents WHERE clinic_id = ?").bind(clinicId).first();
  return Number(row?.bytes ?? 0);
}

/** Dónde está un documento en R2. */
const docKey = (/** @type {string} */ clinicId, /** @type {string} */ id) => `${clinicId}/${id}`;

/**
 * Borra de R2, de mil en mil (lo que admite cada orden). Sin almacén no hay nada que borrar.
 * @param {R2Bucket | undefined} docs
 * @param {string[]} keys
 */
async function deleteDocs(docs, keys) {
  if (!docs) return;
  for (let i = 0; i < keys.length; i += 1000) await docs.delete(keys.slice(i, i + 1000));
}

/**
 * Borra documentos de R2 y de la tabla.
 * @param {D1Database} db
 * @param {R2Bucket | undefined} docs
 * @param {{ clinicId: string, id: string }[]} items
 */
async function forgetDocs(db, docs, items) {
  if (!items.length) return;
  await deleteDocs(docs, items.map((d) => docKey(d.clinicId, d.id)));
  await db.batch(items.map((d) => db.prepare("DELETE FROM documents WHERE clinic_id = ? AND id = ?").bind(d.clinicId, d.id)));
  noteStored(-1);
}

/**
 * Lo que ocupa todo el almacén: los documentos y las copias de las clínicas que están en R2. El tope es de todo (el
 * nivel gratuito de R2 es de la cuenta). Sumarlo lee todas las filas de las dos tablas: se recuerda unos minutos en
 * cada copia del servidor, se le suma lo que esta sube y se vuelve a sumar de verdad antes de rechazar nada.
 */
let stored = { bytes: 0, at: -Infinity };
const STORED_MS = 5 * 60_000;

async function storedBytes(/** @type {D1Database} */ db, fresh = false) {
  const now = Date.now();
  if (!fresh && now - stored.at < STORED_MS) return stored.bytes;
  const row = await db
    .prepare("SELECT (SELECT coalesce(sum(size), 0) FROM documents) + (SELECT coalesce(sum(size), 0) FROM heads WHERE parts = 0) AS bytes")
    .first();
  stored = { bytes: Number(row?.bytes ?? 0), at: now };
  return stored.bytes;
}

/** Si caben `extra` bytes más (con lo recordado si va holgado; si no, sumando otra vez). */
async function fits(/** @type {D1Database} */ db, /** @type {number} */ extra, /** @type {number} */ cap) {
  if ((await storedBytes(db)) + extra <= cap * 0.95) return true;
  return (await storedBytes(db, true)) + extra <= cap;
}

/** Lo que esta copia del servidor acaba de guardar (o, si se ha borrado algo, que se vuelva a sumar). */
function noteStored(/** @type {number} */ delta) {
  if (delta < 0) stored.at = -Infinity;
  else stored.bytes += delta;
}

/** Solo para las pruebas. */
function resetStoredBytes() {
  stored = { bytes: 0, at: -Infinity };
}

/**
 * Los bytes de un documento que se sube: cifrado por la app y de 5 MB como mucho. Se leen por trozos y se corta en
 * cuanto pasa del máximo, aunque no diga cuánto ocupa.
 * @param {Request} request
 */
async function readDoc(request) {
  const bytes = await readBytes(request, MAX_DOC_BYTES, () => new HttpError(413, "El documento pasa de 5 MB, el máximo."));
  if (bytes.byteLength <= DOC_MAGIC.length + 12 || !DOC_MAGIC.every((b, i) => bytes[i] === b)) throw new HttpError(415, "Solo se guardan documentos cifrados.");
  return bytes;
}

/**
 * Cuánto ocupan los documentos de la clínica y el almacén entero, para que la app lo enseñe y avise antes del tope.
 * @param {D1Database} db
 * @param {Env} env
 * @param {string} clinicId
 */
async function docsUsage(db, env, clinicId) {
  if (!env.DOCS) return json(200, { enabled: false });
  const mine = await db.prepare("SELECT count(*) AS n, coalesce(sum(size), 0) AS bytes FROM documents WHERE clinic_id = ? AND form_id IS NULL").bind(clinicId).first();
  return json(200, {
    enabled: true,
    count: Number(mine?.n ?? 0),
    used: Number(mine?.bytes ?? 0),
    total: await storedBytes(db),
    ...docsLimits(env),
    maxBytes: 5 * 1024 * 1024,
  });
}

/**
 * Un documento de la clínica: subirlo (PUT), bajarlo (GET), borrarlo (DELETE) o quedarse con uno que subió un paciente
 * (POST …/guardar: si no, se borra al recoger o anular su formulario).
 * @param {Request} request
 * @param {D1Database} db
 * @param {Env} env
 * @param {string} clinicId
 * @param {string} docId
 * @param {boolean} keep
 * @param {() => number} now
 */
async function clinicDoc(request, db, env, clinicId, docId, keep, now) {
  if (!DOC_ID.test(docId)) throw new HttpError(400, "El documento no tiene un id válido.");
  const docs = env.DOCS;
  if (!docs) throw noDocs();
  const row = await db.prepare("SELECT size, form_id FROM documents WHERE clinic_id = ? AND id = ?").bind(clinicId, docId).first();
  if (keep) {
    if (!row) throw new HttpError(404, "Ese documento ya no está en el servidor.");
    await db.prepare("UPDATE documents SET form_id = NULL WHERE clinic_id = ? AND id = ?").bind(clinicId, docId).run();
    return json(200, { id: docId });
  }
  if (request.method === "DELETE") {
    await forgetDocs(db, docs, [{ clinicId, id: docId }]);
    return new Response(null, { status: 204 });
  }
  if (request.method === "GET") {
    const object = row ? await docs.get(docKey(clinicId, docId)) : null;
    if (!object) throw new HttpError(404, "Ese documento no está en el servidor.");
    return new Response(object.body, { status: 200, headers: { "Content-Type": "application/octet-stream" } });
  }
  // PUT: los de la clínica (los de un paciente llegan por su enlace). Si ya está (otro intento tras un corte), no se
  // vuelve a guardar: cada documento tiene su id al azar y nunca cambia.
  if (docId.includes(".")) throw new HttpError(400, "Ese id es el de un documento que sube un paciente.");
  const bytes = await readDoc(request);
  if (row) return json(200, { id: docId, size: Number(row.size) });
  const { cap, clinicCap } = docsLimits(env);
  if (!(await fits(db, bytes.byteLength, cap))) throw full(cap);
  if ((await clinicBytes(db, clinicId)) + bytes.byteLength > clinicCap) throw clinicFull(clinicCap);
  await docs.put(docKey(clinicId, docId), bytes);
  await db
    .prepare("INSERT INTO documents (clinic_id, id, form_id, size, created_at) VALUES (?, ?, NULL, ?, ?) ON CONFLICT (clinic_id, id) DO NOTHING")
    .bind(clinicId, docId, bytes.byteLength, new Date(now()).toISOString())
    .run();
  noteStored(bytes.byteLength);
  return json(201, { id: docId, size: bytes.byteLength });
}

/**
 * El paciente sube su documento n con el enlace (sin sesión), cifrado con la clave del enlace. Mientras no envía el
 * formulario puede cambiarlo (se sustituye); después, ya no.
 * @param {Request} request
 * @param {Env} env
 * @param {string} formId
 * @param {number} n
 * @param {() => number} now
 */
async function publicFormDoc(request, env, formId, n, now) {
  const db = database(env);
  const gone = () => new HttpError(404, "Este enlace ya no vale: ha caducado o la clínica lo ha anulado. Pide otro a tu fisioterapeuta.");
  const row = await db
    .prepare("SELECT f.clinic_id, f.expires_at, f.answered_at, r.max_docs FROM patient_forms f LEFT JOIN doc_requests r ON r.form_id = f.id WHERE f.id = ?")
    .bind(formId)
    .first();
  if (!row || (row.answered_at === null && Date.parse(String(row.expires_at)) < now())) throw gone();
  if (row.answered_at !== null) throw new HttpError(409, "Ya enviaste tus documentos. Si te falta alguno, díselo a tu fisioterapeuta.");
  const clinicId = String(row.clinic_id);
  const status = await clinicStatus(db, clinicId);
  if (status?.deletedAt) throw gone();
  if (status?.suspendedAt) throw new HttpError(423, "Ahora mismo la clínica no puede recibir documentos. Inténtalo más tarde o díselo a tu fisioterapeuta.");
  if (!(n <= Number(row.max_docs ?? 0))) throw new HttpError(400, "Este enlace no admite más documentos.");
  if (!env.DOCS) throw noDocs();
  const bytes = await readDoc(request);
  const id = `${formId}.${n}`;
  const before = await db.prepare("SELECT size FROM documents WHERE clinic_id = ? AND id = ?").bind(clinicId, id).first();
  const { cap, clinicCap } = docsLimits(env);
  const extra = bytes.byteLength - Number(before?.size ?? 0);
  if (!(await fits(db, extra, cap)) || (await clinicBytes(db, clinicId)) + extra > clinicCap) {
    throw new HttpError(507, "Ahora mismo la clínica no puede recibir más documentos. Díselo a tu fisioterapeuta.");
  }
  // Cambiar el mismo documento: unas pocas veces (se equivoca de foto), no sin parar. Contado en la misma orden.
  if (before) {
    const counted = await db
      .prepare(
        `INSERT INTO form_doc_writes (form_id, n, writes) VALUES (?, ?, 1)
         ON CONFLICT (form_id, n) DO UPDATE SET writes = writes + 1 WHERE writes < ?
         RETURNING writes`,
      )
      .bind(formId, n, MAX_DOC_REWRITES)
      .first();
    if (!counted) throw new HttpError(429, "Ya has cambiado este documento varias veces. Si aún no es el bueno, díselo a tu fisioterapeuta.");
  }
  await env.DOCS.put(docKey(clinicId, id), bytes);
  await db
    .prepare(
      `INSERT INTO documents (clinic_id, id, form_id, size, created_at) VALUES (?, ?, ?, ?, ?)
       ON CONFLICT (clinic_id, id) DO UPDATE SET size = excluded.size, created_at = excluded.created_at`,
    )
    .bind(clinicId, id, formId, bytes.byteLength, new Date(now()).toISOString())
    .run();
  noteStored(bytes.byteLength - Number(before?.size ?? 0));
  return json(200, { ok: true });
}

// ---------- Comprobación de la instalación ----------

/**
 * Lo que falta en la instalación (vacío si nada). Solo lo ve quien gestiona el servidor (/v1/proveedor/salud); a
 * cualquiera, /v1/salud le dice solo si está bien y la versión (que no revela nada: el código es público).
 * @param {Env} env
 */
async function installProblems(env) {
  const problems = [];
  if (!env.DB) {
    problems.push("Falta el enlace «DB» con la base de datos D1 (Settings → Bindings).");
  } else {
    try {
      await env.DB.batch(["heads", "parts", "clinics", "members", "recovery", "creators", "clinic_status", "deltas", "delta_base", "access_requests", "patient_forms", "documents", "doc_requests", "copy_uploads", "form_doc_writes", "member_subs", "audit"].map((t) => /** @type {D1Database} */ (env.DB).prepare(`SELECT 1 FROM ${t} LIMIT 0`)));
    } catch {
      problems.push("La base de datos no tiene las tablas: ejecuta schema.sql en su consola.");
    }
  }
  if (!(env.GOOGLE_CLIENT_ID ?? "").trim()) problems.push("Falta la variable GOOGLE_CLIENT_ID.");
  if (!list(env.ALLOWED_EMAILS).length) problems.push("Falta la variable ALLOWED_EMAILS: sin correos nadie puede crear una clínica.");
  if (!list(env.ALLOWED_ORIGINS).length) problems.push("Falta la variable ALLOWED_ORIGINS: la app no podrá conectarse.");
  return problems;
}

/** @param {Env} env */
async function health(env) {
  const problems = await installProblems(env);
  if (problems.length) {
    return json(500, { ok: false, error: "La instalación del servidor está incompleta: quien lo gestiona ve qué falta en la app, en Ajustes › Proveedor.", version: SERVER_VERSION });
  }
  return json(200, { ok: true, version: SERVER_VERSION });
}

// ---------- Sesión de Google ----------

/**
 * Tokens ya comprobados: SHA-256 del token → quién es y hasta cuándo vale (ms). Nunca el token en sí.
 * @type {Map<string, { sub: string, email: string, until: number }>}
 */
const tokenCache = new Map();

/**
 * Quién hace la petición: 401 sin token o con uno que no vale. Lo que puede hacer lo decide cada ruta (ALLOWED_EMAILS
 * para crear clínicas, el equipo de cada clínica para su copia).
 * @param {Request} request
 * @param {Env} env
 * @param {{ verifyToken: NonNullable<Deps["verifyToken"]>, now: () => number, fetch?: typeof fetch }} deps
 */
async function authenticate(request, env, deps) {
  const match = /^Bearer\s+(\S+)\s*$/i.exec(request.headers.get("Authorization") ?? "");
  if (!match?.[1]) throw new HttpError(401, "Falta la sesión de Google. Vuelve a entrar con tu cuenta.");
  const token = match[1];
  const key = await sha256Hex(token);
  const now = deps.now();

  let who = tokenCache.get(key);
  if (who && who.until <= now) {
    tokenCache.delete(key);
    who = undefined;
  }
  /** @type {number | undefined} segundos que se recuerda un token recién comprobado */
  let expiresIn;
  if (!who) {
    // Quien manda sesiones falsas sin parar desde una IP: al pasar el tope ya no se pregunta a Google (429).
    const ip = clientIp(request);
    if (blocked("token", ip, BAD_TOKENS_PER_MINUTE, now)) hit("token", ip, BAD_TOKENS_PER_MINUTE, now);
    const bad = () => {
      hit("token", ip, BAD_TOKENS_PER_MINUTE, now);
      return new HttpError(401, "La sesión de Google no es válida o ha caducado. Vuelve a entrar con tu cuenta.");
    };
    /** @type {Identity} */
    let id;
    try {
      id = await deps.verifyToken(token, env);
    } catch (err) {
      if (err instanceof HttpError && err.status !== 401) throw err;
      throw bad();
    }
    if (!id || typeof id.sub !== "string" || !id.sub || typeof id.email !== "string") throw bad();
    expiresIn = Math.min(Number.isFinite(id.expiresIn) ? Number(id.expiresIn) : CACHE_SECONDS, CACHE_SECONDS);
    who = { sub: id.sub, email: id.email, until: now + expiresIn * 1000 };
  }
  if (expiresIn !== undefined && expiresIn > 0) remember(key, who, now);
  // Una sesión que hace peticiones sin parar (una app rota o una sesión robada) no se come las consultas de los demás.
  hit("account", who.sub, ACCOUNT_PER_MINUTE, now);
  return who;
}

/**
 * @param {string} key
 * @param {{ sub: string, email: string, until: number }} value
 * @param {number} now
 */
function remember(key, value, now) {
  if (tokenCache.size >= CACHE_ENTRIES) {
    for (const [k, v] of tokenCache) if (v.until <= now) tokenCache.delete(k);
    // Si siguen sin caber, fuera los más antiguos (un Map recorre en orden de llegada).
    for (const k of tokenCache.keys()) {
      if (tokenCache.size < CACHE_ENTRIES) break;
      tokenCache.delete(k);
    }
  }
  tokenCache.set(key, value);
}

/**
 * Hasta este día se aceptan también los tokens de acceso de Google (los que mandaba la app hasta noviembre de 2026),
 * para que nadie se quede fuera mientras su app se actualiza sola. Después, solo el token de identidad.
 */
const ACCESS_TOKENS_UNTIL = Date.parse("2027-01-15T00:00:00Z");

/**
 * Comprueba la sesión de Google: que sea de esta app (GOOGLE_CLIENT_ID, exacto) y que el correo esté verificado. Lo
 * que puede hacer esa cuenta se mira después, en cada ruta.
 *
 * Lo normal es un token de identidad de Google (un JWT firmado por Google, que la app pide con un «nonce» suyo): se
 * comprueba aquí mismo la firma con las claves públicas de Google, quién lo emite, para qué app es (aud) y que no
 * haya caducado, sin preguntar a Google por cada sesión. Mientras dure el paso (ACCESS_TOKENS_UNTIL), un token de
 * acceso se comprueba como antes, con Google, pero solo si es de esta app (aud, no azp).
 * @param {string} token
 * @param {Env} env
 * @returns {Promise<Identity>}
 */
async function verifyGoogleToken(token, env) {
  const clientId = (env.GOOGLE_CLIENT_ID ?? "").trim();
  if (!clientId) throw invalidSession();
  if (looksLikeJwt(token)) return verifyIdToken(token, clientId, Date.now());
  if (Date.now() >= ACCESS_TOKENS_UNTIL) throw invalidSession();
  return verifyAccessToken(token, clientId);
}

/** Tres partes y la primera es una cabecera JSON: un JWT (un token de acceso de Google nunca lo es). */
function looksLikeJwt(/** @type {string} */ token) {
  const parts = token.split(".");
  if (parts.length !== 3) return false;
  try {
    return typeof JSON.parse(new TextDecoder().decode(b64url(/** @type {string} */ (parts[0])))) === "object";
  } catch {
    return false;
  }
}

const invalidSession = () => new HttpError(401, "La sesión de Google no es válida o ha caducado. Vuelve a entrar con tu cuenta.");
const googleUnavailable = () => new HttpError(503, "No se ha podido comprobar la sesión con Google. Inténtalo de nuevo en unos minutos.");

/**
 * Pregunta a Google por un token de acceso (el paso de transición).
 * @param {string} token
 * @param {string} clientId
 * @returns {Promise<Identity>}
 */
async function verifyAccessToken(token, clientId) {
  /** @type {Response} */
  let res;
  try {
    // Si Google tarda, mejor un 503 a los 8 segundos que dejar la petición colgada.
    res = await fetch("https://www.googleapis.com/oauth2/v3/tokeninfo?access_token=" + encodeURIComponent(token), { signal: AbortSignal.timeout(8000) });
  } catch {
    throw googleUnavailable();
  }
  if (res.status >= 500) throw googleUnavailable();
  if (!res.ok) throw invalidSession();
  /** @type {Record<string, unknown>} */
  let info;
  try {
    info = await res.json();
  } catch {
    throw googleUnavailable();
  }
  // Solo «aud»: un token pedido por otra app («azp» de esta) no vale.
  const verified = info.email_verified === true || info.email_verified === "true";
  if (info.aud !== clientId || !verified || typeof info.sub !== "string" || !info.sub || typeof info.email !== "string") throw invalidSession();
  const expiresIn = Number(info.expires_in);
  return { sub: info.sub, email: info.email, expiresIn: Number.isFinite(expiresIn) ? expiresIn : undefined };
}

// ---------- Token de identidad (JWT de Google) ----------

const JWKS_URL = "https://www.googleapis.com/oauth2/v3/certs";
const ISSUERS = ["https://accounts.google.com", "accounts.google.com"];
/** Margen para relojes un poco desajustados. */
const SKEW_SECONDS = 60;

/** Las claves públicas de Google, por «kid», y hasta cuándo valen (ms). Se piden otra vez al caducar o si llega un kid nuevo. */
let jwks = { keys: /** @type {Map<string, CryptoKey>} */ (new Map()), until: 0, fetchedAt: 0 };

/** Solo para las pruebas. */
function resetGoogleKeys() {
  jwks = { keys: new Map(), until: 0, fetchedAt: 0 };
}

/**
 * @param {string} part
 * @returns {Uint8Array<ArrayBuffer>}
 */
function b64url(part) {
  const b64 = part.replace(/-/g, "+").replace(/_/g, "/") + "===".slice((part.length + 3) % 4);
  return Uint8Array.from(atob(b64), (c) => c.charCodeAt(0));
}

/**
 * @param {string} kid
 * @param {number} now ms
 * @returns {Promise<CryptoKey | undefined>}
 */
async function googleKey(kid, now) {
  const fresh = jwks.until > now;
  if (fresh && jwks.keys.has(kid)) return jwks.keys.get(kid);
  // Un kid que no está: Google ha cambiado sus claves. Se vuelve a pedir, pero como mucho una vez por minuto (que
  // tokens con kids inventados no hagan preguntar a Google sin parar).
  if (fresh && now - jwks.fetchedAt < 60_000) return undefined;
  /** @type {Response} */
  let res;
  try {
    res = await fetch(JWKS_URL, { signal: AbortSignal.timeout(8000) });
  } catch {
    throw googleUnavailable();
  }
  if (!res.ok) throw googleUnavailable();
  /** @type {{ keys?: JsonWebKey[] }} */
  let body;
  try {
    body = await res.json();
  } catch {
    throw googleUnavailable();
  }
  /** @type {Map<string, CryptoKey>} */
  const keys = new Map();
  for (const k of body.keys ?? []) {
    const id = /** @type {{ kid?: unknown }} */ (k).kid;
    if (k.kty !== "RSA" || typeof id !== "string") continue;
    try {
      keys.set(id, await crypto.subtle.importKey("jwk", { kty: "RSA", n: k.n, e: k.e }, { name: "RSASSA-PKCS1-v1_5", hash: "SHA-256" }, false, ["verify"]));
    } catch {
      /* una clave rara: fuera */
    }
  }
  if (!keys.size) throw googleUnavailable();
  const maxAge = Number(/max-age=(\d+)/.exec(res.headers.get("Cache-Control") ?? "")?.[1] ?? 3600);
  jwks = { keys, until: now + Math.min(Math.max(maxAge, 60), 86_400) * 1000, fetchedAt: now };
  return keys.get(kid);
}

/**
 * @param {string} token
 * @param {string} clientId
 * @param {number} now ms
 * @returns {Promise<Identity>}
 */
async function verifyIdToken(token, clientId, now) {
  const [h, p, s] = /** @type {[string, string, string]} */ (token.split("."));
  /** @type {Record<string, unknown>} */
  let header;
  /** @type {Record<string, unknown>} */
  let claims;
  /** @type {Uint8Array<ArrayBuffer>} */
  let signature;
  try {
    header = JSON.parse(new TextDecoder().decode(b64url(h)));
    claims = JSON.parse(new TextDecoder().decode(b64url(p)));
    signature = b64url(s);
  } catch {
    throw invalidSession();
  }
  if (header.alg !== "RS256" || typeof header.kid !== "string") throw invalidSession();
  const key = await googleKey(header.kid, now);
  if (!key) throw invalidSession();
  const ok = await crypto.subtle.verify("RSASSA-PKCS1-v1_5", key, signature, new TextEncoder().encode(`${h}.${p}`));
  if (!ok) throw invalidSession();
  const t = Math.floor(now / 1000);
  const exp = Number(claims.exp);
  const verified = claims.email_verified === true || claims.email_verified === "true";
  if (
    !ISSUERS.includes(/** @type {string} */ (claims.iss)) ||
    claims.aud !== clientId ||
    !Number.isFinite(exp) ||
    exp + SKEW_SECONDS <= t ||
    Number(claims.iat) > t + SKEW_SECONDS ||
    !verified ||
    typeof claims.sub !== "string" ||
    !claims.sub ||
    typeof claims.email !== "string"
  )
    throw invalidSession();
  return { sub: claims.sub, email: claims.email, expiresIn: Math.max(exp - t, 0) };
}

/** @param {string} text */
async function sha256Hex(text) {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(text));
  return Array.from(new Uint8Array(digest), (b) => b.toString(16).padStart(2, "0")).join("");
}

// ---------- Actividad: registro técnico y rechazos ----------
//
// Cada petición deja una línea en el registro de Cloudflare (Workers Logs, si quien gestiona el servidor lo enciende)
// con lo justo para ver un ataque o un fallo: el método, la ruta con los datos cambiados por su nombre
// («/v1/formularios/:id», nunca el id real, que abre el formulario), el código de respuesta y lo que tardó (la hora la
// pone Cloudflare). Nunca la dirección completa, la IP, el correo, el token ni el contenido.
//
// Y las respuestas 401, 403 y 429 (sesiones que no valen, permisos que no hay, demasiadas peticiones) se cuentan por
// hora en la tabla «alerts», para que el panel del proveedor enseñe las de las últimas 24 horas. Cada copia del
// servidor las junta en memoria y las escribe como mucho una vez por minuto: un ataque no multiplica las escrituras.

/** Las partes fijas de las rutas; lo demás (ids, correos, versiones, números) se cambia por «:id». */
const WORDS = new Set([
  "v1",
  "salud",
  "yo",
  "solicitud",
  "clinicas",
  "miembros",
  "copia",
  "info",
  "cambios",
  "subida",
  "fin",
  "recuperacion",
  "recuperar",
  "proveedor",
  "altas",
  "suspender",
  "contrato",
  "peticiones",
  "solicitudes",
  "formularios",
  "respuesta",
  "documentos",
  "guardar",
]);

/** La ruta sin datos: «/v1/clinicas/abc/formularios/xyz» → «/v1/clinicas/:id/formularios/:id». */
function routePattern(/** @type {string} */ path) {
  return (
    path
      .replace(/\/+$/, "")
      .split("/")
      .map((s) => (s === "" || WORDS.has(s) ? s : ":id"))
      .join("/")
      .slice(0, 120) || "/"
  );
}

/**
 * La línea del registro de una petición (un JSON corto).
 * @param {string} method
 * @param {string} path
 * @param {number} status
 * @param {number} ms
 */
function logRequest(method, path, status, ms) {
  const m = ["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS", "HEAD"].includes(method) ? method : "OTRO";
  console.log(JSON.stringify({ m, r: routePattern(path), s: status, ms: Math.max(0, Math.round(ms)) }));
}

const COUNTED = [401, 403, 429];
/** Rechazos aún sin escribir: «<hora>|<código>» → cuántos. */
let pending = new Map();
let lastFlush = 0;
const FLUSH_MS = 60_000;

/** La hora en UTC, «2026-11-20T09». */
const hourOf = (/** @type {number} */ ms) => new Date(ms).toISOString().slice(0, 13);

/** Apunta un rechazo (solo 401, 403 y 429). */
function noteStatus(/** @type {number} */ status, /** @type {number} */ now) {
  if (!COUNTED.includes(status)) return;
  const key = `${hourOf(now)}|${status}`;
  pending.set(key, (pending.get(key) ?? 0) + 1);
}

/**
 * Escribe los rechazos apuntados, como mucho una vez por minuto, y borra los de hace más de dos días. Si la tabla aún
 * no existe (falta ejecutar schema.sql) o la base falla, se pierden sin romper la petición.
 * @param {D1Database | undefined} db
 * @param {number} now
 */
async function flushAlerts(db, now) {
  if (!db || !pending.size || now - lastFlush < FLUSH_MS) return;
  const rows = [...pending];
  pending = new Map();
  lastFlush = now;
  try {
    await db.batch([
      ...rows.map(([key, n]) => {
        const [hour, status] = key.split("|");
        return db.prepare("INSERT INTO alerts (hour, status, n) VALUES (?, ?, ?) ON CONFLICT (hour, status) DO UPDATE SET n = n + excluded.n").bind(hour, Number(status), n);
      }),
      db.prepare("DELETE FROM alerts WHERE hour < ?").bind(hourOf(now - 48 * 3_600_000)),
    ]);
  } catch {
    /* sin la tabla: se cuentan otra vez cuando exista */
  }
}

/**
 * Los rechazos de las últimas 24 horas (por código), para el panel del proveedor. Null si aún no hay tabla.
 * @param {D1Database} db
 * @param {number} now
 */
async function recentAlerts(db, now) {
  const since = hourOf(now - 24 * 3_600_000);
  try {
    const { results = [] } = await db.prepare("SELECT status, sum(n) AS n FROM alerts WHERE hour > ? GROUP BY status").bind(since).all();
    const of = (/** @type {number} */ s) => Number(results.find((r) => Number(r.status) === s)?.n ?? 0);
    return { since: `${since}:00:00.000Z`, unauthorized: of(401), forbidden: of(403), tooMany: of(429) };
  } catch {
    return null;
  }
}

/** Solo para las pruebas. */
function resetAlerts() {
  pending = new Map();
  lastFlush = 0;
}

// ---------- Registro de la clínica (auditoría) ----------
//
// Quién hizo qué y cuándo en una clínica, sin ningún contenido: altas, bajas y cambios de papel en el equipo, cambiar
// el nombre, borrar o recuperar la clínica, guardar la clave de recuperación, borrar la copia o un archivo, y que
// alguien intentara entrar con el correo de otra persona del equipo desde otra cuenta de Google. Lo ve quien la
// administra (Ajustes › Equipo). Se borra a los 365 días.

/** Días que se guarda cada línea. */
const AUDIT_DAYS = 365;

/**
 * Apunta una línea. `oncePerHour`: no se repite la misma (acción y quién) en una hora (para lo que alguien de fuera
 * puede provocar sin parar). Si la tabla aún no existe (falta ejecutar schema.sql), no se apunta y no se rompe nada.
 * @param {D1Database} db
 * @param {{ clinicId: string, actor: string, action: string, target?: string, now: number, oncePerHour?: boolean }} e
 */
async function audit(db, e) {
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
async function auditLog(db, clinicId) {
  try {
    const { results = [] } = await db.prepare("SELECT at, actor, action, target FROM audit WHERE clinic_id = ? ORDER BY at DESC, id DESC LIMIT 100").bind(clinicId).all();
    return results.map((r) => ({ at: String(r.at), actor: String(r.actor), action: String(r.action), target: String(r.target ?? "") }));
  } catch {
    return null;
  }
}

// ---------- Tope de peticiones por dirección IP ----------
//
// Lo que se abre sin sesión (los formularios de los pacientes y /v1/salud) y las sesiones de Google que no valen
// llevan un tope por IP y por minuto; lo que va con sesión, un tope por cuenta y minuto. Se cuenta en la memoria de cada copia del servidor que tenga Cloudflare en
// marcha (no es un contador global): frena a quien repite peticiones sin parar desde una dirección, ahorra las
// consultas a la base y a Google, y no necesita nada que configurar. Lo que no puede hacer es evitar que esas
// peticiones cuenten en el límite diario del plan gratuito: para eso hace falta una regla de límite de Cloudflare
// delante del servidor, con un dominio propio (docs/pasos-pendientes.md).

/** Peticiones sin sesión por IP y minuto. Un paciente que rellena un formulario y sube 10 archivos hace unas 15. */
const PUBLIC_PER_MINUTE = 60;
/** Sesiones de Google que no valen, por IP y minuto, antes de dejar de preguntar a Google. */
const BAD_TOKENS_PER_MINUTE = 10;
/**
 * Peticiones con sesión por cuenta y minuto. La app, sincronizando y subiendo archivos, no pasa de unas 100; una
 * copia grande por trozos, de unas 300.
 */
const ACCOUNT_PER_MINUTE = 600;
/** Direcciones recordadas como mucho (la memoria de cada copia del servidor es pequeña). */
const MAX_KEYS = 5000;

/** @type {Map<string, { start: number, n: number }>} */
const windows = new Map();

/** La IP de quien llama, según Cloudflare. Sin ella (las pruebas), una sola clave. */
const clientIp = (/** @type {Request} */ request) => request.headers.get("CF-Connecting-IP") ?? "local";

/**
 * Cuenta una petición de `kind` desde `ip` y lanza 429 si pasa de `limit` en el último minuto.
 * @param {string} kind
 * @param {string} ip
 * @param {number} limit
 * @param {number} now ms
 */
function hit(kind, ip, limit, now) {
  const key = `${kind}|${ip}`;
  let w = windows.get(key);
  if (!w || now - w.start >= 60_000) {
    if (!w && windows.size >= MAX_KEYS) {
      for (const [k, v] of windows) if (now - v.start >= 60_000) windows.delete(k);
      for (const k of windows.keys()) {
        if (windows.size < MAX_KEYS) break;
        windows.delete(k);
      }
    }
    w = { start: now, n: 0 };
    windows.set(key, w);
  }
  w.n += 1;
  if (w.n > limit) throw new HttpError(429, "Demasiadas peticiones seguidas desde esta conexión. Espera un minuto y vuelve a intentarlo.");
}

/** Sin pasar el tope: ¿ya está bloqueada esta IP para `kind`? (para no gastar otra consulta a Google). */
function blocked(/** @type {string} */ kind, /** @type {string} */ ip, /** @type {number} */ limit, /** @type {number} */ now) {
  const w = windows.get(`${kind}|${ip}`);
  return !!w && now - w.start < 60_000 && w.n >= limit;
}

/** Solo para las pruebas: empezar de cero. */
function resetRateLimits() {
  windows.clear();
}

// ---------- Utilidades ----------

class HttpError extends Error {
  /**
   * @param {number} status
   * @param {string} message
   * @param {Record<string, unknown>} [extra] más campos para la respuesta
   */
  constructor(status, message, extra) {
    super(message);
    this.status = status;
    this.extra = extra;
  }
}

const notFound = () => new HttpError(404, "Esta dirección no existe.");

/** @param {Env} env */
function database(env) {
  if (!env.DB) throw new HttpError(500, "Falta el enlace «DB» con la base de datos D1.");
  return env.DB;
}

/**
 * El cuerpo JSON de una petición (pequeño: un nombre, un papel).
 * @param {Request} request
 * @returns {Promise<unknown>}
 */
async function readJson(request) {
  const tooBig = () => new HttpError(413, "La petición es demasiado grande.");
  // Por trozos: se corta en cuanto pasa del máximo (4 bytes por carácter como mucho), aunque no diga cuánto ocupa.
  const text = await readText(request, 40_000, tooBig);
  if (text.length > 10_000) throw tooBig();
  try {
    return JSON.parse(text);
  } catch {
    throw new HttpError(400, "La petición no es JSON válido.");
  }
}

/**
 * El cuerpo JSON de una petición, hasta `max` caracteres.
 * @param {Request} request
 * @param {number} max
 * @returns {Promise<Record<string, unknown>>}
 */
async function readBigJson(request, max) {
  const tooBig = () => new HttpError(413, "La petición es demasiado grande.");
  // Lo grande es base64 (un byte por carácter): el resto, nombres y fechas.
  const text = await readText(request, max + 4000, tooBig);
  if (text.length > max + 1000) throw tooBig();
  try {
    const body = JSON.parse(text);
    if (typeof body === "object" && body !== null) return body;
  } catch {
    /* abajo */
  }
  throw new HttpError(400, "La petición no es JSON válido.");
}

/**
 * El texto de una petición, de `maxBytes` bytes como mucho: por trozos, como {@link readBytes}.
 * @param {Request} request
 * @param {number} maxBytes
 * @param {() => HttpError} tooBig
 */
async function readText(request, maxBytes, tooBig) {
  return new TextDecoder().decode(await readBytes(request, maxBytes, tooBig));
}

/**
 * Los bytes de una petición, de `max` como mucho: se leen por trozos y se corta en cuanto pasa, aunque no diga cuánto
 * ocupa.
 * @param {Request} request
 * @param {number} max
 * @param {() => HttpError} tooBig
 */
async function readBytes(request, max, tooBig) {
  if (Number(request.headers.get("Content-Length")) > max) throw tooBig();
  /** @type {Uint8Array[]} */
  const chunks = [];
  let size = 0;
  const reader = request.body?.getReader();
  for (;;) {
    const part = reader ? await reader.read() : { done: true, value: undefined };
    if (part.done || !part.value) break;
    size += part.value.byteLength;
    if (size > max) {
      await reader?.cancel();
      throw tooBig();
    }
    chunks.push(part.value);
  }
  const bytes = new Uint8Array(size);
  let at = 0;
  for (const c of chunks) {
    bytes.set(c, at);
    at += c.byteLength;
  }
  return bytes;
}

/** Texto base64 (lo cifrado), de 1 a `max` caracteres. */
const isBase64 = (/** @type {unknown} */ v, /** @type {number} */ max) => typeof v === "string" && v.length > 0 && v.length <= max && /^[A-Za-z0-9+/]+={0,2}$/.test(v);

/**
 * Bytes (aproximados: sin descontar el relleno «=») de una copia de `chars` caracteres de base64.
 * @param {number} chars
 */
function approxBytes(chars) {
  return Math.floor((chars * 3) / 4);
}

/**
 * La versión de una cabecera If-Match, con comillas o sin ellas.
 * @param {string} value
 * @returns {string | null}
 */
function parseEtag(value) {
  const v = value.trim().replace(/^W\//, "").replace(/^"(.*)"$/, "$1").trim();
  return v === "" ? null : v;
}

/**
 * Una lista de la configuración, separada por comas o espacios.
 * @param {string | undefined} value
 */
function list(value) {
  return (value ?? "").split(/[\s,;]+/).filter(Boolean);
}

/**
 * Cabeceras CORS si la petición viene de una dirección de ALLOWED_ORIGINS; null si no. Solo direcciones https: una
 * http de la lista (localhost, para probar en un ordenador) solo vale en un servidor de pruebas (DEV = "1",
 * [env.dev] en wrangler.toml), nunca en el de la clínica aunque se haya quedado en la lista.
 * @param {Request} request
 * @param {Env} env
 * @returns {Record<string, string> | null}
 */
function corsHeaders(request, env) {
  const origin = request.headers.get("Origin");
  if (!origin) return null;
  const dev = env.DEV === "1";
  const allowed = list(env.ALLOWED_ORIGINS)
    .map((o) => o.replace(/\/+$/, "").toLowerCase())
    .filter((o) => o.startsWith("https://") || (dev && /^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(o)));
  if (!allowed.includes(origin.toLowerCase())) return null;
  return {
    "Access-Control-Allow-Origin": origin,
    Vary: "Origin",
    "Access-Control-Allow-Headers": "Authorization, Content-Type, If-Match, If-None-Match",
    "Access-Control-Allow-Methods": "GET, POST, PUT, PATCH, DELETE, OPTIONS",
    "Access-Control-Expose-Headers": "ETag",
    "Access-Control-Max-Age": "86400",
  };
}

/**
 * @param {number} status
 * @param {unknown} data
 * @param {Record<string, string>} [headers]
 */
function json(status, data, headers = {}) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { "Content-Type": "application/json; charset=utf-8", ...headers },
  });
}

// ---------- Borrador del contrato de encargado del tratamiento ----------
// Solo lo ve quien gestiona el servidor (GET /v1/proveedor/contrato). Es un BORRADOR para revisar con un abogado o un
// delegado de protección de datos: no se ha comprobado que cumpla la normativa.

const CONTRACT_HTML = `
<p><strong>BORRADOR para revisar con un profesional (abogado o delegado de protección de datos). No firmar sin revisarlo.</strong></p>
<h2>Contrato de encargo del tratamiento de datos personales (artículo 28 del RGPD)</h2>
<p>En [LOCALIDAD], a [FECHA].</p>
<h3>Reunidos</h3>
<p><strong>De una parte</strong>, [NOMBRE O RAZÓN SOCIAL DE LA CLÍNICA], con NIF [NIF], domicilio en [DIRECCIÓN] y representada por [NOMBRE Y CARGO], en adelante <em>el Responsable</em>.</p>
<p><strong>De otra parte</strong>, [NOMBRE DEL PROVEEDOR], con NIF [NIF], domicilio en [DIRECCIÓN] y correo de contacto [CORREO], en adelante <em>el Encargado</em>, que presta el servicio de la aplicación OmniClin.</p>
<p>Ambas partes se reconocen capacidad para firmar este contrato y acuerdan las siguientes cláusulas.</p>
<h3>1. Objeto</h3>
<p>El Encargado presta al Responsable el servicio de la aplicación OmniClin: una herramienta de registro y organización de la actividad de fisioterapia (fichas de pacientes, anamnesis, sesiones, mediciones, agenda y turnos del equipo). Para ello guarda en un servidor una copia cifrada de los datos de la clínica, que se sincroniza entre los dispositivos de su equipo. OmniClin es un programa de registro y organización de la actividad de fisioterapia y de medición del rendimiento físico. No es un producto sanitario: no diagnostica, no hace triaje, no predice, no vigila al paciente ni propone tratamientos. Cada valoración y cada decisión clínica es del profesional.</p>
<h3>2. Duración</h3>
<p>Este contrato dura lo mismo que la prestación del servicio. Al terminar se aplica la cláusula 10.</p>
<h3>3. Naturaleza, finalidad y datos tratados</h3>
<ul>
<li><strong>Finalidad:</strong> guardar y sincronizar la copia de los datos de la clínica y gestionar el acceso de su equipo.</li>
<li><strong>Interesados:</strong> pacientes de la clínica y profesionales de su equipo.</li>
<li><strong>Datos:</strong> identificativos y de contacto de los pacientes; datos de salud (categoría especial, artículo 9 del RGPD): historia clínica, anamnesis, exploración, sesiones, mediciones y cuestionarios; del equipo, nombre y correo electrónico.</li>
<li><strong>Tratamientos:</strong> conservación y transmisión de una copia cifrada; gestión de cuentas de acceso (correos del equipo).</li>
</ul>
<h3>4. Cifrado y acceso a los datos</h3>
<p>La copia de los datos se cifra en los dispositivos de la clínica (AES-256) con una contraseña que solo conoce la clínica, antes de llegar al servidor. El Encargado no conoce esa contraseña ni la del código de recuperación y no puede leer los datos de los pacientes. El Encargado sí trata, para prestar el servicio, el nombre de la clínica, los correos de su equipo, el tamaño de la copia y las fechas de uso. Si la clínica usa los formularios para el paciente, el servidor guarda además, hasta que la clínica los recoge, lo que envía el paciente, cifrado en su navegador para la clínica (el Encargado no puede leerlo). Si la clínica guarda documentos de sus pacientes (informes en PDF), se cifran igual antes de salir del dispositivo (o del navegador del paciente) y se guardan en un almacén de archivos de Cloudflare con jurisdicción en la Unión Europea; el Encargado solo ve cuánto ocupan. La clínica custodia su contraseña y su código de recuperación: si los pierde, el Encargado no puede recuperar los datos.</p>
<h3>5. Obligaciones del Encargado</h3>
<ol>
<li>Tratar los datos solo para prestar el servicio y siguiendo las instrucciones documentadas del Responsable, incluidas las de este contrato.</li>
<li>Garantizar que las personas autorizadas a tratar los datos se han comprometido a respetar su confidencialidad.</li>
<li>Aplicar las medidas de seguridad del artículo 32 del RGPD descritas en el anexo.</li>
<li>No recurrir a otro encargado sin autorización del Responsable. El Responsable autoriza a los subencargados del anexo; el Encargado avisará de cualquier cambio con al menos 30 días de antelación para que el Responsable pueda oponerse.</li>
<li>Asistir al Responsable, en lo que le sea posible, para responder a las solicitudes de ejercicio de derechos de los interesados.</li>
<li>Notificar al Responsable, sin dilación indebida y a más tardar en 48 horas desde que tenga conocimiento, cualquier violación de la seguridad que afecte a los datos, con la información necesaria para que el Responsable cumpla los artículos 33 y 34 del RGPD.</li>
<li>Poner a disposición del Responsable la información necesaria para demostrar el cumplimiento de este contrato y permitir las auditorías razonables que este solicite.</li>
<li>Llevar el registro de actividades de tratamiento como encargado (artículo 30.2 del RGPD).</li>
</ol>
<h3>6. Obligaciones del Responsable</h3>
<ol>
<li>Ser el responsable del tratamiento: informar a los pacientes, recabar los consentimientos que procedan y atender sus derechos.</li>
<li>Elegir y custodiar la contraseña de cifrado y el código de recuperación, y dar acceso solo a su equipo.</li>
<li>Conservar las historias clínicas el plazo que marca la ley (como mínimo cinco años desde el alta de cada proceso asistencial, Ley 41/2002) y guardar copias de seguridad.</li>
<li>Velar por que su equipo cumpla la normativa y su deber de confidencialidad, y mantener protegidos sus dispositivos.</li>
</ol>
<h3>7. Subencargados</h3>
<p>Se autorizan los subencargados del anexo. El Encargado les impone por contrato las mismas obligaciones de protección de datos.</p>
<h3>8. Transferencias internacionales</h3>
<p>La copia cifrada se guarda en una base de datos de Cloudflare con jurisdicción en la Unión Europea. El inicio de sesión con Google puede implicar transferencias a Estados Unidos, amparadas en el Marco de Privacidad de Datos UE-EE. UU. o en cláusulas contractuales tipo, según el contrato de Google.</p>
<h3>9. Suspensión del servicio</h3>
<p>Si el servicio se suspende (por ejemplo, por impago), el Responsable puede seguir descargando su copia, pero no guardar cambios en el servidor, hasta su reactivación o la terminación del contrato.</p>
<h3>10. Fin de la prestación</h3>
<p>Al terminar el servicio, el Responsable descarga su copia de seguridad y la conserva bajo su responsabilidad. Cuando el Responsable borra su clínica, declara conservar esa copia y el servidor guarda constancia de quién lo hizo, cuándo y con qué declaración. Los datos quedan 30 días en la papelera, durante los cuales el Responsable puede recuperarlos; después el Encargado los suprime de su servidor, salvo obligación legal de conservarlos.</p>
<h3>11. Responsabilidad</h3>
<p>Cada parte responde de sus incumplimientos conforme al artículo 82 del RGPD. [LIMITACIONES DE RESPONSABILIDAD, A REVISAR]</p>
<h3>12. Ley aplicable</h3>
<p>Este contrato se rige por la ley española y el Reglamento (UE) 2016/679 (RGPD) y la Ley Orgánica 3/2018 (LOPDGDD). [JURISDICCIÓN]</p>
<h3>Anexo I. Medidas de seguridad</h3>
<ul>
<li>Cifrado de la copia en el dispositivo (AES-256-GCM, clave derivada con PBKDF2-SHA-256 de 600 000 iteraciones) antes de enviarla; el servidor rechaza copias sin cifrar.</li>
<li>Documentos de los pacientes cifrados en el dispositivo (AES-256-GCM, con una clave propia de cada documento que solo está en la copia cifrada de la clínica o en el enlace del paciente); el servidor rechaza documentos sin cifrar y no guarda más de 10 GB en total.</li>
<li>Acceso al servidor solo con sesión de Google verificada y solo para el equipo de cada clínica; los permisos del equipo los gestiona su administrador.</li>
<li>Conexiones cifradas (HTTPS). Registros de peticiones desactivados; nunca se registran el contenido ni los tokens.</li>
<li>Control de versiones de la copia para que un dispositivo no pise los cambios de otro.</li>
<li>En los dispositivos: PIN de la aplicación obligatorio en las clínicas y bloqueo por inactividad.</li>
</ul>
<h3>Anexo II. Subencargados autorizados</h3>
<ul>
<li>Cloudflare, Inc. (y sus filiales): alojamiento del servidor, de la base de datos y de los documentos (jurisdicción UE). Contrato: Cloudflare Customer DPA.</li>
<li>Google LLC / Google Ireland Ltd.: inicio de sesión con cuenta de Google y, si la clínica lo activa, Google Calendar y Google Drive de cada profesional.</li>
<li>GitHub, Inc.: publicación de la aplicación web (no trata datos de pacientes).</li>
</ul>
<p>Firmado por ambas partes:</p>
<p>El Responsable: ______________________ &nbsp;&nbsp;&nbsp; El Encargado: ______________________</p>
`;
