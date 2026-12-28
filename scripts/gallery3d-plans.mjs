// Rehace la tabla de colocaciones del examinador de la galería 3D (src/gallery/three/plans.json).
// Buscar dónde se pone y cómo mueve los brazos sin chocar con nada en ningún instante cuesta segundos por
// figura; la tabla lo deja hecho. Uso: node scripts/gallery3d-plans.mjs [filtro de tests] [--repasar]. Con filtro (ids separados por comas)
// solo rehace esas figuras y conserva las demás; con --repasar solo hace las nuevas y retoca las que fallan. Después, rehacer las cámaras.
import { build } from "esbuild";
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { availableParallelism, tmpdir } from "node:os";
import { join } from "node:path";
import { pathToFileURL } from "node:url";
import { Worker } from "node:worker_threads";

const keep = process.argv.includes("--repasar");
const filter = process.argv.slice(2).find((a) => !a.startsWith("--")) ?? "";
const dir = mkdtempSync(join(tmpdir(), "plans-"));
const entry = `
import { parentPort, workerData } from "node:worker_threads";
import { drawn as tests } from "./src/gallery/data/figuras";
import { planKey } from "./src/gallery/three/cameras";
import PLANS from "./src/gallery/three/plans.json";
import { nudgePlan, packPlan, planExaminer } from "./src/gallery/three/examiner";
import { planScore, polishPlan } from "./src/gallery/three/polish";
import { layoutPatient } from "./src/gallery/three/layout";
const figs = tests.filter((t) => workerData.filter.split(",").some((x) => t.id.includes(x))).flatMap((t) => t.figures).filter((f) => f.hands?.length && f.examiner !== "none");
const out = {};
figs.forEach((f, i) => {
  if (i % workerData.n !== workerData.k) return;
  const L = layoutPatient(f);
  // Con «--repasar», parte de la colocación guardada y solo toca las que fallan.
  let plan = planExaminer(f, L, !workerData.keep);
  if (workerData.keep && plan) {
    // Vuelve a apoyar los pies en el suelo (por si ha cambiado la forma de una postura).
    const lift = plan.lift;
    plan = { ...nudgePlan(plan, 0, 0, 0), ...(plan.alt ? { alt: nudgePlan(plan.alt, 0, 0, 0) } : {}) };
    if (planKey(f) in PLANS && Math.abs(plan.lift - lift) < 0.05 && planScore(f, L, plan) <= 0) return;
  }
  // Repaso con la animación de verdad: si algo choca en algún instante, se prueban variantes de los brazos.
  if (plan) {
    let best = polishPlan(f, L, plan);
    // Si ni así queda bien, se prueba con el examinador 3 cm más allá o más acá.
    for (const [fwd, right] of plan.alt ? [] : [[0, -3], [0, 3], [-3, 0], [3, 0], [-3, -3], [3, -3], [-3, 3], [3, 3]]) {
      if (planScore(f, L, best) <= 0) break;
      const cand = polishPlan(f, L, nudgePlan(plan, fwd, right, 0));
      if (planScore(f, L, cand) < planScore(f, L, best)) best = cand;
    }
    out[planKey(f)] = packPlan(best);
  }
});
// Las claves de todas las figuras (para quitar de la tabla las de figuras que ya no existen o han cambiado).
const keys = workerData.k === 0 ? tests.flatMap((t) => t.figures).filter((f) => f.hands?.length && f.examiner !== "none").map(planKey) : [];
parentPort.postMessage({ out, keys });
`;
await build({ stdin: { contents: entry, resolveDir: process.cwd(), loader: "ts" }, bundle: true, platform: "node", format: "esm", outfile: join(dir, "w.mjs"), logLevel: "error" });
const n = Math.max(1, availableParallelism() - 1);
const parts = await Promise.all(
  Array.from({ length: n }, (_, k) => new Promise((ok, ko) => {
    const w = new Worker(new URL(pathToFileURL(join(dir, "w.mjs"))), { workerData: { n, k, filter, keep } });
    w.on("message", ok);
    w.on("error", ko);
  })),
);
rmSync(dir, { recursive: true, force: true });
const prev = (filter || keep) && existsSync("src/gallery/three/plans.json") ? JSON.parse(readFileSync("src/gallery/three/plans.json", "utf8")) : {};
const current = new Set(parts.flatMap((p) => p.keys));
const all = Object.fromEntries(Object.entries(Object.assign(prev, ...parts.map((p) => p.out))).filter(([k]) => current.has(k)));
const sorted = Object.fromEntries(Object.entries(all).sort(([a], [b]) => a.localeCompare(b)));
writeFileSync("src/gallery/three/plans.json", JSON.stringify(sorted).replace(/\},"/g, '},\n"') + "\n");
console.log("colocaciones:", Object.keys(sorted).length, "rehechas:", parts.reduce((a, p) => a + Object.keys(p.out).length, 0));
