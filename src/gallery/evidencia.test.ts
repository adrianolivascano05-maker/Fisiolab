import { createElement, type ReactElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { MemoryRouter } from "react-router";
import { describe, expect, it } from "vitest";
import { tests } from "./data";
import { newFigures } from "./data/nuevos";
import { ALGORITHMS, findItem, itemsFor, PHASES, reviewOf, ROLES, rolesIn, type RegionReview, type ReviewItem } from "./evidencia";
import { AlgorithmSteps, decimals, keyFigure, TechniqueCard } from "./PathologyPages";
import { regions } from "./regions";
import { REMOVED } from "./removed";

const reviews: RegionReview[] = [...regions.map((r) => reviewOf(r.id)!), reviewOf("transversal")!];
const html = (el: ReactElement) => renderToStaticMarkup(createElement(MemoryRouter, null, el));
const cervical = reviewOf("cervical")!;

describe("evidencia revisada (Por patología)", () => {
  it("todo enlaza con algo que existe", () => {
    expect(reviews.every(Boolean)).toBe(true);
    for (const r of reviews) {
      const ids = new Set(r.items.map((i) => i.id));
      expect(ids.size).toBe(r.items.length);
      for (const p of r.pathologies) expect(PHASES[p.phase], p.id).toBeTruthy();
      for (const i of r.items) {
        if (i.testId) expect(tests.some((t) => t.id === i.testId), i.id).toBe(true);
        for (const p of i.parts ?? []) if (p.testId) expect(tests.some((t) => t.id === p.testId), p.testId).toBe(true);
        for (const l of i.links) {
          expect(r.pathologies.some((p) => p.id === l.pathology), `${i.id} → ${l.pathology}`).toBe(true);
          expect(ROLES.some((x) => x.id === l.role), l.role).toBe(true);
        }
        for (const f of i.figures ?? []) expect(f.pmid, `${i.id}: cifra sin fuente`).toMatch(/^\d+$/);
      }
    }
  });

  it("cada figura nueva es de un test nuevo con técnica, en su región, y dice qué se ha supuesto", () => {
    expect(new Set(newFigures.map((x) => x.id)).size).toBe(newFigures.length);
    for (const x of newFigures) {
      const i = reviewOf(x.region)?.items.find((y) => y.id === x.id);
      expect(i?.technique, x.id).toBeTruthy();
      expect(i?.testId, x.id).toBeUndefined();
      expect(i?.kind, x.id).not.toBe("cluster");
      for (const f of x.figures) expect(f.supuestos?.length, x.id).toBeGreaterThan(0);
    }
  });

  it("los tests que usa una regla nueva existen y no se repiten en «Qué incluye»", () => {
    const withReuse = reviews.flatMap((r) => r.items.filter((i) => i.reuses));
    expect(withReuse.length).toBeGreaterThan(5);
    for (const i of withReuse)
      for (const id of i.reuses!) {
        const hit = findItem(id);
        expect(hit, `${i.id} → ${id}`).toBeTruthy();
        expect(i.parts?.some((p) => p.testId && p.testId === hit!.i.testId), `${i.id} → ${id}`).toBeFalsy();
      }
  });

  it("no se pierde ninguna ficha: todas las de la región están en alguna patología", () => {
    for (const r of reviews)
      for (const t of tests.filter((x) => x.region === r.region)) {
        const i = r.items.find((x) => x.testId === t.id);
        expect(i, t.id).toBeTruthy();
        expect(r.pathologies.some((p) => rolesIn(i!, p.id).length), t.id).toBe(true);
      }
  });

  it("lo eliminado del catálogo no queda en ningún sitio, ni patologías vacías", () => {
    const gone = Object.keys(REMOVED);
    expect(gone).toHaveLength(16);
    expect(tests.filter((x) => gone.includes(x.id)).map((x) => x.id)).toEqual([]);
    const items = reviews.flatMap((r) => r.items);
    expect(items.filter((i) => (i.testId && gone.includes(i.testId)) || ["new_029", "new_037", "new_057", "new_079", "new_086", "extra_002"].includes(i.id))).toEqual([]);
    for (const r of reviews) for (const p of r.pathologies) expect(r.items.some((i) => rolesIn(i, p.id).length), p.id).toBe(true);
    const pathologies = reviews.flatMap((r) => r.pathologies.map((p) => p.id));
    for (const id of ["cervical-inestabilidad-superior", "codo-neuropatia-mediano", "lumbar-espondilolisis", "lumbar-signos-no-organicos"]) expect(pathologies).not.toContain(id);
  });

  it("el Ober es una medida de aducción de cadera, no un test de la cintilla", () => {
    const ober = tests.find((x) => x.id === "cad-ober")!;
    expect(ober.measure).toEqual({ label: "Aducción de cadera", unit: "°" });
    expect(ober.purpose).toMatch(/No mide la rigidez de la cintilla/);
    expect(reviewOf("cadera")!.items.find((i) => i.testId === "cad-ober")!.links.map((l) => l.role)).toEqual(["seguimiento"]);
  });

  it("Cook sale para descartar y para confirmar, cada uno con su corte y su intervalo", () => {
    const cook = cervical.items.find((i) => i.testId === "cer-cluster-cook")!;
    expect(rolesIn(cook, "cervical-mielopatia")).toEqual(["descartar", "confirmar"]);
    expect(keyFigure(cook, "descartar")).toBe("≤1/5 positivos: LR− 0,18 (IC 95 %: 0,12–0,42)");
    expect(keyFigure(cook, "confirmar")).toBe("≥3/5 positivos: LR+ 30,9 (IC 95 %: 5,5–181,8)");
  });

  it("Grondin y Wainner van en confirmar, y Grondin lleva su aviso", () => {
    const names = itemsFor(cervical, "cervical-radiculopatia", "confirmar").map((i) => i.id);
    expect(names.slice(0, 2).sort()).toEqual(["new_010", "orig_025"]);
    expect(cervical.items.find((i) => i.id === "new_010")!.warnings?.[0]).toMatch(/validación externa/);
  });

  it("si un test sirve para varias patologías, la lista no resume una cifra que puede ser de otra", () => {
    const obrien = reviewOf("hombro")!.items.find((i) => i.testId === "hom-obrien")!;
    expect(obrien.shared).toBe(true);
    expect(keyFigure(obrien, "confirmar")).toBeNull();
    const two: ReviewItem = { id: "x", name: "x", kind: "cluster", shared: true, links: [{ pathology: "a", role: "apoyo" }], cuts: [{ text: "≥2", role: "confirmar" }] };
    expect(rolesIn(two, "a")).toEqual(["apoyo"]);
  });

  it("la cifra de dos tests juntos no sale en la lista como si fuera de uno solo", () => {
    const codo = reviewOf("codo")!;
    const bci = codo.items.find((i) => i.id === "new_031")!;
    expect(bci.figures!.some((f) => f.spec === 100 && f.context?.startsWith("Combinación"))).toBe(true);
    expect(keyFigure(bci, "confirmar") ?? "").not.toMatch(/100/);
    expect(keyFigure(codo.items.find((i) => i.testId === "cod-hook")!, "confirmar") ?? "").not.toMatch(/Zwerus/);
  });

  it("la coma decimal no toca los miles", () => {
    expect(decimals("n=10.002; LR- 0.050; IC 5.5-181.8; 0.655-22; LR+ 1.146-1.949; 1.643 rodillas")).toBe(
      "n=10.002; LR- 0,050; IC 5,5-181,8; 0,655-22; LR+ 1,146-1,949; 1.643 rodillas",
    );
  });

  it("ningún texto manda hacer algo ni clasifica la urgencia", () => {
    for (const r of reviews)
      for (const i of r.items)
        for (const t of [...i.links.map((l) => l.note), ...(i.cuts ?? []).map((c) => c.text)]) expect(t ?? "", i.id).not.toMatch(/urgente|imagen si|derivar|remitir/i);
    for (const { id, technique: t } of reviews.flatMap((r) => r.items))
      for (const x of t ? [t.purpose, t.position, ...t.steps, t.positive, t.interpretation, t.cautions] : []) expect(x ?? "", id).not.toMatch(/urgente|imagen si|\bderivar|remitir/i);
  });

  it("los tests nuevos llevan su técnica con la fuente, y sin notas internas de la revisión", () => {
    const fresh = reviews.flatMap((r) => r.items.filter((i) => !i.testId));
    // new_059 clasifica la urgencia (la app no hace triaje): se queda sin técnica.
    expect([...new Set(fresh.filter((i) => !i.technique).map((i) => i.id))]).toEqual(["new_059"]);
    for (const i of fresh) if (i.technique) expect(i.technique.source, i.id).toMatch(/\S/);
    expect(JSON.stringify(reviews)).not.toMatch(/accuracy\[\]|item_id|guardado como null/);
  });

  it("los algoritmos están apagados y sus datos no van en la app", () => {
    expect(ALGORITHMS).toBe(false);
    expect(reviews.some((r) => r.algorithms)).toBe(false);
  });

  it("preparado: los pasos y la técnica se pintan con su fuente", () => {
    const steps = html(createElement(AlgorithmSteps, { r: cervical, a: { id: "a", pathology: "cervical-radiculopatia", steps: [{ type: "confirmar", text: "LR+ 30.3", items: ["orig_025"], pmids: ["12544957"] }] } }));
    expect(steps).toContain("LR+ 30,3");
    expect(steps).toContain("/biblioteca/cervical/cer-cluster-wainner?patologia=cervical-radiculopatia");
    expect(steps).toContain("pubmed.ncbi.nlm.nih.gov/12544957");
    const card = html(createElement(TechniqueCard, { t: { purpose: "Para qué", position: "Sentado", steps: ["Uno", "Dos"], positive: "Dolor", measure: { label: "Tiempo", unit: "s" }, source: "23604976" } }));
    for (const x of ["Para qué", "Sentado", "<li>Dos</li>", "Tiempo (s)", "PubMed 23604976"]) expect(card).toContain(x);
    expect(card).not.toContain("Precauciones");
  });
});
