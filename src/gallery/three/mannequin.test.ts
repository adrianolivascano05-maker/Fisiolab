// @vitest-environment node
import { readFileSync } from "node:fs";
import { Quaternion, Vector3, type Mesh, type SkinnedMesh } from "three";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { drawn as tests } from "../data/figuras";
import { clockOf } from "../script";
import { keysOf, LIMITS } from "./anatomy";
import { planExaminer } from "./examiner";
import { anglesOf, layoutPatient } from "./layout";
import { figureStyle, loadMannequin, MannequinPerson } from "./mannequin";
import { applyNatural } from "./natural";
import { fk } from "./rig";
import { scenePoses } from "./scene";

const figures = tests.flatMap((t) => t.figures.map((f, i) => ({ id: `${t.id}#${i}`, f })));
const file = readFileSync("src/gallery/three/mannequin/mannequin.bin");

beforeAll(async () => {
  vi.stubGlobal("fetch", async () => new Response(new Uint8Array(file)));
  await loadMannequin();
});
afterAll(() => vi.unstubAllGlobals());

describe("maniquí liso", () => {
  it("la cabeza no se deforma en ninguna postura del cuello", () => {
    const m = new MannequinPerson("patient");
    const mesh = m.group.children[0] as SkinnedMesh;
    const si = mesh.geometry.attributes.skinIndex!;
    const sw = mesh.geometry.attributes.skinWeight!;
    const hd = m.boneIndex("hd");
    const ids: number[] = [];
    for (let i = 0; i < si.count; i++) if (si.getX(i) === hd && sw.getX(i) > 0.999) ids.push(i);
    expect(ids.length).toBeGreaterThan(1500);
    const some = ids.filter((_, i) => i % 23 === 0);
    const base = anglesOf(figures[0]!.f, 0);
    const shape = (flex: number, lat: number, yaw: number) => {
      m.apply(fk(new Vector3(0, 92, 0), new Quaternion(), { ...base, neckFlex: flex, neckLat: lat, neckYaw: yaw }));
      const p = some.map((i) => mesh.applyBoneTransform(i, new Vector3().fromBufferAttribute((mesh as Mesh).geometry.attributes.position as never, i)));
      return p.map((a, i) => a.distanceTo(p[(i * 7 + 3) % p.length]!));
    };
    const rest = shape(0, 0, 0);
    for (const [f, l, y] of [[55, 0, 0], [-60, 0, 0], [0, 45, 0], [0, 0, 80], [-40, 30, 60], [50, -30, -70]] as const) shape(f, l, y).forEach((d, i) => expect(d, `${f} ${l} ${y}`).toBeCloseTo(rest[i]!, 3));
  });

  it("la boca se abre: la barbilla baja y el resto de la cabeza no se mueve", async () => {
    expect(await figureStyle()).toBe("mannequin");
    const { f } = figures.find((x) => x.id === "atm-apertura-maxima#0")!;
    const L = layoutPatient(f);
    const c = clockOf(f, keysOf(f));
    const p = new MannequinPerson("patient");
    const at = (when: number) => {
      const pose = scenePoses(f, L, null, c.at(when)).pat;
      p.apply(pose);
      const [chin, crown] = [p.at("jw", -7, 9), p.at("hd", 9, 0)];
      return { deg: pose.jaw, chin: chin.y - pose.head.p.y, crown: crown.y - pose.head.p.y };
    };
    const shut = at(0.02);
    const wide = [0.4, 0.5, 0.6, 0.7].map(at).reduce((a, b) => (b.deg > a.deg ? b : a));
    expect(wide.deg).toBeGreaterThan(25);
    expect(shut.chin - wide.chin).toBeGreaterThan(2);
    expect(Math.abs(shut.crown - wide.crown)).toBeLessThan(0.3);
  });

  it("al mirar a lo que hace, el examinador no dobla el cuello más de lo que da", () => {
    const bad: string[] = [];
    for (const { id, f } of figures) {
      const L = layoutPatient(f);
      const plan = f.hands?.length ? planExaminer(f, L) : null;
      if (!plan) continue;
      const clock = clockOf(f, f.script ? keysOf(f) : undefined);
      for (const t of [0.1, 0.35, 0.6]) {
        const p = scenePoses(f, L, plan, clock.at(t));
        const ex = applyNatural(p.pat, p.ex, t * clock.duration, p.cts.map((c) => c.p)).ex!;
        const v = new Vector3(0, 0, 1).applyQuaternion(ex.head.q).applyQuaternion(ex.trunkQ.clone().invert());
        const flex = (Math.atan2(-v.y, Math.hypot(v.x, v.z)) * 180) / Math.PI;
        if (flex > LIMITS.neck!.flex![1] + 2) bad.push(`${id} ${flex.toFixed(0)}°`);
      }
    }
    expect(bad).toEqual([]);
  }, 60_000);
});
