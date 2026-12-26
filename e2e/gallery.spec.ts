// Biblioteca: tests de exploración, cuestionarios y mediciones (módulo src/gallery).
import { readdirSync } from "node:fs";
import { tests } from "../src/gallery/data";
import { expect, expectAccessible, test } from "./fixtures";

/** Un test que aún no tiene ningún vídeo (sale en 3D): se busca, porque cada vez quedan menos. */
const videos = readdirSync(new URL("../src/gallery/videos", import.meta.url));
const without = tests.find((t) => t.region === "rodilla" && !videos.some((f) => f.startsWith(`${t.id}-`)));

// La escena 3D se dibuja por software en el navegador de las pruebas: en una máquina cargada tarda en salir
// y frena la página; estas esperas tienen más margen que las demás.
const SCENE = { timeout: 20_000 };

test.describe("Galería de tests", () => {
  test("G1 articulación → patología → test, con animación, desplegables y favoritos", async ({ page }) => {
    test.slow(); // dibuja la escena 3D dos veces
    await page.goto("./");
    await page.getByRole("navigation", { name: "Principal" }).getByRole("link", { name: "Biblioteca" }).click();
    await expect(page.getByRole("heading", { name: "Biblioteca", level: 1 })).toBeVisible();
    await expectAccessible(page);
    await page.getByRole("link", { name: /^Rodilla/ }).click();
    await expect(page.getByRole("heading", { name: "Rodilla", level: 1 })).toBeVisible();
    await expectAccessible(page);
    await page.getByRole("button", { name: "Todos los tests" }).click();
    // La primera patología está abierta; las demás se despliegan.
    await page.getByText("Menisco", { exact: true }).click();
    await expect(page.getByRole("link", { name: /McMurray/ })).toBeVisible();
    await page.getByRole("link", { name: /Lachman/ }).first().click();
    await expect(page.getByRole("img", { name: /Lachman/ }).first()).toBeVisible(SCENE);
    // Animación: fases con su texto, pausa y avance manual.
    await page.getByRole("button", { name: "3. Qué buscar" }).first().click();
    await expect(page.getByRole("button", { name: "Reproducir la animación" }).first()).toBeVisible();
    await expect(page.locator("figcaption").first()).toContainText("Positivo si");
    await page.getByRole("button", { name: "1. Colocación" }).first().click();
    await expect(page.locator("figcaption").first()).toContainText(/supino/i);
    // Desplegables: «Cómo se hace» abierto; la evidencia se abre y se recuerda.
    await expect(page.getByText("Estabiliza el fémur", { exact: false })).toBeVisible();
    await page.getByText("Evidencia y fuentes").click();
    await expect(page.getByRole("columnheader", { name: "LR+" })).toBeVisible();
    await expectAccessible(page);
    await page.getByRole("button", { name: "Añadir a favoritos" }).click();
    await page.reload();
    await expect(page.getByRole("columnheader", { name: "LR+" })).toBeVisible(SCENE);
    // Al recargar vuelve a sonar la animación; en pausa la página responde al momento.
    await page.getByRole("button", { name: "Pausar la animación" }).first().click(SCENE);
    await page.getByRole("button", { name: "Abrir todo" }).click();
    await expect(page.getByText("Precauciones")).toBeVisible();
    await page.getByRole("button", { name: "Cerrar todo" }).click();
    await expect(page.getByRole("columnheader", { name: "LR+" })).toBeHidden();
    await page.getByRole("link", { name: "Volver" }).click();
    await expect(page.getByRole("heading", { name: "Rodilla", level: 1 })).toBeVisible(SCENE);
    await page.getByRole("link", { name: "Volver" }).click();
    await expect(page.getByRole("heading", { name: "Favoritos" })).toBeVisible(SCENE);
  });

  test("G2 buscador sin tildes ni mayúsculas", async ({ page }) => {
    await page.goto("./biblioteca");
    await page.getByLabel("Buscar en la Biblioteca").fill("TUNEL carpiano");
    await expect(page.getByRole("list", { name: "Resultados" }).getByRole("link").first()).toBeVisible();
    await page.getByLabel("Buscar en la Biblioteca").fill("zzzz");
    await expect(page.getByText("Nada coincide con «zzzz».")).toBeVisible();
    // Un solo buscador: también cuestionarios y mediciones.
    await page.getByLabel("Buscar en la Biblioteca").fill("rodilla");
    await expect(page.getByRole("region", { name: /^Cuestionarios \(\d+\)/ }).getByRole("link", { name: /^Lysholm/ })).toBeVisible();
    await page.getByLabel("Buscar en la Biblioteca").fill("salto");
    await expect(page.getByRole("region", { name: "Mediciones (1)" }).getByRole("link", { name: /^Saltos/ })).toBeVisible();
    // La dirección antigua (/exploracion) lleva a la Biblioteca.
    await page.goto("./exploracion/rodilla");
    await expect(page).toHaveURL(/\/biblioteca\/rodilla$/);
    await expect(page.getByRole("heading", { name: "Rodilla", level: 1 })).toBeVisible();
  });

  test("G3 la evidencia es la tabla publicada con su fuente, sin calculadora ni lecturas del resultado", async ({ page }) => {
    await page.goto("./biblioteca");
    await page.getByLabel("Buscar en la Biblioteca").fill("Lachman");
    await page.getByRole("list", { name: "Resultados" }).getByRole("link").first().click();
    await page.getByText("Evidencia y fuentes").click();
    const table = page.getByRole("table").filter({ has: page.getByRole("columnheader", { name: "Fuente" }) });
    await expect(table.getByRole("columnheader", { name: "Sens." })).toBeVisible();
    await expect(table.getByRole("rowheader").first()).not.toBeEmpty();
    await expect(page.getByLabel("Probabilidad antes del test")).toHaveCount(0);
    await expect(page.getByText(/Tu sospecha|Si es positivo|casi confirma|casi descarta/)).toHaveCount(0);
  });

  test("G4 vídeo del test: se para, se va a un momento, sin 3D", async ({ page }) => {
    await page.goto("./biblioteca/rodilla/rod-cajon-anterior");
    // Algunos Chromium de pruebas no traen H.264 (los navegadores de verdad, sí): ahí sale el mensaje.
    test.skip(!(await page.evaluate(() => document.createElement("video").canPlayType('video/mp4; codecs="avc1.640028"'))), "este navegador no reproduce H.264");
    const video = page.locator("video");
    await expect(video).toBeVisible(SCENE);
    await expect(video).toHaveAccessibleName("Cajón anterior");
    await expect(page.locator("canvas")).toHaveCount(0);
    // Arranca solo y sin sonido.
    const time = () => video.evaluate((v: HTMLVideoElement) => v.currentTime);
    await expect.poll(() => video.evaluate((v: HTMLVideoElement) => v.muted && !v.paused && v.currentTime > 0), SCENE).toBe(true);
    await page.getByRole("button", { name: "Pausar la animación" }).click();
    await expect.poll(() => video.evaluate((v: HTMLVideoElement) => v.paused)).toBe(true);
    await page.getByRole("slider", { name: "Momento de la maniobra" }).fill("900");
    await expect.poll(async () => (await time()) / (await video.evaluate((v: HTMLVideoElement) => v.duration))).toBeCloseTo(0.9, 1);
    await page.getByRole("button", { name: "1. Colocación" }).click();
    await expect(page.locator("figcaption").first()).toContainText(/supino/i);
    await expectAccessible(page);
    // El 3D es solo para los que aún no tienen vídeo.
    await expect(page.getByRole("button", { name: /3D|Girar la vista/ })).toHaveCount(0);
  });

  test("G4 si el vídeo no se puede bajar, sale un mensaje con los textos y se puede volver a probar", async ({ page, consoleErrors }) => {
    let broken = true;
    await page.route("**/*.mp4", (r) => (broken ? r.abort() : r.continue()));
    await page.goto("./biblioteca/rodilla/rod-cajon-anterior");
    const retry = page.getByRole("button", { name: "Volver a probar el vídeo" });
    await expect(retry).toBeVisible(SCENE);
    await expect(page.getByText("No se ha podido cargar el vídeo.", { exact: false })).toBeVisible();
    await expect(page.locator("figure [class*='aspect-'], figure input")).toHaveCount(0);
    await expect(page.locator("canvas")).toHaveCount(0);
    const texts = page.locator("figure").getByRole("list", { name: "Fases" });
    await expect(texts).toContainText(/supino/i);
    await expect(texts).toContainText("Positivo si");
    expect((await retry.boundingBox())!.height).toBeGreaterThanOrEqual(44);
    await expectAccessible(page);
    // El fallo de red provocado sale en la consola: es el esperado (y en GitHub Pages, el 404 de abrir una dirección interna).
    const pageNav = (e: string) => (process.env.E2E_BASE ?? "/") !== "/" && e.includes("status of 404") && e.endsWith("/rod-cajon-anterior");
    expect(consoleErrors.filter((e) => !e.includes(".mp4") && !pageNav(e))).toEqual([]);
    consoleErrors.length = 0;
    broken = false;
    if (!(await page.evaluate(() => document.createElement("video").canPlayType('video/mp4; codecs="avc1.640028"')))) return;
    await retry.click();
    await expect(page.locator("video")).toBeVisible(SCENE);
  });

  test("G4 un test sin vídeo sale en 3D: se gira un poco y vuelve a la vista inicial", async ({ page }) => {
    test.slow();
    test.skip(!without, "todos los tests de rodilla tienen ya su vídeo");
    await page.goto(`./biblioteca/rodilla/${without!.id}`);
    await expect(page.locator("canvas").first()).toBeVisible(SCENE);
    await expect(page.locator("video")).toHaveCount(0);
    await page.getByRole("button", { name: "Pausar la animación" }).first().click(SCENE);
    await expect(page.getByRole("group", { name: "Lado del test" }).first()).toBeVisible();
    await page.getByRole("button", { name: "Girar la vista a la derecha" }).first().click();
    await page.getByRole("button", { name: "Girar la vista a la izquierda" }).first().click();
    await page.getByRole("button", { name: "Volver a la vista inicial" }).click();
    await expect(page.getByRole("button", { name: "Volver a la vista inicial" })).toBeHidden();
    await expectAccessible(page);
  });

  test("G4 sin WebGL, un test sin vídeo enseña el mensaje y los textos", async ({ page }) => {
    test.skip(!without, "todos los tests de rodilla tienen ya su vídeo");
    await page.addInitScript(() => {
      HTMLCanvasElement.prototype.getContext = () => null;
      if ("OffscreenCanvas" in window) OffscreenCanvas.prototype.getContext = () => null;
    });
    await page.goto(`./biblioteca/rodilla/${without!.id}`);
    await expect(page.getByText("Este navegador no ha podido mostrar la figura en 3D.").first()).toBeVisible(SCENE);
    await expect(page.locator("figure").first().getByRole("list", { name: "Fases" })).toContainText("1. ");
    await expect(page.locator("canvas")).toHaveCount(0);
  });

  test("G4 si el arranque del vídeo solo se interrumpe, no se queda en pausa", async ({ page }) => {
    // El navegador interrumpe el arranque al salir de la pantalla o al cambiar de test (AbortError): aquí, siempre.
    await page.addInitScript(() => {
      const play = HTMLMediaElement.prototype.play;
      HTMLMediaElement.prototype.play = function () {
        void play.call(this).catch(() => {});
        return new Promise((_, no) => setTimeout(() => no(new DOMException("interrumpido", "AbortError")), 300));
      };
    });
    await page.goto("./biblioteca/rodilla/rod-cajon-anterior");
    test.skip(!(await page.evaluate(() => document.createElement("video").canPlayType('video/mp4; codecs="avc1.640028"'))), "este navegador no reproduce H.264");
    await expect(page.locator("video")).toBeVisible(SCENE);
    await page.waitForTimeout(1500);
    await expect(page.getByRole("button", { name: "Pausar la animación" })).toBeVisible();
    expect(await page.locator("video").evaluate((v: HTMLVideoElement) => v.paused)).toBe(false);
  });

  test("G5 varios tests seguidos: cada uno en vídeo o, si aún no lo tiene, en 3D (nunca solo el mensaje)", async ({ page }) => {
    test.slow();
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.goto("./biblioteca/rodilla");
    const h264 = await page.evaluate(() => !!document.createElement("video").canPlayType('video/mp4; codecs="avc1.640028"'));
    await page.getByRole("button", { name: "Todos los tests" }).click();
    const links = page.getByRole("main").getByRole("link").filter({ hasText: /\S/ });
    await links.first().waitFor();
    const n = Math.min(5, await links.count());
    for (let i = 0; i < n; i++) {
      await links.nth(i).click();
      const id = await expect(page).toHaveURL(/\/rodilla\/rod-/).then(() => new URL(page.url()).pathname.split("/").pop()!);
      if (videos.includes(`${id}-0.mp4`)) await expect(h264 ? page.locator("figure video").first() : page.getByRole("button", { name: "Volver a probar el vídeo" }).first()).toBeVisible(SCENE);
      else await expect(page.getByRole("button", { name: "Girar la vista a la izquierda" }).first()).toBeVisible(SCENE);
      if (h264) await expect(page.getByText(/No se ha podido cargar el vídeo|no ha podido mostrar/)).toHaveCount(0);
      await page.goBack();
      await links.first().waitFor();
    }
  });

  test("G5 estantes de cuestionarios y mediciones", async ({ page }) => {
    await page.goto("./biblioteca");
    await page.getByRole("link", { name: /^Los \d+ cuestionarios/ }).click();
    await expect(page.getByRole("heading", { name: "Cuestionarios", level: 1 })).toBeVisible();
    await expectAccessible(page);
    await page.getByLabel("Buscar cuestionario").fill("lysholm");
    await page.getByRole("link", { name: /^Lysholm/ }).click();
    await expect(page.getByRole("heading", { name: /^Lysholm/, level: 1 })).toBeVisible();
    await expect(page.getByText("de 0 a 100, más es mejor")).toBeVisible();
    await expect(page.getByRole("button", { name: "Pasar a un paciente" })).toBeVisible();
    await expectAccessible(page);
    await page.getByRole("link", { name: "Cuestionarios", exact: false }).first().click();
    await expect(page.getByRole("heading", { name: "Cuestionarios", level: 1 })).toBeVisible();

    await page.goto("./biblioteca/mediciones");
    await expect(page.getByRole("heading", { name: "Nórdico" })).toBeVisible();
    await expectAccessible(page);
    // Sin ficha, directo al tipo elegido, en la ficha «Medición rápida».
    await page.getByRole("button", { name: "Medir ahora, sin ficha: Saltos" }).click();
    await expect(page.getByRole("heading", { name: "Saltos" })).toBeVisible();
    await expect(page).toHaveURL(/\/pacientes\/[^/]+\/test\/saltos$/);
  });
});
