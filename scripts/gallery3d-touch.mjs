// Mide en el maniquí nuevo si los cuerpos se atraviesan (cm). Uso, con `npx vite --port 5199`:
//   node scripts/gallery3d-touch.mjs salida.json [ids separados por comas | todos | k/n] [pestañas a la vez]
import { writeFileSync } from "node:fs";
import { createRequire } from "node:module";
const { chromium } = createRequire(process.env.PW ?? import.meta.url)("playwright");
const [out = "touch.json", which = "rod-lachman,hom-neer", par = "3"] = process.argv.slice(2);
const b = await chromium.launch({ args: ["--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"] });
const open = async () => {
  const p = await b.newPage();
  p.on("pageerror", (e) => console.log("pageerror:", e.message.slice(0, 300)));
  await p.goto("http://localhost:5199/scripts/gallery3d-touch.html" + (process.env.PIEL ? "?piel&cuando" : ""));
  await p.waitForFunction(() => window.done, null, { timeout: 40000 });
  return p;
};
const pages = await Promise.all(Array.from({ length: Number(par) }, open));
// «todos», «k/n» (uno de cada n, desde el k: para repartir el trabajo o mirar una muestra) o una lista de ids.
const part = which.match(/^(\d+)\/(\d+)$/);
const ids = which === "todos" || part ? (await pages[0].evaluate(() => window.ids)).filter((_, i) => !part || i % +part[2] === +part[1]) : which.split(",");
if (process.env.COST) for (const s of ["clean", "mannequin"]) console.log(s, JSON.stringify(await pages[0].evaluate((x) => (window.cost("rod-lachman", x), window.cost("rod-lachman", x)), s)));
const res = {};
const queue = [...ids];
await Promise.all(
  pages.map(async (p) => {
    for (let id = queue.shift(); id; id = queue.shift()) {
      try {
        for (const [k, v] of await p.evaluate((i) => window.touch(i), id)) res[k] = v;
      } catch (e) {
        res[id] = { error: e.message.slice(0, 200) };
      }
    }
  }),
);
// Lo que más se repite: qué parte se mete en cuál.
const pairs = {};
for (const v of Object.values(res)) for (const [k, d] of Object.entries(v)) if (d > 1 && !k.startsWith("hueco")) { const q = k.replace(/\b[rl]_/g, ""); (pairs[q] ??= []).push(d); }
console.log(Object.entries(pairs).sort((a, c) => c[1].length - a[1].length).slice(0, 14).map(([k, d]) => `${k} ×${d.length} máx ${Math.max(...d)}`).join("\n"));
writeFileSync(out, JSON.stringify(res, null, 1));
await b.close();
const rows = Object.entries(res).map(([k, v]) => [k, Math.max(0, ...Object.entries(v).filter(([q]) => !q.startsWith("hueco")).map(([, d]) => +d || 0)), v]);
console.log("figuras", rows.length, "| >1 cm:", rows.filter((r) => r[1] > 1).length, "| >2 cm:", rows.filter((r) => r[1] > 2).length);
for (const [k, d, v] of rows.sort((a, c) => c[1] - a[1]).slice(0, Number(process.env.TOP ?? 12))) console.log(k, d, JSON.stringify(Object.fromEntries(Object.entries(v).sort((a, c) => c[1] - a[1]).slice(0, 6))));
