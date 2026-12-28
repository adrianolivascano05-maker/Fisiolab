// Saca de tests_clinicos_maestro.json (la revisión bibliográfica, fuera del repositorio) lo que enseña la Biblioteca
// en «Por patología», un archivo por región (y otro, «transversal», con lo que no es de ninguna zona):
//   node scripts/evidencia-biblioteca.mjs <tests_clinicos_maestro.json> [region_id | todas] [--algoritmos]
//   node scripts/evidencia-biblioteca.mjs <tests_clinicos_maestro.json> --comprobar     (solo mira los algoritmos)
// No toca las fichas (src/gallery/data). Deja fuera, y lo cuenta:
// - los tests eliminados del catálogo (`activo_en_app: false`) y las patologías que se quedan sin ninguno;
// - los textos que hablan de precisión sin una cifra contrastada detrás (en `accuracy`);
// - los que mandan hacer algo o hablan de urgencia (la Biblioteca informa: no dice qué hacer con un paciente);
// - los algoritmos, salvo con --algoritmos y si todos sus pasos cuadran con el papel de cada test.
import { readFileSync, writeFileSync } from "node:fs";

const args = process.argv.slice(2);
const [file, only = "todas"] = args.filter((a) => !a.startsWith("--"));
if (!file) throw new Error("Uso: node scripts/evidencia-biblioteca.mjs <maestro.json> [region_id | todas] [--algoritmos | --comprobar]");
const m = JSON.parse(readFileSync(file, "utf8"));
const all = [...m.items_originales_auditados, ...m.items_nuevos_evidencia, ...m.items_extra_auditoria];
const byId = new Map(all.map((i) => [i.id, i]));

const clean = (o) => Object.fromEntries(Object.entries(o).filter(([, v]) => v !== null && v !== undefined && v !== "" && !(Array.isArray(v) && !v.length)));
/** Sin las notas internas de la revisión («…; cifras puntuales pendientes de incorporar en accuracy[]»). */
const tidy = (s) => s?.replace(/(?:;| y no cuenta aún con) cifras [^;.]*accuracy\[\]/g, "").replace(/\s*\((?:LR\+ infinito )?guardado como null\)/g, "").trim();
const pathologiesOf = (i) => new Set(i.patologias.map((p) => p.patologia_id));

// ───── Textos que no pasan ─────
const held = [];
const PRECISION = /\b(Sn|Sp|LR|AUC|VPP|VPN|DOR)\b|\bsensibilidad(?! (?:protectora|vibratoria|dermat|táctil))|especificidad|\bsensible|(?:más|muy) (?:específic|precis)[ao]|probabilidad|\bprecisión/i;
/** Decir que faltan estudios no es dar una cifra. */
const NO_STUDIES = /\bsin estudios?\b|escasa evidencia|^pendiente/i;
const ORDERS = /urgente|\bimagen si\b|\bderivar\b|\bremitir\b|\bsolicit/i;
const numbers = (s) => [...s.matchAll(/(?:LR\s*[+\-−]?|Sn|Sp|VPP|VPN|AUC|DOR)\D{0,4}(\d+(?:[.,]\d+)?)|(\d+(?:[.,]\d+)?)\s*%/g)].map((x) => Number((x[1] ?? x[2]).replace(",", ".")));
/** El texto, o nada si dice algo de precisión que no está contrastado o si manda hacer algo. */
function checked(i, text, where) {
  const s = tidy(text);
  if (!s) return undefined;
  const known = JSON.stringify([i.accuracy, i.cortes?.map((c) => [c.lrPos, c.lrNeg, c.prob_previa, c.prob_post])]).replace(/(\d),(\d)/g, "$1.$2");
  const has = (n) => new RegExp(`(?<![\\d.])${String(n).replace(".", "\\.")}(?:\\.0+)?(?![\\d]|\\.\\d)`).test(known);
  const why = ORDERS.test(s) ? "manda hacer algo" : PRECISION.test(s) && !NO_STUDIES.test(s) && (!i.accuracy?.length || !numbers(s).every(has)) ? "precisión sin contrastar" : null;
  if (why) held.push({ id: i.id, where, why, text: s });
  return why ? undefined : s;
}

// ───── Algoritmos: cada paso de descartar o confirmar, con el papel que el test tiene en esa patología ─────
// Un paso «diferencial» compara con otras patologías: sus tests pueden ser de otra, pero de la misma zona (si no, la app no podría enlazarlos).
const regionOfPathology = new Map(m.patologias_catalogo.map((p) => [p.patologia_id, p.region_id]));
function algorithmFaults() {
  const out = [];
  for (const a of m.algoritmos_por_patologia) {
    for (const p of a.pasos) {
      for (const id of p.item_ids ?? []) {
        const i = byId.get(id);
        if (!i) out.push(`${a.id}: ${id} no existe`);
        else if (!i.activo_en_app) out.push(`${a.id}: ${id} está retirado`);
        else {
          const roles = i.patologias.filter((x) => x.patologia_id === a.patologia_id).map((x) => x.rol);
          const near = i.patologias.some((x) => regionOfPathology.get(x.patologia_id) === regionOfPathology.get(a.patologia_id));
          if (!roles.length && p.tipo === "diferencial") {
            if (!near) out.push(`${a.id}: ${id} es de otra zona que ${a.patologia_id}`);
          } else if (!roles.length) out.push(`${a.id}: ${id} no está asignado a ${a.patologia_id}`);
          else if (/^(descartar|confirmar)$/.test(p.tipo) && ![...roles, ...(i.cortes ?? []).map((c) => c.significado)].includes(p.tipo)) out.push(`${a.id}: ${id} sale para ${p.tipo} y su papel es ${roles.join("/")}`);
        }
      }
    }
  }
  return out;
}

/** Un paso que clasifica la urgencia o pide derivar: la técnica entera se queda fuera (quitar solo el paso la cambiaría). */
const TRIAGE = /urgente|\bderivar\b|\bremitir\b/i;

const uses = (id) => ({
  ruleOut: m.clusters_potentes.descartar_rule_out.some((c) => c.item_id === id) || undefined,
  ruleIn: m.clusters_potentes.confirmar_rule_in.some((c) => c.item_id === id) || undefined,
});

/** La técnica de un test nuevo, solo si está entera y con su fuente. */
function technique(i) {
  if (i.app_id || !i.purpose || !i.position || !i.steps?.length || !i.positive || !i.interpretation || !i.tecnica_fuente) return undefined;
  const bad = [i.purpose, i.position, ...i.steps, i.positive, i.cautions].find((x) => TRIAGE.test(x ?? ""));
  if (bad) {
    held.push({ id: i.id, where: "técnica entera", why: "habla de urgencia", text: bad });
    return undefined;
  }
  return clean({ purpose: i.purpose, position: i.position, steps: i.steps, positive: tidy(i.positive), interpretation: checked(i, i.interpretation, "interpretación"), cautions: tidy(i.cautions), measure: i.measure, source: String(i.tecnica_fuente) });
}

function reuses(i) {
  if (i.app_id) return undefined;
  const linked = new Set((i.componentes ?? []).filter((c) => byId.get(c.item_id)?.app_id).map((c) => c.item_id));
  const list = (i.animacion?.reutiliza_tests ?? []).filter((t) => !linked.has(t.item_id) && byId.get(t.item_id)?.activo_en_app).map((t) => t.item_id);
  return list.length ? list : undefined;
}

function regionFile(region) {
  const active = all.filter((i) => i.activo_en_app);
  const pathologies = m.patologias_catalogo
    .filter((p) => p.region_id === region && active.some((i) => i.patologias.some((x) => x.patologia_id === p.patologia_id)))
    .map((p) => ({ id: p.patologia_id, name: p.nombre, phase: p.fase }))
    .sort((a, b) => a.phase.localeCompare(b.phase));
  const ids = new Set(pathologies.map((p) => p.id));
  const mine = active.filter((i) => i.patologias.some((p) => ids.has(p.patologia_id)));
  const items = mine.map((i) =>
    clean({
      id: i.id,
      testId: i.app_id,
      name: i.nombre,
      kind: i.kind,
      links: i.patologias.filter((p) => ids.has(p.patologia_id)).map((p) => clean({ pathology: p.patologia_id, role: p.rol, note: checked(i, p.criterio_diferencial, "nota") })),
      // Sirve para más de una patología: sus cifras y cortes no dicen de cuál son, así que no se resumen en las listas.
      shared: pathologiesOf(i).size > 1 || undefined,
      cuts: i.cortes?.map((c) => clean({ text: ORDERS.test(c.criterio) ? checked(i, c.criterio, "corte") : tidy(c.criterio), role: c.significado, lrPos: c.lrPos, lrNeg: c.lrNeg })).filter((c) => c.text),
      parts: i.componentes?.map((c) => clean({ text: c.texto, testId: byId.get(c.item_id)?.app_id })),
      // Reglas y agrupaciones sin ficha propia: los tests con vídeo que usan y que no estén ya enlazados en sus componentes.
      reuses: reuses(i),
      figures: (i.accuracy ?? []).map((a) =>
        clean({
          sens: a.sens, spec: a.spec, lrPos: a.lrPos, lrNeg: a.lrNeg, ci: a.ic95, n: a.n, context: tidy(a.context),
          source: a.source, citation: a.citation?.replace("et al..", "et al."), pmid: a.pmid, doi: a.doi,
        }),
      ),
      warnings: i.avisos,
      pmids: i.pmids,
      technique: technique(i),
      licence: i.licencia,
      officialUrl: i.enlace_oficial?.startsWith("https://") ? i.enlace_oficial : undefined,
      ...uses(i.id),
    }),
  );
  const algorithms = args.includes("--algoritmos")
    ? m.algoritmos_por_patologia
        .filter((a) => ids.has(a.patologia_id))
        .map((a) => ({ id: a.id, pathology: a.patologia_id, steps: a.pasos.map((p) => clean({ type: p.tipo, text: p.texto, items: p.item_ids, pmids: p.pmids })) }))
    : [];
  const out = clean({ region, version: m.metadata.data_version, date: m.metadata.updated_at, pathologies, items, algorithms });
  writeFileSync(new URL(`../src/gallery/evidencia/${region}.json`, import.meta.url), `${JSON.stringify(out, null, 1)}\n`);
  console.log(
    `${region}: ${pathologies.length} patologías, ${items.length} tests (${items.filter((i) => !i.testId).length} nuevos, ${items.filter((i) => i.technique).length} con técnica)`,
  );
}

const faults = algorithmFaults();
if (args.includes("--comprobar") || args.includes("--algoritmos")) {
  console.log(`Algoritmos: ${m.algoritmos_por_patologia.length}, pasos que no cuadran: ${faults.length}`);
  for (const f of faults) console.log(`  ${f}`);
}
if (args.includes("--algoritmos") && faults.length) throw new Error("No se pasan los algoritmos hasta que cuadren todos los pasos.");
if (!args.includes("--comprobar")) {
  const known = [...new Set(m.patologias_catalogo.map((p) => p.region_id))];
  if (only !== "todas" && !known.includes(only)) throw new Error(`No existe la región ${only}: ${known.join(", ")}`);
  for (const region of only === "todas" ? known : [only]) regionFile(region);
  const seen = new Map(held.map((h) => [`${h.id}|${h.text}`, h]));
  console.log(`Textos que no pasan: ${seen.size}`);
  for (const h of seen.values()) console.log(`  ${h.id} (${h.where}, ${h.why}): ${h.text}`);
}
