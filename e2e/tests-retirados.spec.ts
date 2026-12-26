// Resultados guardados con tests que ya no están en la Biblioteca, o que han cambiado de forma de apuntarse.
import { copyFileSync } from "node:fs";
import { DatabaseSync } from "node:sqlite";
import { add, createPatient, downloadFrom, expect, expectAccessible, smallTargets, test } from "./fixtures";

test.use({ viewport: { width: 360, height: 780 } });

test("TR1 los resultados antiguos se siguen viendo y editando igual que se guardaron", async ({ page }, info) => {
  test.slow();
  await createPatient(page, { name: "Historial Antiguo" });
  const patient = page.url();
  for (const result of ["Positivo", "Negativo"]) {
    await page.goto(patient);
    await add(page, "Exploración").click();
    await page.getByRole("searchbox", { name: "Buscar test" }).fill("lachman");
    await page.getByRole("button", { name: /Test de Lachman/ }).first().click();
    await page.getByText(result, { exact: true }).click();
    await page.getByRole("button", { name: "Guardar resultado" }).click();
    await expect(page.getByRole("link", { name: new RegExp(`Test de Lachman.*${result}`) })).toBeVisible();
  }
  const assessment = page.url();

  // Los convierte, en la copia, en uno de Roos (retirado) y uno de Ober de cuando se apuntaba positivo o negativo.
  await page.goto("./ajustes/datos");
  const dl = await downloadFrom(page, page.getByRole("button", { name: "Descargar copia de seguridad" }));
  const file = info.outputPath("antigua.sqlite3");
  copyFileSync((await dl.path())!, file);
  const db = new DatabaseSync(file);
  db.exec("update findings set gallery_test = 'hom-roos', test_name = 'Test de Roos (EAST)', region = 'hombro' where result = 'positive'");
  db.exec("update findings set gallery_test = 'cad-ober', test_name = 'Test de Ober (y Ober modificado)', region = 'cadera' where result = 'negative'");
  db.close();
  await page.getByLabel("Elegir copia de seguridad").setInputFiles(file);
  await page.getByRole("dialog").getByRole("button", { name: "Sustituir mis datos" }).click();
  await expect(page.getByText("Copia restaurada")).toBeVisible();

  await page.goto(assessment);
  await page.getByRole("link", { name: /Test de Roos \(EAST\).*Positivo/ }).click();
  await expect(page.getByText("Test retirado de la Biblioteca. Su resultado se conserva y se puede editar.")).toBeVisible();
  await expect(page.getByRole("link", { name: /Ver cómo se hace/ })).toHaveCount(0);
  await expectAccessible(page);
  expect(await smallTargets(page)).toEqual([]);
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(360);
  await page.getByText("Dudoso", { exact: true }).click();
  await page.getByRole("button", { name: "Guardar cambios" }).click();
  await expect(page.getByRole("link", { name: /Test de Roos \(EAST\).*Dudoso/ })).toBeVisible();

  // El Ober antiguo sigue siendo positivo o negativo: no pide una cifra que no se midió.
  await page.getByRole("link", { name: /Ober.*Negativo/ }).click();
  await expect(page.getByRole("textbox", { name: /Aducción/ })).toHaveCount(0);
  await page.getByText("Positivo", { exact: true }).click();
  await page.getByRole("button", { name: "Guardar cambios" }).click();
  await expect(page.getByRole("link", { name: /Ober.*Positivo/ })).toBeVisible();
});

test("TR2 el Ober se apunta en grados, también negativos; un test retirado no se puede registrar de nuevo", async ({ page }) => {
  await createPatient(page, { name: "Aducción Cadera" });
  await add(page, "Exploración").click();
  const form = page.url();
  await page.getByRole("searchbox", { name: "Buscar test" }).fill("ober");
  await page.getByRole("button", { name: /Aducción de cadera/ }).click();
  await page.getByRole("textbox", { name: "Aducción de cadera (°)" }).fill("-3");
  await expectAccessible(page);
  await page.getByRole("button", { name: "Guardar resultado" }).click();
  await expect(page.getByRole("link", { name: /Aducción de cadera.*-3 °/ })).toBeVisible();
  await page.goto(`${form.split("?")[0]}?test=hom-roos`);
  await expect(page.getByRole("searchbox", { name: "Buscar test" })).toBeVisible();
  await page.getByRole("searchbox", { name: "Buscar test" }).fill("roos");
  await expect(page.getByText("Ningún test se llama así.")).toBeVisible();
});
