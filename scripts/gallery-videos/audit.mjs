// Mide, con las manos y la piel de verdad (como en los vídeos), si el fisio se mueve como una persona: cuánto se pasa cada
// articulación de su tope (grados), cuánto entra la mano en el cuerpo (cm) y si algo gira de golpe (grados por segundo).
// Solo escribe lo que se pasa: «figura | qué cuánto@instante». Unos 2-3 segundos por figura.
// Uso, con npx vite --port 5199: node scripts/gallery-videos/audit.mjs [ids separados por comas | parte/partes] [instantes, 16]
import { open } from "./navegador.mjs";

const [browser, page] = await open({ dpr: 1, draw: false, skin: true });
const arg = process.argv[2] ?? "1/1";
const steps = +(process.argv[3] ?? 16);
const part = /^(\d+)\/(\d+)$/.exec(arg);
const all = await page.evaluate(async () => (await import("/src/gallery/data/figuras.ts")).drawn.filter((t) => t.figures.some((f) => f.hands?.length)).map((t) => t.id));
const ids = part ? all.filter((_, i) => i % +part[2] === +part[1] - 1) : arg.split(",");
await page.evaluate(async () => {
  const three = (await (await fetch("/src/gallery/three/stage.ts")).text()).match(/"(\/node_modules\/\.vite\/deps\/three\.js[^"]*)"/)[1];
  const [{ Vector3 }, { Stage }, { drawn: tests }, { skinOf }, E, G] = await Promise.all([import(three), import("/src/gallery/three/stage.ts"), import("/src/gallery/data/figuras.ts"), import("/src/gallery/three/skin.ts"), import("/src/gallery/three/examiner.ts"), import("/src/gallery/three/grip.ts")]);
  const skin = skinOf();
  let sdf = null;
  E.setFine({ skin: (x) => (sdf = skin(x)), closing: G.closing, hold: G.holdOn });
  const SEGS = ["r_hand", "l_hand", "r_forearm", "l_forearm", "r_upperarm", "l_upperarm"];
  let handVerts = null;
  window.auditar = (id, N) =>
    tests.find((x) => x.id === id).figures.map((f, n) => {
      const stage = new Stage(document.getElementById("h"), f, id, { style: "mannequin", natural: true });
      const out = {};
      const put = (k, v, t) => {
        if (v > (out[k]?.[0] ?? 0)) out[k] = [+v.toFixed(1), +t.toFixed(2)];
      };
      if (stage.examiner) {
        // La postura que de verdad se dibuja en cada instante.
        const apply = stage.examiner.apply.bind(stage.examiner);
        let pose = null;
        stage.examiner.apply = (P, ...r) => ((pose = P), apply(P, ...r));
        let prev = null;
        const v = new Vector3();
        const D = stage.clock.duration;
        for (let i = 0; i <= N; i++) {
          const t = (i / N) * 0.999;
          sdf = null;
          stage.pose(stage.clock.at(t), t * D);
          for (const s of ["r", "l"]) {
            const w = E.wristAngles(pose.seg[`${s}_forearm`].q, pose.seg[`${s}_hand`].q, s);
            const sh = E.shoulderAngles({ S: pose.pt[`${s}_shoulder`], E: pose.pt[`${s}_elbow`], uaQ: pose.seg[`${s}_upperarm`].q }, pose.trunkQ, s);
            put(`${s} muñeca`, E.wristExcess(w, "press"), t);
            if (sh.elev < 165) put(`${s} hombro rot`, Math.max(sh.rot - 90, -70 - sh.rot), t);
            put(`${s} hombro atrás`, sh.back - 55, t);
            put(`${s} cruzado`, sh.cross - 65, t);
          }
          if (prev)
            for (const k of SEGS) {
              const speed = (pose.seg[k].q.angleTo(prev[k]) * 57.3) / (D / N);
              if (speed > 200) put(`salto ${k}`, speed, t);
            }
          prev = Object.fromEntries(SEGS.map((k) => [k, pose.seg[k].q.clone()]));
          if (sdf && i % 2 === 0) {
            const mesh = stage.examiner.group.children[0];
            mesh.skeleton.update();
            const g = mesh.geometry;
            const bones = stage.examiner.meta.bones;
            const [si, sw] = [g.attributes.skinIndex.array, g.attributes.skinWeight.array];
            const boneOf = (j) => {
              let k = 0;
              for (let q = 1; q < 4; q++) if (sw[j * 4 + q] > sw[j * 4 + k]) k = q;
              return bones[si[j * 4 + k]];
            };
            handVerts ??= Array.from({ length: g.attributes.position.count }, (_, j) => j).filter((j) => /_(ha|f\d\d|fa\d)$/.test(boneOf(j))).filter((_, j) => j % 5 === 0);
            for (const j of handVerts) {
              v.fromBufferAttribute(g.attributes.position, j);
              mesh.applyBoneTransform(j, v);
              const h = sdf(v);
              if (h.d < -0.6) put(`entra ${boneOf(j).slice(0, 4)}>${h.part}`, -h.d, t);
            }
          }
        }
      }
      stage.dispose();
      return [`${id}#${n}`, out];
    });
});
const t0 = Date.now();
let figures = 0;
for (const id of ids) {
  const res = await page.evaluate(([i, n]) => window.auditar(i, n), [id, steps]).catch((e) => [[id, { [`ERROR ${String(e.message).split("\n")[0]}`]: [0, 0] }]]);
  for (const [uid, o] of res) {
    figures++;
    const rows = Object.entries(o).sort((a, b) => b[1][0] - a[1][0]);
    if (rows.length) console.log(uid, "|", rows.map(([k, [x, t]]) => `${k} ${x}@${t}`).join(" | "));
  }
}
console.log("figuras:", figures, "en", Math.round((Date.now() - t0) / 1000), "s");
await browser.close();
