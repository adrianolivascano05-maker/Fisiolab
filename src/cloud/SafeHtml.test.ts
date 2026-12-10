// SafeHtml.tsx: del contrato solo se dibuja lo permitido; lo demás se queda en texto o desaparece.
import { describe, expect, it } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { createElement } from "react";
import { toReact, type HtmlNode } from "./SafeHtml";

const el = (name: string, ...children: HtmlNode[]): HtmlNode => ({ nodeType: 1, nodeName: name.toUpperCase(), textContent: null, childNodes: children });
const text = (t: string): HtmlNode => ({ nodeType: 3, nodeName: "#text", textContent: t, childNodes: [] });
const html = (nodes: HtmlNode[]) => renderToStaticMarkup(createElement("div", null, ...toReact(nodes)));

describe("texto con formato del servidor", () => {
  it("párrafos, títulos, listas, negrita y cursiva, sin atributos", () => {
    expect(html([el("h2", text("Contrato")), el("p", el("strong", text("De una parte")), text(", la clínica")), el("ul", el("li", el("em", text("uno"))))])).toBe(
      "<div><h2>Contrato</h2><p><strong>De una parte</strong>, la clínica</p><ul><li><em>uno</em></li></ul></div>",
    );
  });
  it("un script, un estilo o un marco no se dibujan; un enlace o una imagen dejan solo su texto", () => {
    expect(html([el("script", text("alert(1)")), el("style", text("p{}")), el("iframe"), el("a", text("pulsa")), el("img"), el("p", text("<b>"))])).toBe(
      "<div>pulsa<p>&lt;b&gt;</p></div>",
    );
  });
});
