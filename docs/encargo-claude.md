# OmniClin — encargo para Claude (versión corregida)

Versión revisada el 23-12-2026 a partir del «encargo completo para Claude» del 14-12-2026. Cada cifra se ha
comprobado contra el repositorio en el commit `2be773a` (el mismo de la auditoría original). Lo que no se ha podido
comprobar desde aquí lo dice. Este archivo no lleva datos personales: el repositorio es público.

**Cómo usarlo:** es la guía fija para trabajar en OmniClin con Claude Code. Si Claude no tiene acceso al repositorio
ni a una terminal, tiene que decirlo en su primera respuesta y limitarse a revisar lo que se le pegue y a dar pasos
para que los ejecute el titular.

---

## 1. Qué es la app

OmniClin es una app de registro y organización de la actividad de fisioterapia y de medición del rendimiento físico.
El repositorio público es `adrianolivascano05-maker/Fisiolab`.

- **Pila:** PWA con React 19, TypeScript y Vite. SQLite en el navegador (OPFS). Sincronización cifrada de extremo a
  extremo con un Worker de Cloudflare (D1 y R2, en la UE) o con la carpeta oculta de Google Drive. Pruebas con Vitest
  y Playwright, lint con oxlint. CI en GitHub Actions: gitleaks, lint, tipos, pruebas unitarias, build y e2e en cada
  push; WebKit los lunes.
- **Finalidad prevista, innegociable:** OmniClin **no es un producto sanitario**. No diagnostica, no hace triaje, no
  predice, no vigila al paciente ni propone tratamientos. Cada valoración y cada decisión clínica es del
  profesional (`src/app/purpose.ts`). Ningún cambio puede empujar la app en dirección contraria.
- **Tamaño (comprobado):** 640 archivos TS/TSX en `src/` (484 sin contar pruebas), unas 108.000 líneas con el
  Worker, 158 archivos de pruebas unitarias, 60 specs e2e, 43 migraciones, 115 rutas (65 cargas diferidas en
  `App.tsx` más las de los módulos), cero TODO/FIXME, cero `console.log` en `src/` y un solo `any` (un comentario
  JSDoc en `cloudflare/src/provider.js`).
- **Galería de tests (comprobado; desde el 26-12-2026 son 223, tras retirar 16):** 239 tests ortopédicos animados en 3D (`src/gallery`), 218 `supuestos` sin
  revisar por un fisioterapeuta y 82 precisiones «sin contrastar» (`RESUMEN.md` §7). **Nada está validado
  clínicamente.**
- **Skills ya instaladas** en `.claude/skills`: las 11 `replica-*` y `grill-me`/`grilling` (con `skills-lock.json`).
- **Publicar:** un push solo pasa pruebas. Publicar la app es un paso manual del titular («Publicar» desde la rama
  `produccion`); el servidor se actualiza aparte (ver 4.1). **Claude nunca publica sin el OK expreso del titular.**

## 2. Reglas duras (sin excepciones)

1. **Nada de datos reales de pacientes** en el repo, en prompts, en capturas ni en pruebas. Solo pacientes
   inventados (`src/data/seed.ts`, `src/demo/`).
2. **Ninguna clave en el repo ni en el cliente.** Las claves van en los secrets de GitHub o del Worker; nunca en el
   bundle, en un commit ni en el chat.
3. **Cambios pequeños y con pruebas.** Un commit acotado por cambio, pruebas que lo cubran, Vitest y Playwright en los
   dos modos (raíz y `E2E_BASE=/Fisiolab/`), y un resumen de qué se tocó y por qué. Si un cambio crece, se para y se
   propone dividirlo.
4. **No publicar sin OK:** ni `produccion`, ni Worker, ni Pages. Claude prepara; el titular publica.
5. **No tocar lo que ya está bien** sin un motivo demostrado: cifrado en el dispositivo con clave no extraíble,
   formularios con la clave solo tras `#` y con caducidad, servidor que solo guarda bytes ilegibles, topes de
   peticiones, CORS por lista, CSP estricta, PIN, registro de accesos, copia antes de cada migración y la regla de no
   diagnosticar ni interpretar.
6. **Parar y preguntar** ante cualquier decisión clínica, legal o de producto, pruebas que ya fallaban antes del
   cambio, o cualquier cosa que no cuadre.
7. **Nada de terceros sin revisar.** Cualquier código o skill de fuera se lee entero antes de entrar en el repo.

## 3. Auditoría propia: qué decía el documento y qué hay de verdad

| Punto del documento | Comprobado el 23-12-2026 | Estado |
|---|---|---|
| 641 archivos TS/TSX, ~108.000 líneas | 640 archivos, 108.264 líneas | Correcto |
| 156 pruebas unitarias, 60 e2e, 43 migraciones | 158, 60, 43 | Correcto (dos pruebas más) |
| 103 rutas diferidas | 115 rutas en total (65 diferidas en `App.tsx`) | Cifra distinta, sin importancia |
| Cero TODO/FIXME, un `any` | Cero y uno (JSDoc del Worker) | Correcto |
| 6 `console.log` residuales | 0 en `src/`; los 24 que hay están en `scripts/` y `tools/`, donde son normales | **Ya resuelto** |
| 2 `innerHTML` (M3) | Queda `AnimatedFigure.tsx:58` (SVG propio) y `stage.ts:410` (vaciar). El contrato ya no usa HTML tal cual (S19) | **Mitad hecho** |
| C1: 239 tests, 218 supuestos, 82 sin contrastar | 239, 218 y 82 | Correcto, pendiente |
| C2: textos legales provisionales | `privacyText.ts:4` y `politica-de-privacidad.html:12` lo siguen diciendo | Correcto, pendiente |
| C3: servidor manual y por detrás | Dos actualizaciones sin pegar (3 quater y 3 quinquies, versión 2026-12-09). No se ha podido comprobar en vivo: esta sesión no llega al servidor | Correcto, **lo más urgente** |
| I4: límite de chunk 700 kB, MediaPipe 9 MB, 6 tipografías | 700 kB, 9,0 MB y 6 familias | Correcto |
| I5: sin Dependabot ni `npm audit` | **Dependabot ya está** (S20) y ha abierto 10 PR (#2–#11); falta `npm audit` en la CI | **Mitad hecho** |
| I6: `LICENSE` sin titular | Sigue con el hueco | Correcto, pendiente |
| I7: clínica en GitHub Pages, sin `frame-ancestors` | La CSP en `<meta>` no lleva `frame-ancestors`; en Cloudflare Pages sí, más HSTS (S11). La mudanza sigue pendiente | Correcto, pendiente |
| I3: WebKit solo informativo | **Falla 3 de los últimos 4 lunes** (30-11, 07-12 y 21-12): errores al cargar SQLite en Safari y OPFS sin memoria en el runner | **Nuevo y relevante** |
| M1: `ideas-pendientes.md` de 1.197 líneas, `RESUMEN.md` del 30-10 | Igual | Correcto |
| M2: archivos grandes | `hombro.ts` 2.076, `rodilla.ts` 1.856, `examiner.ts` 1.401, `person.ts` 1.288 | Correcto |
| M4: rama por defecto `claude/…` | Sigue siendo la rama por defecto | Correcto |
| Las 8 skills de ECC | El repositorio oficial existe (329 skills). 7 de las 8 existen; `pubmed-database` no (hay `scientific-db-pubmed-database`) | Ver sección 5 |

**Lo que ya se hizo después de la auditoría original y no salía en ella:** S1–S24 de seguridad (publicados en noviembre y
diciembre de 2026, el último el 10-12), papelera de archivos de 30 días, registro de cambios del equipo, clínica de prueba con hasta 1000
pacientes y el contador de mesociclos.

## 4. Qué hacer, por orden, y por qué compensa

Criterio de cada punto: **que haga trabajar menos al titular, que automatice algo que hoy se hace a mano y que mejore
la app.** Lo que no pasa el filtro está en la sección 5.

### Fase 0 — Quitar trabajo manual (una o dos tardes)

1. **Pegar las dos actualizaciones pendientes del servidor** (titular, 10 minutos, una sola vez: cuatro tablas, un
   índice y el `worker.js`). Es lo último que se hace a mano si sale el punto 2.
2. **Desplegar el Worker desde GitHub Actions (C3).** Un trabajo nuevo en «Publicar» que, con un token de Cloudflare
   guardado en los secrets de GitHub, ejecuta `schema.sql` (todo es `IF NOT EXISTS`, se puede repetir) y
   `wrangler deploy`, y después comprueba que `/v1/salud` dice la versión esperada. **Ahorro:** desaparecen los pasos
   «pegar el `worker.js`», que han sido cinco en un mes, y el riesgo de que el servidor vaya por detrás de la app.
   Solo hace falta que el titular cree el token (permisos: Workers y D1 de su cuenta) y lo guarde en GitHub.
3. **Dependabot con menos trabajo.** Añadir `npm audit --audit-level=high` a la CI y agrupar las actualizaciones
   menores en una sola PR semanal (`groups` en `.github/dependabot.yml`). Activar la fusión automática solo para
   parches y menores con todo en verde. Las mayores (MediaPipe 1.x, `checkout` v7, `deploy-pages` v5, gitleaks v3)
   se revisan a mano; la #11 (MediaPipe) falla y no se acepta sin probar la medición. **Ahorro:** de 10 PR sueltas a
   una a la semana, que se fusiona sola si pasa.
4. **Mudar la clínica a Cloudflare Pages (I7)** y dejar GitHub Pages como redirección. Una sola dirección, con las
   cabeceras de seguridad completas. Pasos en `docs/pasos-pendientes.md` §2; la parte de código es pequeña.
5. **Dominio propio** (unos 10 € al año, decisión del titular; **aplazado** el 23-12-2026). Desbloquea la regla de Cloudflare que frena de verdad
   el gasto de las 100.000 peticiones diarias (lo único que S1 no pudo cubrir), una dirección seria para otras
   clínicas y que Google pase a producción con una dirección estable. Si se hace, el punto 4 se hace directamente con
   el dominio.
6. **Google a producción (I7)**, para que deje de pedir permiso cada 7 días: es del panel de Google (pasos en
   `docs/pasos-pendientes.md` §1); Claude prepara lo que haga falta en la app.
7. **WebKit fiable antes de que sea puerta.** Averiguar por qué falla en el runner de macOS (carga de SQLite y OPFS) y
   arreglarlo; después, que cuente como puerta. Sin esto, un fallo real en iPhone pasaría desapercibido.
8. **Índice de «qué queda vivo» (M1):** un `docs/estado.md` corto (hecho, pendiente, decidido) que sustituya a releer
   `ideas-pendientes.md` y `RESUMEN.md` en cada sesión. **Ahorro:** sesiones más cortas y menos repetición.
9. **`LICENSE` con el titular (I6)** y **rama por defecto** con un nombre normal (M4): cinco minutos cuando el
   titular dé el nombre.

### Fase 1 — Validación clínica de la galería (el trabajo grande, por regiones)

- Skill propia `omniclin-clinical-review` (sección 6). Estado de validación visible en cada ficha: «sin revisar»,
  «revisado por IA, pendiente de fisio» o «validado por fisio» con fecha. Nunca «validado» sin la firma del titular.
- **Gemini como primer filtro, con un piloto antes:** 10 tests de una región. Si caza fallos reales que se
  confirmen, se sigue; si no, no compensa el trabajo de montarlo. No sustituye la revisión del titular.
- **Precisiones y fórmulas (I2) con PubMed:** ya hay un conector de PubMed en Claude (se usó el 01-12-2026); no hace
  falta instalar ninguna skill para esto. Las 82 «sin contrastar» y las tres fórmulas (DRI de Brooks 2026, umbrales
  de 1RM, suma de bienestar), con la fuente citada en el código.

### Fase 2 — Paquete legal para revisión humana (C2)

- Lista de comprobación propia según RGPD + LOPDGDD + Ley 41/2002 (datos de salud como categoría especial, base
  jurídica, derechos, registro de actividades, encargados: Cloudflare y Google, transferencias, conservación de la
  historia clínica, medidas de seguridad). Se escribe desde cero: no hace falta partir de una skill de EE. UU.
- Dossier para el delegado, la asesoría o el colegio: finalidad prevista, privacidad, consentimientos, anamnesis
  online y política. **Claude prepara; firma una persona.** Pasar la lista no hace «conforme» a la app.

### Fase 3 — Pruebas reales que faltan

- **Prueba de recuperación de verdad:** con el servidor real y una clínica de prueba, recuperar los datos en un
  dispositivo nuevo con el código de recuperación, y ensayar volver atrás el servidor (Time Travel y
  «Rollback»). Hoy solo hay una prueba automática con el código de recuperación y nunca se ha ensayado de verdad.
- **Android modesto con 1000 pacientes** (la clínica de prueba ya lo permite) e **iPhone real** (I3): tiempos de
  arranque, agenda y ficha, y que la base se guarda (OPFS). Lo hace el titular en el móvil; Claude prepara la lista
  y analiza lo que salga.
- **Mediciones contra referencia (I1):** el titular toma 20–30 pares por medición; Claude diseña el protocolo y
  analiza con la herramienta Bland-Altman/ICC que ya está en la app.
- **Presupuesto de bundle (I4):** medir el primer arranque y poner un listón en la CI para que no crezca sin darse
  cuenta.

### Fase 4 — Proyecto aparte, con su propia propuesta

- **Cifrar la base dentro del dispositivo (OPFS).** Hoy el PIN tapa la pantalla pero no cifra lo guardado en el
  móvil. Es el proyecto grande que quedó de la revisión de seguridad: 3–5 sesiones, con propuesta y estimación antes
  de empezar.
- **Solo si se ofrece a otras clínicas:** marca, precios y márgenes con `replica-entrepreneur` y `replica-launch`.

## 5. Lo que se quita del encargo original y por qué

- **Instalar las 8 skills de ECC: no** (decidido por el titular el 23-12-2026). Se han leído sin instalarlas:
  - `healthcare-emr-patterns`, `healthcare-phi-compliance` y `healthcare-eval-harness` vienen de un hospital de la
    India y están pensadas para historias clínicas con prescripción y **apoyo a la decisión clínica** (la de
    evaluación mide la «precisión del CDSS»). Chocan con la finalidad prevista y con la ley española; adaptarlas
    cuesta más que escribir la lista propia de la Fase 2.
  - `database-migrations` es para PostgreSQL y ORM de servidor; OmniClin usa SQLite en el navegador con su propio
    patrón de migraciones, ya probado.
  - `security-review` y `e2e-testing` son guías genéricas (623 y 344 líneas). Claude Code ya trae su propia revisión
    de seguridad (`/security-review`) y de código (`/code-review`), y conoce Playwright.
  - `pubmed-database` no existe con ese nombre; el conector de PubMed ya cubre esa necesidad.
  - `video-editing` no hace falta.
  - Cada skill se carga en las sesiones y gasta espacio; si es genérica o de otro contexto, puede empujar en mala
    dirección. **Resultado:** ninguna aporta algo que no haya ya.
- **Fuera sin discusión, igual que en el original:** `healthcare-cdss-patterns`, `hipaa-compliance` y el pack
  completo con agentes, hooks y reglas.

## 6. Skills propias (sí compensan)

Se crean en `.claude/skills/`, con los pasos reales de este repositorio:

- **`omniclin-release`:** antes de publicar (CI en verde en el commit exacto, migraciones nuevas, si el servidor
  necesita versión nueva y cuál), la publicación (la hace el titular: «Publicar» con el SHA **completo** del commit;
  el Worker por Actions cuando esté el punto 2 de la Fase 0, mientras tanto «tablas primero, después `worker.js`») y
  después (versión en `/v1/salud` y en Ajustes › Proveedor, recorrido rápido con un paciente inventado, apuntarlo en
  `docs/pasos-pendientes.md`).
- **`omniclin-clinical-review`:** el protocolo del encargo original para revisar la galería, sin cambios de fondo:
  fotogramas con `scripts/gallery3d-shot.mjs` y `gallery3d-review.mjs`, convenio en `src/gallery/three/CONVENIO.md`,
  rehacer planes y cámaras al cambiar un guion, estado de validación por test y lotes por región. Ningún «validado»
  sin la firma del titular.

## 7. Reparto con Gemini

Gemini revisa fotogramas y contrasta bibliografía, y devuelve veredictos en JSON con el id del test, el fotograma,
el problema, la severidad y la corrección propuesta. No escribe código de la app. Claude guarda cada veredicto tal
cual (modelo, fecha y prompt), aplica solo lo que el titular acepte y pasa las pruebas. El titular valida y publica.
Empieza con el piloto de 10 tests de la Fase 1.

## 8. Cómo informar

En cada sesión, en español y breve:

1. Qué se ha hecho y qué no (y por qué).
2. Archivos tocados y pruebas ejecutadas con su resultado real. Lo que no se ejecutó se dice; nada se da por verde
   sin comprobarlo.
3. Decisiones que necesitan el OK del titular, aparte de lo ya hecho.
4. Siguiente paso propuesto: uno solo, el de más valor.
