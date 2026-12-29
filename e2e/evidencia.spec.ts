// Biblioteca › «Por patología»: la evidencia revisada, aparte de las fichas (src/gallery/evidencia).
import type { Page } from "@playwright/test";
import { expect, expectAccessible, test } from "./fixtures";

/** Sin desplazamiento lateral y con todo lo que se toca de 44 px como mínimo. */
async function fitsPhone(page: Page) {
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(360);
  const small = await page.locator("main").locator("a, button, summary").evaluateAll((els) =>
    els
      .map((e) => ({ r: e.getBoundingClientRect(), n: e.textContent }))
      .filter(({ r }) => r.width > 0 && (r.height < 43.5 || r.width < 43.5))
      .map(({ r, n }) => `${n}: ${Math.round(r.width)}×${Math.round(r.height)}`),
  );
  expect(small).toEqual([]);
}

/** El vídeo o, si el Chromium de pruebas no trae H.264, su mensaje. */
const animation = (page: Page) => page.locator("video").or(page.getByRole("button", { name: "Volver a probar el vídeo" })).first();

test.describe("Biblioteca por patología", () => {
  test.use({ viewport: { width: 360, height: 780 } });

  test("P1 región → fase → patología → papel, y vuelta a la patología desde la ficha", async ({ page }) => {
    await page.goto("./biblioteca/cervical");
    await expect(page.getByRole("button", { name: "Por patología" })).toHaveAttribute("aria-pressed", "true");
    await expect(page.getByRole("region", { name: "Seguridad" }).getByRole("link")).toHaveCount(3);
    await expectAccessible(page);
    await fitsPhone(page);
    await page.getByRole("link", { name: /^Radiculopatía cervical/ }).click();
    await expect(page.getByRole("heading", { name: "Radiculopatía cervical", level: 1 })).toBeVisible();
    const confirm = page.getByRole("list", { name: "Para confirmar" });
    await expect(confirm.getByRole("link", { name: /Grondin/ })).toContainText("Con aviso");
    await expect(page.getByRole("list", { name: "Para descartar" }).getByRole("link", { name: /Grondin/ })).toHaveCount(0);
    await expectAccessible(page);
    await fitsPhone(page);
    await confirm.getByRole("link", { name: /^Cluster de Wainner/ }).click();
    await page.getByText("Evidencia revisada").click();
    await expect(page.getByRole("link", { name: "PubMed 12544957" })).toBeVisible();
    await page.getByRole("link", { name: "Volver" }).click();
    await expect(page.getByRole("heading", { name: "Radiculopatía cervical", level: 1 })).toBeVisible();
  });

  test("P2 test nuevo: ficha con su técnica y su fuente, sin registrar en un paciente", async ({ page }) => {
    await page.goto("./biblioteca/cervical/nuevo/new_010");
    await expect(page.getByText(/pendiente de que lo revise un fisioterapeuta/)).toBeVisible();
    await expect(page.getByRole("heading", { name: "Cómo se hace" })).toBeVisible();
    await expect(page.getByRole("heading", { name: "Fuente de la técnica" })).toBeVisible();
    await expect(page.getByText(/Falta validación externa/)).toBeVisible();
    await expect(page.getByRole("button", { name: /Registrar/ })).toHaveCount(0);
    await expectAccessible(page);
    await fitsPhone(page);
  });

  test("P2c una regla nueva enlaza los tests que usa", async ({ page }) => {
    await page.goto("./biblioteca/codo/nuevo/new_038");
    const uses = page.getByRole("link", { name: /Passive Forearm Pronation/ });
    await expect(page.getByRole("heading", { name: "Tests que usa" })).toBeVisible();
    await expect(uses).toBeVisible();
    await expectAccessible(page);
    await fitsPhone(page);
    await uses.click();
    await expect(animation(page)).toBeVisible();
  });

  test("P2b test nuevo con dibujo: la animación y sus supuestos, a la vista", async ({ page }) => {
    await page.goto("./biblioteca/hombro/nuevo/new_023");
    await expect(animation(page)).toBeVisible();
    await expect(page.getByRole("heading", { name: "Supuestos del dibujo" })).toBeVisible();
    await expect(page.getByText(/Los grados son un supuesto del dibujo/)).toBeVisible();
    await expect(page.getByRole("button", { name: /Registrar/ })).toHaveCount(0);
    await expectAccessible(page);
    await fitsPhone(page);
  });

  test("P3 un test retirado: no sale en su región, y su enlace antiguo lo explica", async ({ page }) => {
    await page.goto("./biblioteca/cervical");
    await expect(page.getByRole("link", { name: /^Radiculopatía cervical/ })).toBeVisible();
    await expect(page.getByText(/retirados/i)).toHaveCount(0);
    await expect(page.getByRole("link", { name: /Inestabilidad cervical superior/ })).toHaveCount(0);
    await page.goto("./biblioteca/cervical/cer-sharp-purser");
    await expect(page.getByText("Test de Sharp-Purser")).toBeVisible();
    await expect(page.getByText(/Los resultados que ya se guardaron con él siguen/)).toBeVisible();
    await expectAccessible(page);
    await fitsPhone(page);
  });

  test("P4 «Todos los tests» es la lista de siempre y se recuerda; también en las demás regiones", async ({ page }) => {
    await page.goto("./biblioteca/cervical");
    await page.getByRole("button", { name: "Todos los tests" }).click();
    await page.getByRole("button", { name: "Abrir todo" }).click();
    await expect(page.getByRole("main").getByRole("listitem")).toHaveCount(18);
    await fitsPhone(page);
    await page.reload();
    await expect(page.getByRole("button", { name: "Todos los tests" })).toHaveAttribute("aria-pressed", "true");
    await page.goto("./biblioteca/rodilla");
    await expect(page.getByRole("heading", { name: "Rodilla", level: 1 })).toBeVisible();
    await expect(page.getByRole("button", { name: "Todos los tests" })).toHaveAttribute("aria-pressed", "true");
  });

  for (const slug of ["atm", "hombro", "codo", "muneca-mano", "dorsal", "lumbar", "sacroiliaca", "cadera", "rodilla", "tobillo-pie", "generales"])
    test(`P5 ${slug}: la región y todas sus patologías caben en el móvil`, async ({ page }) => {
      await page.goto(`./biblioteca/${slug}`);
      const links = page.locator("a[href*='/patologia/']");
      await links.first().waitFor();
      await fitsPhone(page);
      const urls = await links.evaluateAll((els) => els.map((e) => (e as HTMLAnchorElement).href));
      expect(urls.length).toBeGreaterThan(2);
      for (const url of urls) {
        await page.goto(url);
        await expect(page.getByRole("main").getByRole("listitem").first()).toBeVisible();
        await fitsPhone(page);
      }
    });

  test("P6 tests generales: se llega desde la Biblioteca y se vuelve", async ({ page }) => {
    await page.goto("./biblioteca");
    await page.getByRole("link", { name: /^De ninguna zona en concreto/ }).click();
    await expect(page.getByRole("heading", { name: "Tests generales", level: 1 })).toBeVisible();
    await expectAccessible(page);
    await page.getByRole("link", { name: /^Trombosis venosa profunda/ }).click();
    await page.getByRole("link", { name: /Wells/ }).first().click();
    await expect(page.getByText(/pendiente de que lo revise un fisioterapeuta/)).toBeVisible();
    await expect(page.getByRole("heading", { name: "Cómo se hace" })).toBeVisible();
    await expectAccessible(page);
    await fitsPhone(page);
    await page.getByRole("link", { name: "Volver" }).click();
    await expect(page.getByRole("heading", { name: /^Trombosis venosa profunda/, level: 1 })).toBeVisible();
  });

  test("P7 el buscador de la Biblioteca encuentra los tests nuevos y abre su ficha, con el vídeo", async ({ page }) => {
    await page.goto("./biblioteca");
    const search = page.getByLabel("Buscar en la Biblioteca");
    await search.fill("beighton");
    const found = page.getByRole("list", { name: "Tests nuevos" });
    await expect(found.getByRole("link")).toHaveCount(1);
    await expect(found).toContainText("Tests generales");
    await expectAccessible(page);
    await fitsPhone(page);
    await found.getByRole("link", { name: /Beighton/ }).click();
    await expect(page.getByRole("heading", { name: /^Escala de Beighton/, level: 1 })).toBeVisible();
    await expect(animation(page)).toBeVisible();
    await page.goBack();
    // Con muchos, los diez primeros y un botón para el resto.
    await search.fill("cadera");
    await expect(found.getByRole("link")).toHaveCount(10);
    await page.getByRole("button", { name: /^Ver los \d+ tests nuevos$/ }).click();
    expect(await found.getByRole("link").count()).toBeGreaterThan(10);
    await fitsPhone(page);
  });
});
