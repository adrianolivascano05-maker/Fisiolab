# Servidor de datos de la clínica en Cloudflare

Es otra forma de guardar en la nube la copia de los pacientes. En lugar de ir al Google Drive de cada
fisioterapeuta, va a un servidor pequeño en Cloudflare. Se monta una vez, con el plan gratuito y sin programar, y
sirve para varias clínicas: cada una con su equipo y sus pacientes, sin que las demás (ni quien gestiona el
servidor) puedan verlos.

## Qué es y por qué

- **Google queda solo para entrar.** Cada fisioterapeuta entra en la app con su cuenta de Google, como ahora. El
  servidor pregunta a Google si la sesión es buena y de quién es; la copia ya no va a Google Drive.
- **Los datos se quedan en la UE.** La base de datos, donde se guarda la copia, se crea con la jurisdicción `eu`
  (Unión Europea). Así Cloudflare la guarda y la procesa solo en centros de datos de la Unión Europea. El
  servidor que la recibe se ejecuta en el centro de Cloudflare más cercano al dispositivo (desde España,
  normalmente en Europa) y solo maneja la copia ya cifrada.
- **Solo se guardan copias cifradas.** El dispositivo cifra la copia con la contraseña de cifrado de la clínica
  antes de enviarla. Cloudflare no tiene esa contraseña y solo recibe bytes que sin ella no se pueden leer. El
  servidor rechaza cualquier copia sin cifrar. La otra cara: si se pierde la contraseña, Cloudflare tampoco puede
  recuperar la copia (la de cada dispositivo sigue intacta).
- **Qué más ve Cloudflare:** lo mismo que quien gestiona el servidor (nombres de clínica, correos de cada equipo,
  tamaño y fecha de cada copia). No guarda los tokens de Google, y los registros de peticiones se dejan
  desactivados (paso 7).
- **Contrato de encargado del tratamiento (DPA).** El de Cloudflare forma parte de sus condiciones de autoservicio:
  se acepta al crear la cuenta. Conviene descargar la versión vigente
  (<https://www.cloudflare.com/cloudflare-customer-dpa/>; si la página cambia, busca «Cloudflare Customer DPA»),
  guardarla con la documentación de protección de datos de la clínica y comprobar con vuestro delegado de
  protección de datos que encaja con lo que necesitáis. Esta guía no es asesoramiento legal ni garantiza que el
  montaje cumpla la normativa: eso lo decide la clínica con su delegado.
- **Clínicas con equipo.** Quien está en la lista `ALLOWED_EMAILS` puede dar de alta una clínica en la app y queda
  como su administrador. Después, él mismo añade a su equipo por correo de Google, desde la app (**Ajustes** →
  **Equipo de la clínica**): no hace falta tocar Cloudflare. Todo el equipo comparte los pacientes de la clínica;
  nadie de fuera del equipo puede bajar su copia. Al quitar a alguien, deja de poder bajarla y los pacientes se
  borran de sus dispositivos la próxima vez que abra la app con conexión.
- **Quien gestiona el servidor tampoco ve a los pacientes.** Cada clínica cifra su copia con su propia contraseña,
  que se da en persona a su equipo y nunca pasa por el servidor. Quien gestiona Cloudflare (por ejemplo, quien
  da la app a varias clínicas) ve los nombres de las clínicas, los correos de cada equipo y el tamaño y la fecha
  de cada copia; los pacientes, no. Sí controla la app y el servidor, así que para cada clínica es su encargado
  del tratamiento y conviene firmar con ella un contrato de encargado.

## Antes de empezar

Ten a mano:

- El **ID de cliente de Google** de la app. Es el `googleClientId` de `public/cloud.json` (ahora,
  `1084216324372-0mrfdeckqcfu8p2t1tjsosdebs7g2tmb.apps.googleusercontent.com`).
- El **correo de Google** del responsable de cada clínica que vaya a usar el servidor (el resto del equipo lo
  añade él desde la app).
- Los archivos **`schema.sql`** y **`worker.js`** de esta carpeta. En GitHub, abre cada uno, pulsa **Raw** y copia
  todo el texto.

## Instalarlo desde el panel de Cloudflare (sin terminal, unos 15 minutos)

Los nombres de los menús son los del panel de Cloudflare en octubre de 2026, en inglés. Si alguno cambia, los
pasos son los mismos.

1. **Cuenta gratuita.** Entra en <https://dash.cloudflare.com/sign-up> con el correo de la clínica y verifica el
   correo. Para Workers y D1 no hace falta tarjeta. Activa la verificación en dos pasos (tu perfil →
   **Authentication**): esta cuenta guarda datos de salud, aunque estén cifrados.
2. **Base de datos.** En el menú de la izquierda, **Storage & Databases** → **D1 SQL Database** → **Create
   Database**:
   - Nombre: `cenit-datos`.
   - **Data location** → **Specify jurisdiction** → **European Union**.
   - **Create**.

   La jurisdicción no se puede cambiar después. Si la base se ha creado sin ella, bórrala y créala otra vez.
3. **Tablas.** Dentro de la base, abre la pestaña **Console**, pega todo `schema.sql` y pulsa **Execute**. Si da
   error, pega y ejecuta cada `CREATE TABLE … );` por separado.
4. **El servidor (Worker).** **Workers & Pages** → **Create** → **Start with Hello World!**:
   - Nombre: `cenit-datos` → **Deploy**.
   - **Edit code**: borra todo lo que hay en `worker.js`, pega nuestro `worker.js` y pulsa **Deploy**.
5. **Unir el servidor con la base.** En el Worker, **Settings** → **Bindings** → **Add binding** → **D1 database**:
   - Variable name: `DB`.
   - D1 database: `cenit-datos`.
   - **Add Binding** (o **Deploy**, si lo pide).
6. **Variables.** En el Worker, **Settings** → **Variables and Secrets** → **Add**, de tipo **Text**, una por una:

   | Nombre | Valor |
   | --- | --- |
   | `GOOGLE_CLIENT_ID` | el ID de cliente de Google (arriba) |
   | `ALLOWED_EMAILS` | los correos de quien puede dar de alta una clínica, separados por comas: `ana@gmail.com, luis@gmail.com` |
   | `ALLOWED_ORIGINS` | `https://adrianolivascano05-maker.github.io,https://cenitfisiolab.pages.dev` (solo direcciones `https`; `http://localhost:5173` solo en un servidor de pruebas, nunca en el de la clínica) |
   | `OPERATOR_EMAILS` | tu correo de Google, si gestionas el servidor para varias clínicas: ves Ajustes → Proveedor en la app |
   | `DOCS_CAP_GB` | (opcional) el tope del almacén R2 en GB; si no está, 10 (lo gratis). Ver «Documentos» |
   | `D1_CAP_MB` | (opcional) lo que puede ocupar la base, en MB, para los avisos del panel; si no está, 500 (el plan gratuito). Con el plan de pago de Workers, `10000` |

   En `ALLOWED_ORIGINS` va solo el principio de la dirección, sin `/Fisiolab/`. Pulsa **Deploy**. Si
   `ALLOWED_EMAILS` se queda vacía, nadie puede dar de alta una clínica.
7. **Sin registros.** En el Worker, **Settings** → **Observability**: si **Workers Logs** está activado,
   desactívalo. El servidor nunca escribe en el registro una copia ni un token, pero así tampoco queda
   constancia de cada petición.
8. **Comprobarlo.** Abre en el navegador `https://cenit-datos.<subdominio>.workers.dev/v1/salud`. El
   `<subdominio>` es el de tu cuenta; la dirección completa sale en la página del Worker. Debe salir
   `{"ok":true,"version":"…"}` (la fecha del `worker.js` pegado). Si sale `"ok":false`, el mensaje dice qué falta (el enlace `DB`, las tablas o una variable).
9. **Conectar la app.** En `public/cloud.json`, junto a `googleClientId`, pon la dirección del servidor, sin barra
   al final, y publica la app. Si no la mantienes tú, pásale la dirección a quien la mantenga.

   ```json
   {
     "googleClientId": "1084216324372-0mrfdeckqcfu8p2t1tjsosdebs7g2tmb.apps.googleusercontent.com",
     "cloudflareUrl": "https://cenit-datos.<subdominio>.workers.dev"
   }
   ```

**Para dar de alta una clínica nueva,** desde la app, en **Ajustes** → **Proveedor** (con tu correo en
`OPERATOR_EMAILS`): escribe el correo de su responsable. También vale añadirlo a `ALLOWED_EMAILS`. Esa persona entra
en la app, pulsa **Crear la clínica** y desde **Ajustes** → **Equipo de la clínica** añade a su equipo. Quitar el
alta solo impide crear clínicas nuevas: las que ya existen siguen con su equipo.

**Panel del proveedor** (`OPERATOR_EMAILS`): la lista de clínicas con su equipo, el tamaño de su copia y su último
uso (nunca sus pacientes, que van cifrados), las altas, **suspender o reactivar** una clínica (suspendida, puede bajar
su copia pero no subir nada) y las **bajas**: quien administra una clínica puede borrarla desde la app tras
descargar su copia de seguridad y aceptar una declaración de que la conserva; queda 30 días en la papelera (se puede
recuperar desde la app o desde el panel) y después se borra para siempre. El panel también da el **borrador del
contrato de encargado del tratamiento**, que solo entrega el servidor a `OPERATOR_EMAILS` (para revisar con un
abogado).

**Al actualizar el servidor** (si cambia `worker.js` en la app; la app lo avisa en **Ajustes** → **Proveedor**:
«Pendiente en Cloudflare: actualizar el servidor», y también si falta activar R2), repite el paso 4 desde **Edit code**. Las
variables y el enlace se conservan. Si además cambia `schema.sql`, vuelve a ejecutarlo entero en la **Console**
de la base (paso 3): crea las tablas que falten y no borra nada. Así se pasó, en octubre de 2026, a la versión
con clínicas (tablas `clinics` y `members`), después a la sincronización por cambios (tablas `deltas` y
`delta_base`), a las solicitudes de acceso (`access_requests`), a los formularios para el paciente
(`patient_forms`) y a los archivos de los pacientes (`documents` y `doc_requests`). Ejecuta el SQL **antes** de pegar el `worker.js` nuevo. La reserva online se quitó el 24-10-2026:
sus tablas (`booking_pages`, `bookings` y `cancel_links`) ya no se usan y se pueden borrar (`docs/pasos-pendientes.md`). La consola junta en una línea lo que se pega: si dice «No SQL statements detected», pega solo las sentencias
`CREATE`, sin las líneas de comentario (las que empiezan por `--`).

**Antes de ejecutar un `schema.sql` nuevo**, apunta el marcador de Time Travel de la base, para poder volver a cómo
estaba si algo sale mal (desde la terminal, en la carpeta `cloudflare/`):
`npx wrangler d1 time-travel info cenit-datos -c wrangler.toml` da un `bookmark`; guárdalo con la fecha. Para volver:
`npx wrangler d1 time-travel restore cenit-datos --bookmark=<marcador> -c wrangler.toml`. En el plan gratuito se puede
volver a cualquier momento de los últimos 7 días. Las copias de las clínicas van aparte (R2 o la tabla `parts`); Time
Travel es para las tablas del servidor.

## Documentos (los archivos de los pacientes, en R2)

Es opcional. Sin esto la app funciona igual, pero no ofrece **Archivos del paciente** ni el enlace para que el
paciente envíe sus informes.

**Qué guarda.** Los informes y pruebas de cada paciente: PDF, o fotos que la app junta en un PDF, de 5 MB como
mucho cada uno. Y, desde el 27-10-2026, la **copia entera de cada clínica** (cifrada, como siempre): así deja de
tener el tope de 50 MB de la base D1 y el servidor no tiene que juntarla en memoria (ver «La copia en R2», abajo). Cada archivo se cifra en el dispositivo (o en el navegador del paciente, si lo sube él con su
enlace) con una clave propia, que solo está en la copia cifrada de la clínica. El servidor rechaza los archivos sin
cifrar. Se guardan en R2, el almacén de archivos de Cloudflare, en la Unión Europea. En la base D1 solo queda
cuánto ocupa cada uno.

**Cuánto cuesta.** Son los precios de R2 en su web en octubre de 2026, en dólares. Gratis cada mes: 10 GB de
espacio, 1 millón de subidas y 10 millones de descargas; bajar los archivos no se cobra. Por encima de 10 GB,
0,015 $ por GB al mes. R2 pide una tarjeta para activarlo, aunque no se pase de lo gratis.

**El tope.** El servidor no deja guardar más de 10 GB (10 000 000 000 bytes) de archivos entre todas las clínicas, o
lo que diga la variable `DOCS_CAP_GB` (por ejemplo `50`: por encima de 10 GB, R2 cobra unos 0,015 $ por GB al mes,
así que 50 GB son unos 0,60 $). Las copias de las clínicas cuentan para el total, pero **nunca se rechazan** por el
tope: los pacientes siempre se sincronizan; lo que deja de guardarse al llegar son los archivos. La app y el panel
del proveedor avisan desde el 70 %, y el panel enseña cuánto lleva cada clínica. Lo gratis es de la cuenta entera de
Cloudflare: si usas R2 para otras cosas en la misma cuenta, también cuentan, y el tope del servidor no las ve.

### La copia en R2

Con el almacén activado, la app de ahora sube la copia entera de su clínica a R2 la próxima vez que suba una
entera (la primera vez, o al resumir los cambios). Hasta entonces sigue en la base como estaba. Va por trozos de
8 MiB (cada uno se reintenta si se corta la conexión) y se baja en bytes de una vez. En la base solo queda una
línea que dice qué versión es y cuánto ocupa. Desde ese momento, un dispositivo con una versión anterior de la app
recibe «actualiza la app» (basta con cerrarla del todo y volver a abrirla). Una subida que nadie termina (se cerró
la app a medias) la borra R2 sola a los 7 días. Sin R2, todo sigue igual que antes, con el tope de 50 MB por copia.

### Activarlo desde el panel (unos 10 minutos)

1. **Activar R2.** En el menú de la izquierda, **Storage & Databases** → **R2 object storage**. La primera vez,
   Cloudflare pide activar R2 y añadir una tarjeta.
2. **Crear el almacén.** **Create bucket**:
   - Nombre: `cenit-archivos`.
   - **Location** → **Specify jurisdiction** → **European Union (EU)**.
   - Si pregunta la clase de almacenamiento, **Standard** (lo gratis es para esa).
   - **Create bucket**.

   La jurisdicción no se puede cambiar después. No actives el acceso público ni un dominio para el almacén: los
   archivos solo pasan por el servidor.
3. **Tablas nuevas.** En la base (`cenit-datos`) → **Console**, pega todo `schema.sql` y pulsa **Execute**. Crea
   las tablas `documents` y `doc_requests` y no borra nada. Hazlo **antes** del paso siguiente.
4. **El servidor nuevo.** En el Worker, **Edit code**: borra todo, pega `worker.js` y pulsa **Deploy**.
5. **Unir el servidor con el almacén.** En el Worker, **Settings** → **Bindings** → **Add binding** → **R2
   bucket**:
   - Variable name: `DOCS` (así, en mayúsculas).
   - R2 bucket: `cenit-archivos`.
   - **Add Binding** (o **Deploy**, si lo pide).
6. **Comprobarlo.** Abre la dirección del servidor terminada en `/v1/salud`: debe salir `"ok":true`. En la app,
   en **Ajustes** → **Copias y exportar** sale **Archivos de los pacientes** con lo que ocupan, y en la ficha de
   cada paciente, **Archivos del paciente**. Pruébalo con un paciente inventado.

Con Wrangler, el enlace va en `wrangler.toml` (está comentado, con `jurisdiction = "eu"`), y el almacén se crea con
`npx wrangler r2 bucket create cenit-archivos --jurisdiction eu -c wrangler.toml`.

**Para quitarlo,** borra el enlace `DOCS` del Worker. La app deja de ofrecer los archivos, pero los que ya están en
R2 se quedan ahí (y siguen contando) hasta que borres el almacén. Antes, descarga la exportación completa de cada
clínica (**Ajustes** → **Copias y exportar**): lleva los archivos de los pacientes.

## La app en Cloudflare Pages (para los enlaces de los pacientes)

La app se publica también en Cloudflare Pages, gratis, con un nombre de la clínica (`cenitfisiolab.pages.dev`): ahí
abren los pacientes los formularios que se les mandan, en vez de en la dirección de GitHub. Una vez:

1. **Workers & Pages** → **Create** → **Pages** → **Connect to Git** → elige el repositorio de la app (Cloudflare
   pide permiso en GitHub la primera vez).
2. Nombre del proyecto: `cenitfisiolab`. **Production branch**: `publicado-cloudflare` (la deja ahí «Publicar», en
   GitHub → Actions, cuando pasan todas las pruebas: `.github/workflows/publicar.yml`). **Framework preset**: None.
   **Build command**: `npm run build`. **Build output directory**: `dist`. **Save and Deploy**.
3. En el proyecto, **Settings** → **Builds & deployments** → **Preview deployments** (o **Branch control**):
   **Custom branches**, y en **Preview branches** solo la rama de desarrollo, `claude/replica-skill-install-zv3ker`.
   Cada push a esa rama da una dirección fija de vista previa (`claude-replica-skill-install-zv3ker.cenitfisiolab.pages.dev`)
   para mirar un cambio antes de publicarlo. La vista previa va **sin nube** (en ese build la app usa
   `public/cloud.preview.json`, vacío, en lugar de `cloud.json`; lo hace `vite.config.ts` cuando `CF_PAGES_BRANCH` no
   es `publicado-cloudflare`): el servidor y Google solo aceptan la dirección publicada. Es pública: solo pacientes de
   ejemplo, nunca datos reales. Si prefieres no tener vista previa, **None**.
4. En el Worker del servidor, añade la dirección nueva a `ALLOWED_ORIGINS` (separada por una coma):
   `https://cenitfisiolab.pages.dev`.
5. En `public/cloud.json`, `"formsUrl": "https://cenitfisiolab.pages.dev/"`: los enlaces de los formularios van ahí
   aunque se creen desde la app de siempre.

## Otra forma: con Wrangler (terminal)

Para quien prefiera la terminal. Necesita Node.js y se hace desde esta carpeta (`cloudflare/`). Todos los comandos
llevan `-c wrangler.toml`. Sin eso, Wrangler usaría el `wrangler.jsonc` de la carpeta de arriba, que es el de la
app, y publicaría la app en lugar del servidor.

```sh
cd cloudflare
npx wrangler login
npx wrangler d1 create cenit-datos --jurisdiction eu -c wrangler.toml
```

El último comando da un `database_id`; si pregunta si lo añade él a la configuración, responde que no. Pon el
`database_id` en `wrangler.toml` en lugar de `PEGA-AQUI-EL-ID-DE-TU-BASE`, y escribe en `ALLOWED_EMAILS` los
correos de los fisioterapeutas. Después:

```sh
npx wrangler d1 execute cenit-datos --remote --file schema.sql -c wrangler.toml
npx wrangler deploy -c wrangler.toml
```

Cuando más adelante vuelvas a ejecutar un `schema.sql` nuevo, antes apunta el marcador de Time Travel
(`npx wrangler d1 time-travel info cenit-datos -c wrangler.toml`; arriba, «Antes de ejecutar un `schema.sql` nuevo»).

Termina con la comprobación y la conexión de la app (pasos 8 y 9 de arriba). Con Wrangler, las variables de
`wrangler.toml` sustituyen a las del panel en cada `deploy`. Elige un camino, el panel o Wrangler, y mantén las
variables solo en ese.

## Límites del plan gratuito

En peticiones y espacio, para una clínica sobra:

- **Workers:** 100 000 peticiones al día. Cada dispositivo con la app abierta y en uso hace una por minuto (unas
  600 al día en una jornada de 10 horas); si nadie la toca, una cada 5 minutos: unos 150 dispositivos a la vez
  antes de llegar al límite.
- **D1:** 5 GB en total (cada base, hasta 500 MB) y unos límites diarios de filas leídas y escritas. Cada copia
  se guarda en trozos de 1 MB, así que una copia de unos MB son pocas filas. Con la sincronización por cambios,
  cada guardado es un lote pequeño (una fila), y de vez en cuando se sube una copia entera que deja borrar los
  lotes anteriores.
- **Cada copia,** como mucho 50 MB si va en la base (sin R2). Con R2 no tiene ese límite (el servidor admite hasta
  2 GB; una clínica de 10 000 pacientes ocupa unos 54 MB).
- **Sin tarjeta:** Workers y D1 no la piden. R2, el almacén de los archivos de los pacientes, sí (aunque no se
  pague nada), y por eso es opcional: ver «Documentos».

Si un día se pasa de algún límite, el servidor da error hasta el día siguiente. No se pierde nada: la app sigue
funcionando en el dispositivo y sube la copia cuando puede.

### Cuántas clínicas caben

Medido con la app de verdad (prueba `e2e/capacidad.spec.ts`, 27-10-2026): con la pantalla abierta, cada
dispositivo hace **1 petición por minuto** (mirar si hay cambios; la misma respuesta dice si hay formularios
respondidos). Si nadie la toca en 5 minutos (la tablet de recepción con la agenda), **una cada 5 minutos**; al
tocarla, mira enseguida. Cada cosa que se guarda añade una más. Con la pantalla apagada o la app cerrada, ninguna.
(Antes del 27-10-2026 eran 1,9 por minuto: los formularios se preguntaban aparte.)

| Uso | Peticiones al día por dispositivo | Dispositivos con el plan gratuito |
| --- | --- | --- |
| Abierta y en uso 10 horas seguidas | unas 700 | unos 140 |
| Abierta 10 horas, en uso la mitad (lo habitual en una clínica) | unas 400 | unos 250 |

Es decir, con el plan gratuito caben unas **60 clínicas pequeñas de 3 dispositivos** en un mismo servidor, o cada
clínica monta el suyo (es gratis y no comparte nada con las demás). Si se pasa de ahí, el plan de pago de Workers
(unos 5 $ al mes) da 10 millones de peticiones al mes: unas 450 clínicas de 3 dispositivos. La prueba avisa si algún
cambio de la app sube de 1,5 por minuto.

### Peticiones al día, en el panel del proveedor (opcional, unos 5 minutos)

El servidor no cuenta las peticiones (costaría una escritura por cada una): se las pregunta a las estadísticas de
Cloudflare con un token de **solo lectura**, que se queda guardado en Cloudflare como secreto del Worker (no va a la
app ni a ningún otro sitio). Con él, el panel del proveedor (solo `OPERATOR_EMAILS`) enseña cuántas lleva hoy toda
la cuenta y, desde el 70 %, avisa allí y en **Ajustes** → **Proveedor**. Las clínicas no lo ven. Se ponen a cero a
las 00:00 UTC (la 1 o las 2 en España).

1. **El token.** Arriba a la derecha, tu perfil → **My Profile** → **API Tokens** → **Create Token** → **Create
   Custom Token** → **Get started**:
   - Token name: `cenit-peticiones`.
   - Permissions: **Account** · **Account Analytics** · **Read**. Nada más.
   - Account Resources: **Include** · tu cuenta.
   - **Continue to summary** → **Create Token**. Copia el token: solo se enseña esta vez.
2. **El ID de la cuenta.** Sale en **Workers & Pages** → **Overview**, a la derecha (**Account ID**), y también en la
   dirección del panel, justo después de `dash.cloudflare.com/`.
3. **Guardarlos en el Worker.** **Workers & Pages** → el servidor → **Settings** → **Variables and Secrets** →
   **Add**:
   - Type **Text**, Variable name `CF_ACCOUNT_ID`, Value: el ID de la cuenta.
   - **Add** otra: Type **Secret**, Variable name `CF_API_TOKEN`, Value: el token.
   - **Deploy**.
4. **Comprobarlo.** En la app, **Ajustes** → **Proveedor** → **Resumen**: «Peticiones de hoy (toda la cuenta)» dice
   cuántas van. Si dice «Sin configurar», falta alguna de las dos; si sale un error de Cloudflare, revisa el
   permiso del token.

Con el plan de pago de Workers no hay límite al día (10 millones al mes incluidos): pon además `DAILY_REQUESTS` =
`0` y el panel solo enseñará cuántas van, sin avisar. Para quitarlo, borra `CF_API_TOKEN` del Worker y el token en
**API Tokens**.

**Tiempo de proceso.** El plan gratuito da a cada petición 10 ms de CPU. Cuando ya se guarde una copia de
verdad, mira en la página del Worker **Metrics** → **CPU time**. Si alguna vez salen errores 1102 (límite
superado), el plan de pago de Workers (Workers Paid, unos 5 $ al mes, con tarjeta) quita ese límite sin cambiar
nada más.

## Qué hay en esta carpeta

| Archivo | Qué es |
| --- | --- |
| `worker.js` | el servidor en un solo archivo, para pegarlo tal cual en el panel. **Se genera** con `npm run worker` a partir de `src/`: no se edita a mano |
| `src/` | el código del servidor por partes: `index.js` (las rutas), `copy.js` y `copyStore.js` (la copia de cada clínica: trozos en R2, cambios y D1), `clinics.js` (clínicas y equipo), `provider.js` (el panel del proveedor), `forms.js` (formularios para el paciente), `documents.js` (archivos en R2), `auth.js` (la sesión de Google), `health.js`, `constants.js` (límites y `SERVER_VERSION`), `util.js`, `types.js` (tipos JSDoc) y `contract.js` (el borrador del contrato) |
| `schema.sql` | las tablas de la base: `clinics` y `members` (cada clínica y su equipo), `clinic_status` (suspendida o en la papelera, con la declaración de baja), `creators` (altas desde el panel), `recovery` (la clave cerrada con el código de recuperación), `heads` (la copia vigente de cada clínica), `parts` (sus trozos, en texto base64), `deltas` (los lotes de cambios cifrados, numerados), `delta_base` (hasta qué lote lleva la copia entera, y su época) `access_requests` (las solicitudes de acceso: quién pide dar de alta qué clínica) `patient_forms` (los formularios para el paciente y sus respuestas, cifrados con la clave del enlace), `documents` (cada archivo de un paciente guardado en R2: de qué clínica es y cuánto ocupa) y `doc_requests` (cuántos archivos puede subir el paciente con cada enlace) |
| `wrangler.toml` | la configuración, solo para instalarlo con Wrangler (siempre con `-c wrangler.toml`) |
| `worker.test.ts`, `d1shim.ts` | las pruebas (`npx vitest run cloudflare`), con una base D1 simulada sobre SQLite |
| `worker.build.test.ts` | comprueba que `worker.js` está al día con `src/` (si falla: `npm run worker`) |

## Para quien mantenga la app

Todas las rutas, salvo `/v1/salud` y las de `/v1/formularios/:fid` (las abre el paciente), piden
`Authorization: Bearer <token de identidad de Google>` (el `id_token` que la app pide con un `nonce`). El servidor
comprueba él mismo la firma con las claves públicas de Google (`https://www.googleapis.com/oauth2/v3/certs`, que
recuerda lo que diga Google), el emisor (`accounts.google.com`), que `aud` sea **exactamente** `GOOGLE_CLIENT_ID`, la
caducidad y que el correo esté verificado. Hasta el 15-01-2027 (`ACCESS_TOKENS_UNTIL` en `src/auth.js`) acepta también
el token de acceso de antes, preguntando a Google y solo si su `aud` es `GOOGLE_CLIENT_ID` (ya no basta `azp`). La app
manda el de acceso si el servidor rechaza el de identidad (un servidor sin actualizar). Cada cuenta tiene un tope de
600 peticiones por minuto en cada copia del servidor. Cada petición deja una línea técnica en el registro (`src/activity.js`: método, ruta sin
datos, código y tiempo; nunca IPs, correos, tokens ni contenido) y los 401, 403 y 429 se cuentan por hora en la
tabla `alerts` (escritura como mucho una vez por minuto en cada copia del servidor; se borran a los dos días), que
`GET /v1/proveedor/peticiones` devuelve como `rejected`. `ALLOWED_ORIGINS` solo admite direcciones `https`;
`http://localhost` solo con `DEV = "1"` (`[env.dev]` de `wrangler.toml`, un servidor de pruebas aparte). Las subidas de la
copia por trozos se apuntan en `copy_uploads` (solo se aceptan esas; como mucho 5 abiertas por clínica; se olvidan al
terminar, al dejarlas o a los 7 días). Cada clínica tiene un tope de documentos (`CLINIC_DOCS_CAP_GB`, 5 GB si no se
dice, nunca más que `DOCS_CAP_GB`), un tope de 2.000 lotes de cambios sin juntar (507 a partir de ahí) y el paciente
puede cambiar cada documento 5 veces como mucho (`form_doc_writes`). La pertenencia a una clínica se comprueba por
correo y por la cuenta de Google (`member_subs`: el `sub` de la primera vez que entra; quitar del equipo lo olvida). Cada clínica tiene un registro (`audit`, `src/audit.js`): quién hizo qué, sin contenido (altas, bajas,
papeles, nombre, borrado y recuperación, clave de recuperación, copia y archivos borrados, intentos desde otra cuenta de
Google, una vez por hora como mucho), 365 días; `GET /v1/clinicas/:id/registro` (administrador). Las solicitudes de
acceso tienen tope (20 nuevas al día, 3 pendientes por dominio de empresa, comprobado en la misma orden). Los cuerpos de
las peticiones se leen por trozos y se cortan al pasar del máximo. Una sesión comprobada se recuerda 60 s. `/v1/salud`
solo dice `ok` y la versión; lo que falta en la instalación, `GET /v1/proveedor/salud` (OPERATOR_EMAILS). Lo que puede hacer cada cuenta depende de la ruta:
dar de alta clínicas, si su correo está en `ALLOWED_EMAILS`; usar una clínica, si es de su equipo (tabla
`members`, por correo en minúsculas). La copia de cada clínica va en `heads`/`parts` con `owner = "clinic:<id>"`.
Todas las respuestas llevan `Cache-Control: no-store`. Los errores son JSON `{ "error": "…" }` en español. El servidor se edita en `cloudflare/src/*.js` y después `npm run worker` vuelve a generar `worker.js` (una
concatenación sin empaquetador, `tools/build-worker.mjs`: quita los `import`/`export` entre módulos y deja el resto
igual, comentarios incluidos); `worker.build.test.ts` falla si se olvida. Al cambiar el servidor en algo que la app
necesite, sube a la vez `SERVER_VERSION` (en `src/constants.js`) y `EXPECTED_SERVER_VERSION`
(en `src/cloud/serverStatus.ts`): así el panel del proveedor avisa de pegarlo. Una prueba de `worker.test.ts`
comprueba que la que espera la app no es posterior a la del servidor.

| Petición | Respuesta |
| --- | --- |
| `GET /v1/proveedor/peticiones` | `200 { configured, today, errors, since, limit, warnAt, error? }`: las peticiones de hoy de toda la cuenta según las estadísticas de Cloudflare (API GraphQL, `workersInvocationsAdaptive`, con `CF_ACCOUNT_ID` y el secreto `CF_API_TOKEN`). Sin ellos, `configured: false`; si Cloudflare falla, `today: null` y `error`, sin romper el panel. Solo `OPERATOR_EMAILS` |
| `GET /v1/salud` | `200 { ok: true, version }`, sin sesión (`version`: `SERVER_VERSION`, la fecha del `worker.js`). Si falta algo de la instalación, `500 { ok: false, error, version }` |
| `GET /v1/yo` | `200 { email, canCreate, operator, clinics: [{ id, name, role, suspended? }], deleted: [{ id, name, deletedAt, purgeAfter }] }`: las clínicas de quien entra, las que borró y aún puede recuperar, si puede dar de alta otra y si gestiona el servidor |
| `POST /v1/solicitud` + `{ clinic, note }` | `200 { clinic, status: "pending", createdAt }`: cualquier cuenta de Google pide permiso para dar de alta su clínica (una por correo; como mucho 200 pendientes, si no `429`). Si ya puede, `409`; si se le rechazó, `409` hasta que el proveedor la borre. `DELETE` la retira. `GET /v1/yo` dice `request` (la suya) y, al proveedor, `pendingRequests` y `server: { version, docs }` (la versión pegada y si hay R2; la app avisa con eso de lo pendiente, `src/cloud/serverStatus.ts`) |
| `POST /v1/proveedor/solicitudes/:correo` + `{ accept }` | acepta (pasa a `creators`) o rechaza; `DELETE` la borra (podrá volver a pedirlo). Solo `OPERATOR_EMAILS` |
| `POST /v1/clinicas` + `{ name }` | `201 { id, name, role: "admin" }`; solo `ALLOWED_EMAILS` (si no, `403`). Nombre de 1 a 80 caracteres |
| `PATCH /v1/clinicas/:id` + `{ name }` | `200 { id, name, role }`; solo administradores |
| `DELETE /v1/clinicas/:id` + `{ declaration }` | `200 { purgeAfter }`: la clínica va 30 días a la papelera con la declaración de quien la borra; solo administradores |
| `POST /v1/clinicas/:id/recuperar` | `200`: la saca de la papelera; solo administradores |
| `GET /v1/proveedor`, `PUT`/`DELETE /v1/proveedor/altas/:correo`, `POST /v1/proveedor/clinicas/:id/suspender` (`{ suspended }`) y `/recuperar`, `GET /v1/proveedor/contrato` | el panel del proveedor; solo `OPERATOR_EMAILS`. `GET /v1/proveedor` dice también `documents { enabled, total, copies, cap, warnAt }` (el almacén R2) y `database { bytes, cap, warnAt }` (lo que ocupa la base, su límite de `D1_CAP_MB` y el aviso al 70 %) |
| `GET /v1/clinicas/:id/miembros` | `200 { members: [{ email, role, addedAt }] }`; cualquiera del equipo |
| `PUT /v1/clinicas/:id/miembros/:correo` + `{ role }` | `200 { email, role, addedAt }`: añade o cambia el papel (`admin` o `member`); solo administradores. Como mucho 100 personas |
| `DELETE /v1/clinicas/:id/miembros/:correo` | `204`; un administrador quita a cualquiera, y cada uno puede quitarse a sí mismo |
| `GET`, `PUT /v1/clinicas/:id/recuperacion` | `{ blob, updatedAt }` / `{ blob }`: la clave de la copia cerrada con el código de recuperación de la clínica (sin el código no sirve); solo administradores |
| `GET`, `PUT`, `DELETE /v1/clinicas/:id/copia` y `GET /v1/clinicas/:id/copia/info` | la copia de la clínica, como las de abajo; borrarla, solo administradores |
| `GET /v1/clinicas/:id/copia/info?v=2` | además `{ epoch, base, last, deltas, deltaSize, forms }`: la época de la copia (`null` si la clínica aún no va por cambios), hasta qué lote lleva la copia entera, el último lote, cuántos lotes hay después de la copia (y cuánto ocupan) y cuántas respuestas de pacientes esperan. Con `&trozos=1` (la app de ahora), además `{ pieces }`: si se puede subir la copia a R2 |
| `GET /v1/clinicas/:id/copia?v=2&trozos=1` | la copia: si está en R2, en bytes (`application/octet-stream`); si no, en base64 como siempre. Las rutas de la copia sin `&trozos=1` dan `426` si la copia está en R2 |
| `POST /v1/clinicas/:id/copia/subida?v=2&trozos=1` + `If-None-Match: *` o `If-Match` | empieza a subir la copia a R2: `200 { version, upload, partBytes }`. Si la condición ya no se cumple, `412`; sin R2, `501` |
| `PUT /v1/clinicas/:id/copia/subida/:versión/:n?v=2&trozos=1&id=<upload>` | el trozo `n` (1, 2…), en bytes, de `partBytes` (8 MiB) justos salvo el último: `200 { part, etag }`. El primero tiene que empezar por `CENITENC2` (si no, `415`) |
| `POST /v1/clinicas/:id/copia/subida/:versión/fin?v=2&trozos=1&id=<upload>&seq=N` + `{ parts: [{ part, etag }], size }` | la junta en R2 y, con la misma condición, pasa a ser la vigente (como el `PUT` con `seq`): `200 { version, size, updatedAt, epoch, base }`. Si otra subida ganó, `412` y esta se borra; si no ocupa `size`, `400` |
| `DELETE /v1/clinicas/:id/copia/subida/:versión?v=2&trozos=1&id=<upload>` | `204`: deja la subida (R2 borra sus trozos). Cualquiera del equipo |
| `PUT /v1/clinicas/:id/copia?v=2&seq=N` | la copia entera, que ya lleva los lotes hasta `N`: esos se borran. La primera vez pasa la clínica a los cambios (nueva época). Responde además `{ epoch, base }` |
| `POST /v1/clinicas/:id/copia/cambios?v=2` | un lote cifrado en base64 (como mucho 1 000 000 caracteres): `200 { seq }`. Sin copia por cambios aún, `409` |
| `GET /v1/clinicas/:id/copia/cambios?v=2&desde=N` | `200 { epoch, base, deltas: [{ seq, data }], more }`: los lotes después de `N`, por tandas de 100 (o 3 millones de caracteres). Si `N` es menor que `base`, sin lotes: hay que bajar la copia entera |
| las rutas de la copia sin `?v=2`, con la clínica ya por cambios | `426 { error }`: una versión anterior de la app tiene que actualizarse |
| `POST /v1/clinicas/:id/formularios` + `{ id, request, expiresAt, maxDocs? }` | `201 { id }`: un formulario para el paciente, cifrado en el dispositivo con una clave que solo va en el enlace (`id` de 22 a 64 caracteres al azar; caduca en 30 días como mucho; 500 sin recoger por clínica). Con `maxDocs` (de 1 a 10), el paciente puede subir hasta ese número de archivos; sin el enlace `DOCS`, `501`. Cualquiera del equipo |
| `GET /v1/clinicas/:id/formularios` | `200 { forms: [{ id, response, answeredAt }] }`: los ya contestados (de 50 en 50). Cualquiera del equipo |
| `DELETE /v1/clinicas/:id/formularios/:fid` | `204`: recogido o anulado; se borra. Cualquiera del equipo |
| `GET /v1/formularios/:fid` | `200 { request, expiresAt, answered }`, **sin sesión**: lo abre el paciente con su enlace. Caducado, anulado o de una clínica borrada: `404` |
| `POST /v1/formularios/:fid/respuesta` + `{ response }` | `200`, **sin sesión**: las respuestas cifradas, una sola vez (después, `409`). Los que caducan sin responder se borran; las respuestas que nadie recoge, a los 60 días |
| `GET /v1/clinicas/:id/documentos` | `200 { enabled, count, used, total, cap, warnAt, maxBytes }`: cuántos archivos tiene la clínica y cuánto ocupan, lo que lleva el almacén entero (archivos y copias), el tope (10 GB o `DOCS_CAP_GB`), desde cuándo se avisa (el 70 %) y el máximo por archivo (5 MB). Sin el enlace `DOCS`, `200 { enabled: false }`. Cualquiera del equipo |
| `PUT /v1/clinicas/:id/documentos/:did` | `200`: guarda un archivo (el cuerpo, en bytes, debe empezar por `CENITDOC1`, si no `415`; de 5 MB como mucho, si no `413`). Si ya estaba, no lo repite. Con el almacén lleno, `507`. Cualquiera del equipo |
| `GET /v1/clinicas/:id/documentos/:did` | `200` con los bytes cifrados (también con la clínica suspendida); si no está, `404`. Cualquiera del equipo |
| `DELETE /v1/clinicas/:id/documentos/:did` | `204`, aunque no estuviera. Cualquiera del equipo |
| `POST /v1/clinicas/:id/documentos/:did/guardar` | `200`: la clínica se queda con un archivo que subió un paciente (`:did` es `<id del formulario>.<n>`). Los que no se guardan se borran al recoger o anular el formulario. Cualquiera del equipo |
| `PUT /v1/formularios/:fid/documentos/:n` | `200`, **sin sesión**: el archivo `n` (de 1 a 10) que sube el paciente, cifrado con la clave del enlace. Solo si el formulario pide archivos (`maxDocs` al crearlo, hasta 10) y aún no se ha enviado (si no, `400` o `409`) |

Las rutas de la copia (aquí con `/v1/copia`, la copia personal de versiones anteriores de la app, solo para
`ALLOWED_EMAILS`; con clínica, igual bajo `/v1/clinicas/:id`):

| Petición | Respuesta |
| --- | --- |
| `GET /v1/copia/info` | `200 { version, size, updatedAt }`, con `size` en bytes aproximados (`Math.floor(caracteres * 3 / 4)`); sin copia, `200 { version: null, size: 0, updatedAt: null }` |
| `GET /v1/copia` | `200` con la copia en base64 (`text/plain; charset=utf-8`) y `ETag: "<version>"`; sin copia, `404` |
| `PUT /v1/copia` + `If-None-Match: *` | crea la copia (cuerpo: la copia cifrada en base64 estándar, con relleno, y `Content-Type: text/plain`): `200 { version, size, updatedAt }` y `ETag`. Si ya hay una, `412 { error, version }` |
| `PUT /v1/copia` + `If-Match: <version>` | la sustituye (con comillas o sin ellas). Si la versión no es la vigente, `412 { error, version }` con la vigente, o `null` si no hay |
| `DELETE /v1/copia` | `204`, también si no había copia |

Más respuestas de error:

- `401`: falta la sesión o no es válida.
- `400`: un nombre, correo o papel que no vale, o un cuerpo que no es JSON.
- `403`: la cuenta no es del equipo de esa clínica (también si la clínica no existe), no la administra, no está
  en `ALLOWED_EMAILS` para dar de alta clínicas, o la consulta previa de CORS (`OPTIONS`) viene de un origen que no
  está en `ALLOWED_ORIGINS`.
- `409`: se quitaría o bajaría de papel al último administrador de la clínica, o el equipo ya tiene 100 personas.
- `413`: la copia pasa de 50 MB: más de 69 905 068 caracteres de base64 (sin R2); o un trozo de la subida a R2 pasa
  de 8 MiB, o la copia entera de 2 GB.
- `415`: la copia no empieza por `Q0VOSVRFTkMx` (`CENITENC1` en base64), o la de R2 por `CENITENC2`: no está cifrada.
- `426`: una versión anterior de la app pide la copia de una clínica que ya va por cambios o que está en R2.
- `428`: un `PUT` sin `If-Match` ni `If-None-Match: *`.
- `501`: el servidor no tiene el almacén de archivos (el enlace `DOCS`, «Documentos»).
- `507`: el almacén de archivos ha llegado a su tope (10 GB o `DOCS_CAP_GB`). Solo los archivos: las copias nunca.
- `503`: Google no responde, o la copia está cambiando justo en ese momento. Hay que reintentar.

La copia va y vuelve en base64 y se guarda así, en trozos de 1 000 000 caracteres: el servidor nunca convierte
bytes, que en D1 gasta mucho tiempo de proceso. Cada copia se escribe en trozos con una versión nueva. Solo al
final pasa a ser la vigente, y siempre con la condición de versión: nunca se pisa lo que subió otro dispositivo.
Una subida perdedora borra sus trozos. CORS: solo los orígenes de `ALLOWED_ORIGINS`, que pueden leer la cabecera
`ETag`.
