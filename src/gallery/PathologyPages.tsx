// Biblioteca › región › «Por patología»: los tests ordenados por fase, patología y papel, con la evidencia revisada.
// Los datos van aparte (./evidencia); las fichas de siempre (./data) no cambian: aquí solo se enlazan.
import { AlertTriangle, BookOpen, ChevronRight, ExternalLink } from "lucide-react";
import type { ReactNode } from "react";
import { Link, useParams, useSearchParams } from "react-router";
import { fmt } from "../app/format";
import { Page } from "../app/Page";
import { Alert } from "../ui/Alert";
import { cx } from "../ui/cx";
import { EmptyState } from "../ui/EmptyState";
import { Group } from "../ui/Grouped";
import { tests } from "./data";
import { Disclosure, useOpenState } from "./Disclosure";
import { ALGORITHMS, GENERAL, itemsFor, PHASES, placeOf, reviewBySlug, reviewOf, ROLES, rolesIn, type Algorithm, type Figure, type Phase, type RegionReview, type ReviewItem, type Role, type Technique } from "./evidencia";
import { regionOf } from "./regions";

const LIBRARY = "/biblioteca";
const kindLabels = { test: "", cluster: "Agrupación", rule: "Regla de decisión" } as const;
const slugOf = (r: RegionReview) => placeOf(r.region).slug;
const pathologyUrl = (r: RegionReview, id: string) => `${LIBRARY}/${slugOf(r)}/patologia/${id}`;
const cardOf = (i: ReviewItem) => (i.testId ? tests.find((t) => t.id === i.testId) : undefined);
const nameOf = (i: ReviewItem) => cardOf(i)?.name ?? i.name;

/** La ficha de siempre o, si es un test nuevo, la breve. Con la patología de la que se viene, para volver a ella. */
function itemUrl(r: RegionReview, i: ReviewItem, from?: string) {
  const card = cardOf(i);
  const url = card ? `${LIBRARY}/${regionOf(card.region).slug}/${card.id}` : `${LIBRARY}/${slugOf(r)}/nuevo/${i.id}`;
  return from ? `${url}?patologia=${from}` : url;
}

/** A dónde vuelve una ficha: a la patología desde la que se abrió (?patologia=) o a su región. */
export function backFrom(regionSlug: string, from: string | null) {
  const r = reviewBySlug(regionSlug);
  const p = from ? r?.pathologies.find((x) => x.id === from) : undefined;
  return p ? { to: `${LIBRARY}/${regionSlug}/patologia/${p.id}`, label: p.name } : { to: `${LIBRARY}/${regionSlug}`, label: r && placeOf(r.region).label };
}

/** Coma decimal en los textos de la revisión («30.9» → «30,9»), sin tocar los miles («n=10.002»). «LR+ 1.146-1.949» son decimales. */
export const decimals = (s: string) =>
  s.replace(/\d+(?:\.\d+)+/g, (n, at: number) => {
    const ratio = /LR\s*[+\-−]?\s*(?:de\s)?$|\d[-–]$/.test(s.slice(0, at)) || /^[-–]\d/.test(s.slice(at + n.length));
    return /^[1-9]\d{0,2}(\.\d{3})+$/.test(n) && !ratio ? n : n.replace(".", ",");
  });
/** «LR+ 5.5-181.8» → « (IC 95 %: 5,5–181,8)». Solo si el intervalo es el de esa cifra. */
function interval(ci?: string) {
  const own = ci?.match(/^LR[+-] ([\d.]+)-([\d.]+)$/);
  if (own) return ` (IC 95 %: ${decimals(own[1]!)}–${decimals(own[2]!)})`;
  return ci && /amplio/.test(ci) ? " (intervalo amplio)" : "";
}

/** La cifra que responde a ese papel (LR− o sensibilidad para descartar, LR+ o especificidad para confirmar), con su corte. */
export function keyFigure(i: ReviewItem, role: Role): string | null {
  if ((role !== "descartar" && role !== "confirmar") || i.shared) return null;
  const out = role === "descartar";
  const cut = i.cuts?.find((c) => c.role === role);
  const lr = out ? cut?.lrNeg : cut?.lrPos;
  if (cut && lr !== undefined) {
    const row = i.figures?.find((f) => (out ? f.lrNeg : f.lrPos) === lr);
    return `${cut.text}: ${out ? "LR−" : "LR+"} ${fmt(lr, out ? 2 : 1)}${interval(row?.ci)}`;
  }
  // Una cifra de dos tests juntos no es la de uno suelto: se ve en la ficha, con su contexto, pero no resume el test en la lista.
  const own = i.kind === "test" ? i.figures?.filter((f) => !/^combinación/i.test(f.context ?? "")) : i.figures;
  const rows: { sens?: number; spec?: number; source: string }[] = [...(own ?? []), ...(cardOf(i)?.accuracy ?? [])];
  const row = rows.find((f) => (out ? f.sens : f.spec) !== undefined);
  if (row) return `${out ? "Sens." : "Espec."} ${fmt(out ? row.sens : row.spec, 0)} % · ${row.source}`;
  return cut?.text ?? null;
}

/** La revisión ha contrastado alguna cifra de este test con su fuente. */
const checkedFigures = (i: ReviewItem) => !!i.figures?.some((a) => a.sens !== undefined || a.spec !== undefined || a.lrPos !== undefined || a.lrNeg !== undefined);

const Tag = ({ warn, children }: { warn?: boolean; children: ReactNode }) => (
  <span className={cx("rounded-pill px-2 py-0.5 text-xs", warn ? "bg-warning-soft font-semibold text-warning" : "bg-surface text-text-muted")}>{children}</span>
);

function ItemRow({ r, i, from, role }: { r: RegionReview; i: ReviewItem; from?: string; role?: Role }) {
  const figure = role && keyFigure(i, role);
  return (
    <li>
      <Link to={itemUrl(r, i, from)} className="flex min-h-14 items-center gap-3 px-4 py-2.5 hover:bg-surface">
        <span className="flex min-w-0 flex-1 flex-col gap-1">
          <span className="font-medium">{nameOf(i)}</span>
          {figure && <span className="nums text-sm text-text-muted">{figure}</span>}
          <span className="flex flex-wrap gap-1.5 empty:hidden">
            {i.kind !== "test" && <Tag>{kindLabels[i.kind]}</Tag>}
            {!i.testId && <Tag>{i.technique ? "Nuevo" : "Nuevo · técnica pendiente"}</Tag>}
            {!i.retired && <Tag>{checkedFigures(i) ? "Cifras contrastadas" : "Cifras por contrastar"}</Tag>}
            {!!i.warnings?.length && <Tag warn>Con aviso</Tag>}
          </span>
        </span>
        <ChevronRight aria-hidden="true" className="size-5 shrink-0 text-chevron" />
      </Link>
    </li>
  );
}

const listBox = "divide-y divide-border overflow-hidden card-edge rounded-lg border bg-bg shadow-card";
const title = "px-1 font-sans text-xs font-semibold tracking-wide text-text-muted uppercase";

function Retired({ r, items, from }: { r: RegionReview; items: ReviewItem[]; from?: string }) {
  return (
    <ul aria-label="Tests retirados" className="-mx-4 -mb-4 divide-y divide-border border-t border-border">
      {items.map((i) => (
        <li key={i.id}>
          <Link to={itemUrl(r, i, from)} className="flex min-h-14 items-center gap-3 px-4 py-2.5 hover:bg-surface">
            <span className="flex min-w-0 flex-1 flex-col gap-1">
              <span className="font-medium">{nameOf(i)}</span>
              <span className="text-sm text-text-muted">{decimals(i.retired!)}</span>
            </span>
            <ChevronRight aria-hidden="true" className="size-5 shrink-0 text-chevron" />
          </Link>
        </li>
      ))}
    </ul>
  );
}

const Note = ({ r }: { r: RegionReview }) => (
  <p className="text-xs text-text-muted">
    Información publicada, ordenada para consultarla. No se refiere a ningún paciente ni está validada clínicamente: la interpretación de cada caso
    es del profesional. Revisión bibliográfica {r.version}.
  </p>
);

/** La vista «Por patología» de una región. */
export function PathologyView({ review: r }: { review: RegionReview }) {
  const open = useOpenState(`impulso.exploracion.revision.${r.region}`, {});
  const phases = (Object.keys(PHASES) as Phase[]).filter((f) => r.pathologies.some((p) => p.phase === f));
  const retired = r.items.filter((i) => i.retired);
  const uses = (
    [
      { id: "ruleOut", role: "descartar", label: "Para descartar" },
      { id: "ruleIn", role: "confirmar", label: "Para confirmar" },
    ] as const
  ).filter((u) => r.items.some((i) => i[u.id] && !i.retired));
  return (
    <>
      {phases.map((f) => (
        <Group key={f} title={PHASES[f]}>
          {r.pathologies
            .filter((p) => p.phase === f)
            .map((p) => {
              const n = r.items.filter((i) => !i.retired && rolesIn(i, p.id).length).length;
              return (
                <li key={p.id}>
                  <Link to={pathologyUrl(r, p.id)} className="flex min-h-14 items-center gap-3 px-4 py-2.5 hover:bg-surface">
                    <span className="min-w-0 flex-1 font-semibold">{p.name}</span>
                    <span className="nums shrink-0 text-sm text-text-muted">
                      {n ? `${n} ${n === 1 ? "test" : "tests"}` : "Solo retirados"}
                    </span>
                    <ChevronRight aria-hidden="true" className="size-5 shrink-0 text-chevron" />
                  </Link>
                </li>
              );
            })}
        </Group>
      ))}
      {uses.length > 0 && <section aria-labelledby="h-clusters" className="flex flex-col gap-1.5">
        <h2 id="h-clusters" className={title}>
          Agrupaciones y reglas
        </h2>
        <div className={listBox}>
          {uses.map((u) => {
            const items = r.items.filter((i) => i[u.id] && !i.retired);
            return (
              <Disclosure key={u.id} title={u.label} meta={items.length} open={open.isOpen(u.id)} onToggle={(o) => open.set(u.id, o)}>
                <ul aria-label={u.label} className="-mx-4 -mb-4 divide-y divide-border border-t border-border">
                  {items.map((i) => (
                    <ItemRow key={i.id} r={r} i={i} role={u.role} />
                  ))}
                </ul>
              </Disclosure>
            );
          })}
        </div>
      </section>}
      {retired.length > 0 && (
        <div className={listBox}>
          <Disclosure title="Tests retirados" meta={retired.length} open={open.isOpen("retirados")} onToggle={(o) => open.set("retirados", o)}>
            <Retired r={r} items={retired} />
          </Disclosure>
        </div>
      )}
      <Note r={r} />
    </>
  );
}

const STEP: Record<string, string> = { descartar: "Descartar", confirmar: "Confirmar", diferencial: "Diferencial", imagen: "Imagen", derivacion: "Derivación" };

/** Los pasos publicados de una patología. Es bibliografía: no pide datos de nadie ni da un resultado. */
export function AlgorithmSteps({ r, a }: { r: RegionReview; a: Algorithm }) {
  return (
    <section aria-labelledby="h-pasos" className="flex flex-col gap-1.5">
      <h2 id="h-pasos" className="px-1 font-semibold">
        Pasos que describe la bibliografía
      </h2>
      <ol className={listBox}>
        {a.steps.map((st, n) => (
          <li key={n} className="flex flex-col gap-1 px-4 py-3">
            <p className="text-sm font-semibold text-text-muted">
              {n + 1}. {STEP[st.type] ?? st.type}
            </p>
            <p>{decimals(st.text)}</p>
            <div className="flex flex-wrap gap-x-4 empty:hidden">
              {st.items?.map((id) => {
                const i = r.items.find((x) => x.id === id);
                return (
                  i && (
                    <Link key={id} to={itemUrl(r, i, a.pathology)} className="tap inline-flex min-h-11 items-center text-sm font-semibold text-accent underline">
                      {nameOf(i)}
                    </Link>
                  )
                );
              })}
              {st.pmids?.map((x) => (
                <PubMed key={x} pmid={x} />
              ))}
            </div>
          </li>
        ))}
      </ol>
    </section>
  );
}

/** Lo que no es de ninguna zona (TVP, neuropatía periférica…). */
export function GeneralReview() {
  return (
    <Page title={GENERAL.label} backTo={LIBRARY}>
      <PathologyView review={reviewOf("transversal")!} />
    </Page>
  );
}

/** Una patología: sus tests por papel. */
export function PathologyPage() {
  const { region = "", patologia = "" } = useParams();
  const r = reviewBySlug(region);
  const p = r?.pathologies.find((x) => x.id === patologia);
  if (!r || !p) return <Missing region={region} title="Esta patología no existe" />;
  const retired = r.items.filter((i) => i.retired && rolesIn(i, p.id).length);
  const algorithm = ALGORITHMS ? r.algorithms?.find((a) => a.pathology === p.id) : undefined;
  return (
    <Page title={p.name} backTo={`${LIBRARY}/${region}`} backLabel={placeOf(r.region).label}>
      <p className="text-xs font-semibold uppercase tracking-wide text-text-muted">
        {placeOf(r.region).label} · {PHASES[p.phase]}
      </p>
      {ROLES.map((role) => {
        const items = itemsFor(r, p.id, role.id);
        if (!items.length) return null;
        return (
          <section key={role.id} aria-labelledby={`h-${role.id}`} className="flex flex-col gap-1.5">
            <h2 id={`h-${role.id}`} className="px-1 font-semibold">
              {role.title}
            </h2>
            <p className="px-1 text-sm text-text-muted">{role.hint}</p>
            <ul aria-label={role.title} className={listBox}>
              {items.map((i) => (
                <ItemRow key={i.id} r={r} i={i} from={p.id} role={role.id} />
              ))}
            </ul>
          </section>
        );
      })}
      {algorithm && <AlgorithmSteps r={r} a={algorithm} />}
      {retired.length > 0 && (
        <section aria-labelledby="h-retirados" className="flex flex-col gap-1.5">
          <h2 id="h-retirados" className="px-1 font-semibold">
            Retirados
          </h2>
          <div className={cx(listBox, "px-4 pb-4")}>
            <Retired r={r} items={retired} from={p.id} />
          </div>
        </section>
      )}
      <Note r={r} />
    </Page>
  );
}

const Missing = ({ region, title: text }: { region: string; title: string }) => (
  <Page title="Biblioteca" backTo={`${LIBRARY}/${region}`}>
    <EmptyState icon={BookOpen} title={text} />
  </Page>
);

const PubMed = ({ pmid }: { pmid: string }) => (
  <a href={`https://pubmed.ncbi.nlm.nih.gov/${pmid}/`} target="_blank" rel="noopener noreferrer" className="tap inline-flex min-h-11 items-center gap-1 text-sm text-accent underline">
    PubMed {pmid}
    <ExternalLink aria-hidden="true" className="size-3.5" />
  </a>
);

function FigureCard({ f }: { f: Figure }) {
  const cells = [
    ["Sens.", f.sens === undefined ? null : `${fmt(f.sens, 1)} %`],
    ["Espec.", f.spec === undefined ? null : `${fmt(f.spec, 1)} %`],
    ["LR+", f.lrPos === undefined ? null : fmt(f.lrPos, 1)],
    ["LR−", f.lrNeg === undefined ? null : fmt(f.lrNeg, 2)],
  ].filter((c): c is [string, string] => c[1] !== null);
  return (
    <li className="flex flex-col gap-1.5 py-3 first:pt-0">
      <p className="font-medium">
        {f.source}
        {f.n !== undefined && <span className="nums font-normal text-text-muted"> · {f.n.toLocaleString("es-ES")} participantes</span>}
      </p>
      {cells.length > 0 && (
        <dl className="nums flex flex-wrap gap-x-5 gap-y-1">
          {cells.map(([k, v]) => (
            <div key={k} className="flex items-baseline gap-1.5">
              <dt className="text-xs text-text-muted">{k}</dt>
              <dd className="font-semibold">{v}</dd>
            </div>
          ))}
        </dl>
      )}
      {f.ci && <p className="nums text-sm text-text-muted">Intervalos: {decimals(f.ci)}</p>}
      {f.context && <p className="text-sm">{decimals(f.context)}</p>}
      {f.citation && <p className="text-xs text-text-muted">{f.citation}</p>}
      {f.pmid && <PubMed pmid={f.pmid} />}
    </li>
  );
}

/** Lo que dice la revisión de un test: para qué sirve en cada patología, puntos de corte, avisos y cifras con su fuente. */
export function ReviewContent({ r, i }: { r: RegionReview; i: ReviewItem }) {
  const cited = new Set(i.figures?.map((f) => f.pmid));
  const others = (i.pmids ?? []).filter((p) => !cited.has(p));
  return (
    <div className="flex flex-col gap-4">
      {i.warnings?.map((w) => (
        <Alert key={w} tone="warning" title="Aviso">
          {decimals(w)}
        </Alert>
      ))}
      <ul className="flex flex-col gap-2">
        {[...new Set(i.links.map((l) => l.pathology))].map((id) => (
          <li key={id}>
            <Link to={pathologyUrl(r, id)} className="tap inline-flex min-h-11 items-center font-semibold text-accent underline">
              {r.pathologies.find((p) => p.id === id)?.name}
            </Link>
            {i.links
              .filter((l) => l.pathology === id)
              .map((l) => (
                <div key={l.role} className="pb-1">
                  <p className="text-sm text-text-muted">{i.retired ? "Retirado" : ROLES.find((x) => x.id === l.role)?.title}</p>
                  {l.note && !i.retired && <p className="text-sm">{decimals(l.note)}</p>}
                </div>
              ))}
          </li>
        ))}
      </ul>
      {i.cuts && (
        <div>
          <h3 className="text-sm font-semibold">Puntos de corte publicados</h3>
          <ul className="nums list-disc pl-5 text-sm">
            {i.cuts.map((c) => (
              <li key={c.text}>
                {c.text}
                {c.lrPos !== undefined && ` · LR+ ${fmt(c.lrPos, 1)}`}
                {c.lrNeg !== undefined && ` · LR− ${fmt(c.lrNeg, 2)}`}
              </li>
            ))}
          </ul>
        </div>
      )}
      <div>
        <h3 className="text-sm font-semibold">Cifras publicadas</h3>
        {i.figures?.length ? (
          <ul className="divide-y divide-border pt-2">
            {i.figures.map((f, n) => (
              <FigureCard key={n} f={f} />
            ))}
          </ul>
        ) : (
          <p className="text-sm text-text-muted">{i.testId ? "La revisión todavía no ha contrastado cifras de este test. Las de la ficha siguen ahí, en su apartado." : "Todavía sin contrastar."}</p>
        )}
      </div>
      {others.length > 0 && (
        <div>
          <h3 className="text-sm font-semibold">{i.figures?.length ? "Otras fuentes citadas" : "Fuentes citadas"}</h3>
          <div className="flex flex-wrap gap-x-4">
            {others.map((p) => (
              <PubMed key={p} pmid={p} />
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

/** La revisión de una ficha de la app, si su región ya la tiene. */
export function reviewForTest(region: RegionReview["region"], testId: string) {
  const r = reviewOf(region);
  const i = r?.items.find((x) => x.testId === testId);
  return r && i ? { r, i } : null;
}

/** Aviso arriba de la ficha de un test retirado: el motivo y lo que propone la revisión en su lugar, si es para la misma patología. */
export function RetiredNotice({ r, i }: { r: RegionReview; i: ReviewItem }) {
  if (!i.retired) return null;
  const instead = (i.replacedBy ?? []).map((id) => r.items.find((x) => x.id === id || x.testId === id)).filter((x): x is ReviewItem => !!x && x.links.some((l) => rolesIn(i, l.pathology).length > 0));
  return (
    <Alert tone="warning" title="Retirado en la revisión bibliográfica">
      <p>{decimals(i.retired)}</p>
      {instead.map((x) => (
        <p key={x.id}>
          En su lugar, la revisión propone:{" "}
          <Link to={itemUrl(r, x)} className="tap inline-flex min-h-11 items-center font-semibold text-accent underline">
            {nameOf(x)}
          </Link>
        </p>
      ))}
    </Alert>
  );
}

const LICENCES: Record<string, string> = {
  libre: "Uso libre, según su fuente.",
  permiso_necesario: "Hace falta permiso de sus autores para usarlo.",
  desconocida: "No se ha encontrado bajo qué condiciones se puede usar.",
};

/** Cómo se hace un test nuevo, en el mismo orden que las fichas de siempre. */
export function TechniqueCard({ t }: { t: Technique }) {
  const part = (label: string, text?: string) =>
    text && (
      <div>
        <h3 className="text-sm font-semibold">{label}</h3>
        <p>{text}</p>
      </div>
    );
  return (
    <section aria-labelledby="h-tecnica" className="flex flex-col gap-1.5">
      <h2 id="h-tecnica" className={title}>
        Cómo se hace
      </h2>
      <div className="card-edge flex flex-col gap-3 rounded-lg border bg-bg p-4 shadow-card">
        <p>{t.purpose}</p>
        {part("Posición", t.position)}
        <div>
          <h3 className="text-sm font-semibold">Pasos</h3>
          <ol className="list-decimal pl-5">
            {t.steps.map((x) => (
              <li key={x}>{x}</li>
            ))}
          </ol>
        </div>
        {part("Positivo", t.positive)}
        {part("Interpretación publicada", t.interpretation)}
        {part("Precauciones", t.cautions)}
        {t.measure && part("Qué se apunta", `${t.measure.label} (${t.measure.unit})`)}
        <div>
          <h3 className="text-sm font-semibold">Fuente de la técnica</h3>
          {/^\d+$/.test(t.source) ? <PubMed pmid={t.source} /> : <p className="break-words text-sm">{t.source}</p>}
        </div>
      </div>
    </section>
  );
}

/** Ficha breve de un test nuevo: qué es y su evidencia. Sin técnica escrita no se puede registrar en un paciente. */
export function NewTestPage() {
  const { region = "", item = "" } = useParams();
  const [params] = useSearchParams();
  const r = reviewBySlug(region);
  const i = r?.items.find((x) => x.id === item && !x.testId);
  if (!r || !i) return <Missing region={region} title="Este test no existe" />;
  const back = backFrom(region, params.get("patologia"));
  return (
    <Page title={i.name} backTo={back.to} backLabel={back.label}>
      <p className="text-xs font-semibold uppercase tracking-wide text-text-muted">
        {placeOf(r.region).label}
        {i.kind !== "test" && ` · ${kindLabels[i.kind]}`}
      </p>
      {i.technique ? (
        <Alert title="Test nuevo">Texto propio a partir de la fuente citada, pendiente de que lo revise un fisioterapeuta. Todavía no se puede registrar en un paciente.</Alert>
      ) : (
        <Alert title="Técnica pendiente de completar">Falta escribir cómo se hace y revisarlo. Hasta entonces no se puede registrar en un paciente.</Alert>
      )}
      {i.technique && <TechniqueCard t={i.technique} />}
      {(i.licence || i.officialUrl) && (
        <Group title="Permisos">
          <li className="px-4 py-3">{LICENCES[i.licence ?? ""] ?? LICENCES.desconocida} Aquí no se copian sus preguntas.</li>
          {i.officialUrl && (
            <li>
              <a href={i.officialUrl} target="_blank" rel="noopener noreferrer" className="flex min-h-14 items-center gap-3 px-4 py-2.5 hover:bg-surface">
                <span className="min-w-0 flex-1">Ver el original</span>
                <ExternalLink aria-hidden="true" className="size-4 shrink-0" />
              </a>
            </li>
          )}
        </Group>
      )}
      {i.parts && (
        <Group title="Qué incluye">
          {i.parts.map((p) => {
            const card = p.testId ? tests.find((t) => t.id === p.testId) : undefined;
            return card ? (
              <li key={p.text}>
                <Link to={`${LIBRARY}/${regionOf(card.region).slug}/${card.id}`} className="flex min-h-14 items-center gap-3 px-4 py-2.5 hover:bg-surface">
                  <span className="min-w-0 flex-1">{p.text}</span>
                  <ChevronRight aria-hidden="true" className="size-5 shrink-0 text-chevron" />
                </Link>
              </li>
            ) : (
              <li key={p.text} className="px-4 py-3">
                {p.text}
              </li>
            );
          })}
        </Group>
      )}
      <section aria-labelledby="h-evidencia" className="flex flex-col gap-1.5">
        <h2 id="h-evidencia" className={title}>
          Evidencia revisada
        </h2>
        <div className="card-edge rounded-lg border bg-bg p-4 shadow-card">
          <ReviewContent r={r} i={i} />
        </div>
      </section>
      <p className="flex gap-2 text-xs text-text-muted">
        <AlertTriangle aria-hidden="true" className="size-4 shrink-0" />
        <span>Información publicada sobre la prueba. No se refiere a ningún paciente ni está validada clínicamente: la interpretación de cada caso es del profesional.</span>
      </p>
    </Page>
  );
}
