// Las tomas con la mano de verdad del maniquí: la palma se apoya en la piel y los dedos se cierran en orden
// (nudillo, falange media y punta), cada articulación hasta que toca o hasta el final de su rango. Se usa al
// preparar los vídeos, con la piel de skin.ts.
import { Matrix4, Quaternion, SkinnedMesh, Vector3 } from "three";
import type { BodySDF } from "./collide";
import { handBones, MannequinPerson, THUMB_RANGE } from "./mannequin";
import type { HandState, Side } from "./rig";

type Grip = HandState["grip"];
type Joints = [number, number, number];
export type Hold = { W: Vector3; q: Quaternion; state: HandState };

/** Cuánto se acerca la piel de la mano a la del cuerpo (cm). */
const TOUCH = 0.06;
const RANGE: Record<Grip, [number, number][]> = {
  press: [[-20, 40], [2, 40], [0, 25]],
  grasp: [[-20, 78], [6, 95], [3, 60]],
  tips: [[5, 60], [10, 80], [5, 40]],
  rest: [[5, 30], [10, 35], [5, 20]],
};
export const OPEN_JOINTS: Record<Grip, Joints> = { press: [2, 8, 4], grasp: [8, 18, 10], tips: [20, 22, 10], rest: [15, 20, 10] };

type Pads = { palm: Vector3[]; digits: Vector3[][][] };
let pads: Pads | null = null;
/** Puntos de la piel de la mano izquierda que miran hacia la palma, en el marco del hueso al que van pegados. */
function handPads(): Pads {
  if (pads) return pads;
  const body = new MannequinPerson("examiner");
  const mesh = body.meshes().find((m): m is SkinnedMesh => m instanceof SkinnedMesh)!;
  const g = mesh.geometry;
  const [pos, nor, si, sw] = [g.attributes.position!, g.attributes.normal!, g.attributes.skinIndex!, g.attributes.skinWeight!];
  const at = (bone: string, min: number, every: number) => {
    const b = body.boneIndex(bone);
    const inv = body.inverse(b);
    const turn = new Quaternion().setFromRotationMatrix(new Matrix4().extractRotation(inv));
    const out: Vector3[] = [];
    for (let i = 0; i < pos.count; i++) {
      let w = 0;
      for (let k = 0; k < 4; k++) if (si.getComponent(i, k) === b) w += sw.getComponent(i, k);
      if (w < 0.6 || new Vector3().fromBufferAttribute(nor as never, i).applyQuaternion(turn).z < min) continue;
      const v = new Vector3().fromBufferAttribute(pos as never, i).applyMatrix4(inv);
      if (out.every((o) => o.distanceTo(v) > every)) out.push(v);
    }
    return out;
  };
  pads = { palm: at("l_ha", 0.5, 1.5), digits: [0, 1, 2, 3, 4].map((i) => [0, 1, 2].map((k) => at(`l_f${i}${k}`, 0.35, 0.75))) };
  body.dispose();
  return pads;
}
const side = (v: Vector3, s: Side) => (s === "r" ? new Vector3(-v.x, v.y, v.z) : v.clone());

const stateOf = (grip: Grip, joints: Joints[], thumb: number, opp: number): HandState => ({ curl: 8, grip, joints, thumb, opp });

/** Distancia a la piel de una falange (la más metida de sus yemas). */
function gap(bones: { p: Vector3; q: Quaternion }[][], i: number, k: number, W: Vector3, q: Quaternion, s: Side, sdf: BodySDF): number {
  const b = bones[i]![k]!;
  let d = Infinity;
  for (const v of handPads().digits[i]![k]!) d = Math.min(d, sdf(side(v, s).applyQuaternion(b.q).add(b.p).applyQuaternion(q).add(W)).d);
  return d;
}

/** Primer ángulo entre a y b en que `d` llega a tocar; null si no toca. */
function closeTo(a: number, b: number, d: (x: number) => number, step = 7): number | null {
  if (d(a) < TOUCH) return a;
  for (let lo = a; lo < b; lo += step) {
    let hi = Math.min(b, lo + step);
    if (d(hi) >= TOUCH) continue;
    for (let i = 0; i < 6; i++) {
      const m = (lo + hi) / 2;
      if (d(m) < TOUCH) hi = m;
      else lo = m;
    }
    return lo;
  }
  return null;
}

/** Apoya la mano: `at` es el punto de la piel que se toma. Con `flat`, la palma se inclina hasta quedar a ras. */
export function holdOn(grip: Grip, start: { W: Vector3; q: Quaternion }, at: Vector3, sdf: BodySDF, s: Side, flat = true): Hold {
  const W = start.W.clone();
  const q = start.q.clone();
  const P = handPads();
  const world = (v: Vector3) => v.applyQuaternion(q).add(W);
  if (grip === "tips") {
    // Las yemas del índice y el corazón, en el punto.
    const b = handBones(stateOf(grip, Array(4).fill([32, 36, 20]) as Joints[], 30, 38), s);
    const tip = new Vector3();
    for (const i of [0, 1]) tip.add(new Vector3(0, -1.6, 0.75).applyQuaternion(b[i]![2]!.q).add(b[i]![2]!.p));
    W.copy(at).sub(tip.multiplyScalar(0.5).applyQuaternion(q));
  } else {
    const palm = P.palm.map((v) => side(v, s));
    const C = new Vector3(0, -6.6, 1.4);
    // El centro de la palma, sobre el punto; después se inclina y se acerca hasta que toca a ras.
    if (flat) W.add(C.clone().sub(new Vector3(0, -5.5, 1.4)).negate().applyQuaternion(q));
    let [tx, ty, moved] = [0, 0, 0];
    const soft = (ok: (v: Vector3) => boolean) => {
      const ds = palm.filter(ok).map((v) => sdf(world(v.clone())).d);
      const lo = Math.min(...ds);
      return lo - 0.4 * Math.log(ds.reduce((a, d) => a + Math.exp(-(d - lo) / 0.4), 0) / ds.length);
    };
    for (let it = 0; it < 6; it++) {
      const cap = flat ? 0.3 : 0;
      const ax = Math.max(-cap - tx, Math.min(cap - tx, -Math.atan2(soft((v) => v.y < -7.5) - soft((v) => v.y > -5), 6) * 0.7));
      const ay = Math.max(-cap - ty, Math.min(cap - ty, -Math.atan2(soft((v) => v.x > 0.8) - soft((v) => v.x < -0.8), 5) * 0.7));
      const c0 = C.clone().applyQuaternion(q).add(W);
      q.multiply(new Quaternion().setFromAxisAngle(new Vector3(1, 0, 0), ax)).multiply(new Quaternion().setFromAxisAngle(new Vector3(0, 1, 0), ay));
      W.copy(c0).sub(C.clone().applyQuaternion(q));
      tx += ax;
      ty += ay;
      const near = Math.min(...palm.map((v) => sdf(world(v.clone())).d));
      const go = Math.max(-6 - moved, Math.min(5 - moved, near - TOUCH));
      W.addScaledVector(new Vector3(0, 0, 1).applyQuaternion(q), go);
      moved += go;
      if (Math.abs(go) < 0.03 && Math.abs(ax) + Math.abs(ay) < 0.01) break;
    }
  }
  const R = RANGE[grip];
  // Si con los dedos del todo abiertos alguno aún se mete, la mano se separa lo justo (hasta 2,5 cm).
  const wide = Array(4).fill([R[0]![0], R[1]![0], R[2]![0]]) as Joints[];
  const bones = handBones(stateOf(grip, wide, 0, 0), s);
  const back = new Vector3(0, 0, -1).applyQuaternion(q);
  for (let it = 0, out = 0; it < 4 && out < 2.5; it++) {
    const deep = -Math.min(...[0, 1, 2, 3].map((i) => Math.min(...[0, 1, 2].map((k) => gap(bones, i, k, W, q, s, sdf)))));
    if (deep < 0.15) break;
    const go = Math.min(deep, 2.5 - out);
    W.addScaledVector(back, go);
    out += go;
  }
  // Cada dedo se amolda entero: las tres falanges buscan la piel sin clavarse, con la curva natural de la mano (la
  // punta se dobla algo más de la mitad que la falange media) y acompasado con el dedo de al lado.
  const joints: Joints[] = [];
  const [m0, p0] = grip === "grasp" ? [38, 42] : grip === "tips" ? [32, 34] : [6, 14];
  const lo = [-14, 4, 2];
  const hi = grip === "press" ? [45, 50, 32] : [85, 98, 62];
  for (let i = 0; i < 4; i++) {
    const near = joints[i - 1];
    const cost = (j: Joints) => {
      const b = handBones(stateOf(grip, Array(4).fill(j) as Joints[], 0, 0), s);
      let c = ((j[0] - m0) / 70) ** 2 + ((j[1] - p0) / 70) ** 2 + ((j[2] - 0.6 * j[1]) / 28) ** 2;
      if (near) c += ((j[0] - near[0] - 3) / 22) ** 2 + ((j[1] - near[1] - 2) / 26) ** 2;
      for (let k = 0; k < 3; k++) {
        const g = gap(b, i, k, W, q, s, sdf);
        // La yema es la que más importa; hundirse más de 2 mm (lo que cede la piel) cuesta mucho.
        c += Math.min(Math.max(g, 0), 4) ** 2 * [0.12, 0.3, 0.7][k]! + Math.max(0, -g - 0.2) ** 2 * 60;
      }
      return c;
    };
    let j: Joints = near ? [...near] : [m0, p0, 0.6 * p0];
    let c = cost(j);
    for (let step = 18; step > 1; step /= 2)
      for (let n = 0; n < 5; n++) {
        const c0 = c;
        for (const d of [[1, 0, 0], [0, 1, 0.6], [0, 0, 1], [1, -1, -0.6]])
          for (const sign of [step, -step]) {
            const y = j.map((v, k) => Math.min(hi[k]!, Math.max(lo[k]!, v + d[k]! * sign))) as Joints;
            const e = cost(y);
            if (e < c - 1e-4) {
              j = y;
              c = e;
              break;
            }
          }
        if (c > c0 - 1e-3) break;
      }
    joints.push(j);
  }
  // Pulgar: se prueban las posturas que tiene de verdad y gana la que no se mete, toca y se parece más a la natural.
  const [wantOpp, wantAdd] = grip === "grasp" ? [26, 10] : grip === "tips" ? [26, 16] : [-10, 16];
  let best = { opp: wantOpp, add: wantAdd, thumb: 6, score: -Infinity };
  for (let opp = THUMB_RANGE.opp[0]; opp <= THUMB_RANGE.opp[1]; opp += 8)
    for (const add of [-10, 6, 20]) {
      const d = (v: number, parts: number[]) => {
        const b = handBones({ ...stateOf(grip, joints, v, opp), add }, s);
        return Math.min(...parts.map((k) => gap(b, 4, k, W, q, s, sdf)));
      };
      const hit = closeTo(-10, grip === "press" ? 40 : 100, (x) => d(x, [1, 2]), 14);
      const v = hit ?? (grip === "press" ? 6 : 26);
      const score = Math.min(0, d(v, [0, 1, 2]) + 0.1) * 6 + (hit === null ? -0.9 : 0) - Math.abs(wantOpp - opp) / 60 - Math.abs(wantAdd - add) / 60 - Math.max(0, v - 60) / 60;
      if (score > best.score) best = { opp, add, thumb: v, score };
    }
  return { W, q, state: { ...stateOf(grip, joints, best.thumb, best.opp), add: best.add } };
}

/** La mano que llega: de abierta (0) a la toma (1), lo que se pueda cerrar sin meterse en nada. */
export function closing(hold: Hold, W: Vector3, k: number, sdf: BodySDF, s: Side): { state: HandState; deep: number } {
  const open = OPEN_JOINTS[hold.state.grip];
  const mix = (x: number): HandState => ({ ...hold.state, joints: hold.state.joints!.map((j) => j.map((a, i) => open[i]! + (a - open[i]!) * x) as Joints), thumb: hold.state.thumb! * x, opp: hold.state.opp! * (0.4 + 0.6 * x) });
  const deep = (st: HandState) => {
    const b = handBones(st, s);
    let d = Infinity;
    for (let i = 0; i < 5; i++) for (let j = 0; j < 3; j++) d = Math.min(d, gap(b, i, j, W, hold.q, s, sdf));
    for (const v of handPads().palm) d = Math.min(d, sdf(side(v, s).applyQuaternion(hold.q).add(W)).d);
    return -d;
  };
  const st = mix(k);
  return { state: st, deep: deep(st) };
}
