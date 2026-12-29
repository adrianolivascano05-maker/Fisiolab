// @ts-check
// Pone en Cloudflare el servidor (cloudflare/worker.js) y crea las tablas que falten (cloudflare/schema.sql). Lo usa el
// flujo «Servidor» de GitHub (.github/workflows/servidor.yml), a mano. Solo cambia el código: la llamada de Cloudflare
// que usa (…/scripts/<nombre>/content) no toca las variables, las claves ni los enlaces a la base y a los archivos, que
// siguen en el panel. Las tablas van antes que el código: sin ellas, el servidor nuevo no deja entrar en las clínicas.
import { readFileSync } from "node:fs";
import { pathToFileURL } from "node:url";

const API = "https://api.cloudflare.com/client/v4";
export const WORKER = "cenit-datos";
export const DATABASE = "cenit-datos";

/**
 * Las órdenes de schema.sql, una a una. Solo admite crear lo que no exista: con cualquier otra cosa (borrar, cambiar)
 * se para, que eso se hace a mano y con una copia.
 * @param {string} sql
 */
export function statements(sql) {
  const list = sql
    .replace(/--.*$/gm, "")
    .split(";")
    .map((s) => s.trim().replace(/\s+/g, " "))
    .filter(Boolean);
  for (const s of list) if (!/^CREATE (TABLE|INDEX) IF NOT EXISTS /i.test(s)) throw new Error(`schema.sql lleva algo que no es «CREATE … IF NOT EXISTS»: ${s.slice(0, 60)}`);
  return list;
}

/** @param {string} worker */
export function versionOf(worker) {
  const v = /^(?:export )?const SERVER_VERSION = "([^"]+)"/m.exec(worker)?.[1];
  if (!v) throw new Error("worker.js no dice su versión (SERVER_VERSION).");
  return v;
}

/**
 * @param {{ account: string; token: string; healthUrl: string; worker: string; schema: string; fetch?: typeof fetch; log?: (s: string) => void; wait?: (ms: number) => Promise<void> }} o
 */
export async function deploy({ account, token, healthUrl, worker, schema, fetch: call = fetch, log = console.log, wait = (ms) => new Promise((r) => setTimeout(r, ms)) }) {
  // Todo lo que puede estar mal aquí se mira antes de tocar nada.
  const version = versionOf(worker);
  const tables = statements(schema);

  /** @param {string} path @param {RequestInit} [init] */
  const api = async (path, init = {}) => {
    const r = await call(`${API}/accounts/${account}${path}`, { ...init, headers: { ...init.headers, Authorization: `Bearer ${token}` } });
    const body = /** @type {any} */ (await r.json().catch(() => null));
    if (!r.ok || !body?.success) throw new Error(`Cloudflare no ha aceptado ${init.method ?? "GET"} ${path.replace(/\?.*/, "")} (${r.status}): ${body?.errors?.map((/** @type {any} */ e) => e.message).join("; ") || "sin detalle"}`);
    return body.result;
  };

  const found = (await api(`/d1/database?name=${DATABASE}`)).find((/** @type {any} */ d) => d.name === DATABASE);
  if (!found) throw new Error(`No encuentro la base «${DATABASE}» en esta cuenta.`);
  const { bookmark } = await api(`/d1/database/${found.uuid}/time_travel/bookmark`);
  log(`Punto de vuelta de la base (Time Travel, vale 7 días en el plan gratuito): ${bookmark}`);

  for (const sql of tables) await api(`/d1/database/${found.uuid}/query`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ sql }) });
  log(`Tablas e índices al día (${tables.length}; las que ya estaban no cambian).`);

  const form = new FormData();
  form.set("metadata", new Blob([JSON.stringify({ main_module: "worker.js" })], { type: "application/json" }));
  form.set("worker.js", new File([worker], "worker.js", { type: "application/javascript+module" }));
  await api(`/workers/scripts/${WORKER}/content`, { method: "PUT", body: form });
  log(`Código ${version} subido.`);

  // Tarda unos segundos en llegar a todas partes.
  let last = "sin respuesta";
  for (let i = 0; i < 12; i++) {
    const r = await call(healthUrl, { cache: "no-store" }).catch(() => null);
    const h = /** @type {any} */ (await r?.json().catch(() => null));
    last = h ? JSON.stringify(h) : `respuesta ${r?.status ?? "sin conexión"}`;
    if (h?.ok === true && h.version === version) {
      log(`Comprobado: el servidor responde bien y dice ${version}.`);
      return version;
    }
    await wait(5000);
  }
  throw new Error(`El servidor no dice que esté bien con la versión ${version} (última respuesta: ${last}). Para volver: Cloudflare → Workers & Pages → ${WORKER} → Deployments → la anterior → Rollback.`);
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const { CLOUDFLARE_ACCOUNT_ID: account, CLOUDFLARE_API_TOKEN: token, SALUD_URL: healthUrl } = process.env;
  if (!account || !token || !healthUrl) {
    console.error("Faltan CLOUDFLARE_ACCOUNT_ID, CLOUDFLARE_API_TOKEN o SALUD_URL (docs/pasos-pendientes.md, «El servidor, desde GitHub»).");
    process.exit(1);
  }
  const read = (/** @type {string} */ f) => readFileSync(new URL(`../cloudflare/${f}`, import.meta.url), "utf8");
  deploy({ account, token, healthUrl, worker: read("worker.js"), schema: read("schema.sql") }).catch((e) => {
    console.error(e instanceof Error ? e.message : e);
    process.exit(1);
  });
}
