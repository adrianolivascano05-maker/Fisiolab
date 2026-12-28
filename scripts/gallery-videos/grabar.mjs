// Graba los vídeos de los tests (src/gallery/videos/<test>-<n>.mp4): dibujo animado, 12 imágenes por segundo, con
// las manos del fisio apoyadas en la piel de verdad y un primer plano de cada una. Tarda alrededor de un minuto por figura.
// Uso, con npx vite --port 5199 y ffmpeg instalado:
//   node scripts/gallery-videos/grabar.mjs rod-lachman,rod-pivot#1   (esas figuras, aunque ya estén)
//   node scripts/gallery-videos/grabar.mjs 1/3                       (una parte de las que falten o hayan cambiado)
import { execFileSync } from "node:child_process";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, renameSync, rmSync, statSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { open } from "./navegador.mjs";

const OUT = "src/gallery/videos/";
const KEYS = `${OUT}claves.json`;
const FPS = 12;
mkdirSync(OUT, { recursive: true });
const readKeys = () => (existsSync(KEYS) ? JSON.parse(readFileSync(KEYS, "utf8")) : {});
let [browser, page] = await open();
const all = await page.evaluate(async () => {
  const [{ drawn: tests }, { videoKey }] = await Promise.all([import("/src/gallery/data/figuras.ts"), import("/src/gallery/three/cameras.ts")]);
  return tests.flatMap((t) => t.figures.map((f, i) => ({ id: t.id, i, uid: `${t.id}-${i}`, key: videoKey(f) })));
});
const arg = process.argv[2] ?? "1/1";
const part = /^(\d+)\/(\d+)$/.exec(arg);
const wanted = arg.split(",");
const keys = readKeys();
const list = part
  ? all.filter((f, n) => n % +part[2] === +part[1] - 1 && !(existsSync(`${OUT}${f.uid}.mp4`) && keys[f.uid] === f.key))
  : all.filter((f) => wanted.includes(`${f.id}#${f.i}`) || (f.i === 0 && wanted.includes(f.id)));
let done = 0;
for (const f of list) {
  const dir = mkdtempSync(join(tmpdir(), "video-"));
  try {
    // El navegador va gastando memoria: uno nuevo cada doce figuras.
    if (done && done % 12 === 0) {
      await browser.close();
      [browser, page] = await open();
    }
    done++;
    const r = await page.evaluate(([id, i]) => window.mk(id, i), [f.id, f.i]);
    const n = Math.round(r.d * FPS);
    const clip = { x: 0, y: 0, width: 480, height: r.n ? 580 : 360 };
    for (let k = 0; k < n; k++) {
      await page.evaluate((t) => window.seek(t), k / n);
      await page.screenshot({ path: join(dir, `${String(k).padStart(3, "0")}.png`), clip });
    }
    const tmp = join(dir, "v.mp4");
    // Como mucho 400 KB (se bajan con datos del móvil): si pesa más, se comprime un poco más.
    for (let crf = 27; crf <= 33; crf += 2) {
      execFileSync("ffmpeg", ["-v", "error", "-y", "-threads", "1", "-framerate", String(FPS), "-i", join(dir, "%03d.png"), "-vf", "scale=720:-2", "-c:v", "libx264", "-preset", "veryslow", "-crf", String(crf), "-pix_fmt", "yuv420p", "-tune", "animation", "-movflags", "+faststart", tmp]);
      if (statSync(tmp).size <= 400 * 1024) break;
    }
    writeFileSync(`${OUT}${f.uid}.mp4.tmp`, readFileSync(tmp));
    renameSync(`${OUT}${f.uid}.mp4.tmp`, `${OUT}${f.uid}.mp4`);
    // Se vuelve a leer: puede haber otra parte grabando a la vez.
    const now = { ...readKeys(), [f.uid]: f.key };
    writeFileSync(KEYS, JSON.stringify(Object.fromEntries(Object.entries(now).sort(([a], [b]) => a.localeCompare(b))), null, 1) + "\n");
    console.log(`${f.id}#${f.i}`, n, "imágenes,", Math.round(statSync(`${OUT}${f.uid}.mp4`).size / 1024), "KB");
  } catch (e) {
    console.log(`${f.id}#${f.i}`, "ERROR", String(e.message).split("\n")[0].slice(0, 200));
    process.exitCode = 1;
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}
await browser.close();
