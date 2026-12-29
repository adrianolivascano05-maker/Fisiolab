// Evidencia revisada de la Biblioteca (la revisión bibliográfica que ordena los tests por patología). Va aparte de las
// fichas: se enlaza por el `id` del test y, si se quita, la Biblioteca queda como estaba. Los datos los saca
// scripts/evidencia-biblioteca.mjs. Solo es información publicada: nada de esto se aplica a un paciente.
import type { RegionId } from "../types";
import { regions } from "../regions";
import atm from "./atm.json";
import cadera from "./cadera.json";
import cervical from "./cervical.json";
import codo from "./codo.json";
import dorsal from "./dorsal.json";
import hombro from "./hombro.json";
import lumbar from "./lumbar.json";
import muneca_mano from "./muneca_mano.json";
import rodilla from "./rodilla.json";
import sacroiliaca from "./sacroiliaca.json";
import tobillo_pie from "./tobillo_pie.json";
import transversal from "./transversal.json";

export type Phase = "P0" | "P1" | "P2" | "P3" | "P4";
export type Role = "cribado" | "descartar" | "confirmar" | "apoyo" | "clasificacion" | "seguimiento";
export type Figure = {
  sens?: number;
  spec?: number;
  lrPos?: number;
  lrNeg?: number;
  /** Intervalos de confianza, como los da la fuente. */
  ci?: string;
  n?: number;
  context?: string;
  source: string;
  citation?: string;
  pmid?: string;
  doi?: string;
};
/** Cómo se hace un test nuevo, con la fuente de la que sale (PMID o DOI). */
export type Technique = {
  purpose: string;
  position: string;
  steps: string[];
  positive: string;
  interpretation?: string;
  cautions?: string;
  measure?: { label: string; unit: string };
  source: string;
};
export type ReviewItem = {
  id: string;
  /** La ficha de la app. Sin ella es un test nuevo, todavía sin la técnica escrita. */
  testId?: string;
  name: string;
  kind: "test" | "cluster" | "rule";
  links: { pathology: string; role: Role; note?: string }[];
  /** Sirve para más de una patología: sus cifras y cortes no dicen de cuál son. */
  shared?: boolean;
  cuts?: { text: string; role: Role; lrPos?: number; lrNeg?: number }[];
  parts?: { text: string; testId?: string }[];
  /** Una regla sin dibujo propio: los ids de los tests con vídeo que usa y no están en `parts`. */
  reuses?: string[];
  figures?: Figure[];
  warnings?: string[];
  pmids?: string[];
  technique?: Technique;
  /** Cuestionarios y escalas: si se pueden usar libremente y dónde está el original (aquí no se copian sus preguntas). */
  licence?: string;
  officialUrl?: string;
  ruleOut?: boolean;
  ruleIn?: boolean;
};
export type AlgorithmStep = { type: string; text: string; items?: string[]; pmids?: string[] };
export type Algorithm = { id: string; pathology: string; steps: AlgorithmStep[] };
export type Pathology = { id: string; name: string; phase: Phase };
/** Las zonas de siempre y lo que no es de ninguna (TVP, neuropatía periférica…). */
export type ReviewRegion = RegionId | "transversal";
export type RegionReview = { region: ReviewRegion; version: string; date: string; pathologies: Pathology[]; items: ReviewItem[]; algorithms?: Algorithm[] };

/** Los pasos por patología. Apagados: los enciende el titular, con los datos comprobados (scripts/evidencia-biblioteca.mjs --algoritmos). */
export const ALGORITHMS: boolean = false;

const all = { atm, cervical, hombro, codo, muneca_mano, dorsal, lumbar, sacroiliaca, cadera, rodilla, tobillo_pie, transversal } as Record<ReviewRegion, unknown>;
const reviews = all as Record<ReviewRegion, RegionReview>;

export const reviewOf = (region: ReviewRegion | undefined) => (region ? reviews[region] : undefined);

export const GENERAL = { label: "Tests generales", slug: "generales" };
/** Nombre y dirección de la zona de una revisión. */
export const placeOf = (region: ReviewRegion) => (region === "transversal" ? GENERAL : regions.find((r) => r.id === region)!);
export const reviewBySlug = (slug: string) => reviewOf(slug === GENERAL.slug ? "transversal" : regions.find((r) => r.slug === slug)?.id);

/** Un test de la revisión por su id, esté en la zona que esté. */
export function findItem(id: string): { r: RegionReview; i: ReviewItem } | undefined {
  for (const r of Object.values(reviews)) {
    const i = r.items.find((x) => x.id === id);
    if (i) return { r, i };
  }
  return undefined;
}

/** Los tests nuevos de la revisión (sin ficha de las de siempre), cada uno una vez, para el buscador de la Biblioteca. */
export const newItems: { r: RegionReview; i: ReviewItem }[] = Object.values(reviews)
  .flatMap((r) => r.items.filter((i) => !i.testId).map((i) => ({ r, i })))
  .filter(({ i }, at, list) => list.findIndex((x) => x.i.id === i.id) === at);
/** Lo que se busca de un test nuevo: su nombre, para qué es, su zona y sus patologías. */
export const newItemText = ({ r, i }: { r: RegionReview; i: ReviewItem }) =>
  [i.name, i.technique?.purpose, placeOf(r.region).label, ...i.links.map((l) => r.pathologies.find((p) => p.id === l.pathology)?.name)].filter(Boolean).join(" ");

export const PHASES: Record<Phase, string> = {
  P0: "Seguridad",
  P1: "Diagnóstico diferencial",
  P2: "Patología local",
  P3: "Función",
  P4: "Clasificación",
};

/** En el orden en que se enseñan. */
export const ROLES: { id: Role; title: string; hint: string }[] = [
  { id: "cribado", title: "Cribado", hint: "Ayudan a decidir si hace falta estudiar más. No confirman ni descartan." },
  { id: "descartar", title: "Para descartar", hint: "En lo publicado, si salen negativos baja la probabilidad." },
  { id: "confirmar", title: "Para confirmar", hint: "En lo publicado, si salen positivos sube la probabilidad." },
  { id: "apoyo", title: "De apoyo", hint: "Se usan junto con otros, no por sí solos." },
  { id: "clasificacion", title: "Clasificación", hint: "Sirven para agrupar o graduar." },
  { id: "seguimiento", title: "Función y seguimiento", hint: "Se miden y se repiten para comparar." },
];

/** Papeles de un test en una patología: el suyo y, si es la única, los de sus puntos de corte (Cook sirve para las dos cosas). */
export function rolesIn(item: ReviewItem, pathology: string): Role[] {
  const own = item.links.filter((l) => l.pathology === pathology).map((l) => l.role);
  return own.length ? [...new Set([...own, ...(item.shared ? [] : (item.cuts ?? []).map((c) => c.role))])] : [];
}

const kindOrder = { cluster: 0, rule: 0, test: 1 } as const;
/** Los tests de una patología con ese papel; las agrupaciones y reglas, primero. */
export const itemsFor = (r: RegionReview, pathology: string, role: Role) =>
  r.items.filter((i) => rolesIn(i, pathology).includes(role)).sort((a, b) => kindOrder[a.kind] - kindOrder[b.kind]);
