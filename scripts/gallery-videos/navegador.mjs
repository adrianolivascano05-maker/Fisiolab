// Navegador sin ventana con las figuras de la galería cargadas (servidor de desarrollo: npx vite --port 5199).
// Playwright: el del proyecto; CHROMIUM=ruta si su navegador no está descargado.
import { readFileSync } from "node:fs";
import { chromium } from "@playwright/test";

export const PORT = process.env.PUERTO ?? 5199;
/** Página de medidas y de dibujo. `draw`: carga también el aspecto de dibujo animado (dibujo.js). */
export async function open({ dpr = 1.5, draw = true, skin = false } = {}) {
  const browser = await chromium.launch({
    ...(process.env.CHROMIUM ? { executablePath: process.env.CHROMIUM } : {}),
    args: ["--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"],
  });
  const page = await browser.newPage({ viewport: { width: 480, height: 580 }, deviceScaleFactor: dpr });
  // Sin recarga en caliente: un archivo guardado a mitad dejaría el vídeo a medias.
  await page.addInitScript(() => {
    window.WebSocket = class {
      addEventListener() {}
      removeEventListener() {}
      send() {}
      close() {}
    };
  });
  page.on("pageerror", (e) => console.log("ERROR de la página:", e.message.slice(0, 400)));
  await page.goto(`http://localhost:${PORT}/scripts/gallery3d-touch.html${skin ? "?piel" : ""}`);
  await page.waitForFunction(() => window.done, null, { timeout: 60_000 });
  if (draw) {
    await page.addScriptTag({ type: "module", content: readFileSync(new URL("./dibujo.js", import.meta.url), "utf8") });
    await page.waitForFunction(() => window.okk, null, { timeout: 60_000 });
  }
  return [browser, page];
}
