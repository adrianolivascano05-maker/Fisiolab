// Un texto con formato que llega del servidor (el borrador del contrato, cloudflare/src/contract.js), dibujado por la
// propia app: solo párrafos, títulos, listas, negrita y cursiva, sin atributos. Cualquier otra cosa (un script, una
// imagen, un enlace, un estilo) no se dibuja: de lo que traiga dentro solo queda el texto. Así, aunque el servidor
// devolviera algo manipulado, no se ejecuta nada en la app.
import { createElement, Fragment, type ReactNode } from "react";

const ALLOWED = new Set(["p", "h2", "h3", "strong", "em", "ol", "ul", "li", "br"]);
/** Lo que no se dibuja ni se lee (ni su texto). */
const DROP = new Set(["script", "style", "template", "noscript", "iframe", "object", "svg", "math"]);

/** Un nodo del árbol (lo justo de un nodo del DOM, para poder probarlo sin navegador). */
export type HtmlNode = { nodeType: number; nodeName: string; textContent: string | null; childNodes: ArrayLike<HtmlNode> };

/** El árbol de nodos, en elementos de React con solo lo permitido. */
export function toReact(nodes: ArrayLike<HtmlNode>, key = "n"): ReactNode[] {
  const out: ReactNode[] = [];
  for (let i = 0; i < nodes.length; i++) {
    const n = nodes[i]!;
    const k = `${key}.${i}`;
    if (n.nodeType === 3) {
      out.push(n.textContent ?? "");
      continue;
    }
    if (n.nodeType !== 1) continue;
    const tag = n.nodeName.toLowerCase();
    if (DROP.has(tag)) continue;
    const children = toReact(n.childNodes, k);
    out.push(ALLOWED.has(tag) ? createElement(tag, { key: k }, ...(tag === "br" ? [] : children)) : createElement(Fragment, { key: k }, ...children));
  }
  return out;
}

export function SafeHtml({ html }: { html: string }) {
  const doc = new DOMParser().parseFromString(html, "text/html");
  return <>{toReact(doc.body.childNodes as unknown as ArrayLike<HtmlNode>)}</>;
}
