// Maniquí 3D con cuerpo humano de verdad (malla de MakeHuman, CC0) que se mueve con el mismo esqueleto que
// las figuras de siempre (rig.ts). Los ángulos del guion siguen siendo la única verdad: aquí solo cambia la forma.
// Un color por persona, siempre el mismo: verde de la marca, fisio; azul mate, paciente.
import { Bone, BoxGeometry, BufferAttribute, BufferGeometry, DetachedBindMode, Group, Matrix4, Mesh, MeshStandardMaterial, Object3D, Quaternion, Skeleton, SkinnedMesh, Vector3 } from "three";
import { DEPRESSOR, DIM, fingerBends, forearmTwist, HAND_REST_CURL, JAW_PIVOT, spineAt, type HandState, type Pose3, type Side } from "./rig";
import type { Look } from "./person";
import url from "./mannequin/mannequin.bin?url";

/** Colores fijos de cada papel y de la sala: todos mates y separados entre sí también en claridad. */
export const ROLE_COLORS: Record<Look, string> = { examiner: "#1F6B4F", patient: "#7F9DB3" };
export const ROOM = { bg: "#eef0ec", floor: "#e1e4de", table: "#d8d0c0", tableSide: "#a39b8b", tableLeg: "#6d675c" };

type Meta = { bones: string[]; spine: number[]; /** Articulaciones de cada dedo (índice a meñique y pulgar) en la mano izquierda, de la base a la punta (cm). */ hand: number[][][]; lo: number[]; step: number[]; verts: number; tris: number; inv: number[][] };
type Data = { meta: Meta; geometry: BufferGeometry };

let data: Data | null = null;
let loading: Promise<void> | null = null;
/** Descarga el maniquí (una vez). Hay que esperarla antes de montar una escena con el aspecto «mannequin». */
export function loadMannequin(): Promise<void> {
  loading ??= fetch(url)
    .then((r) => {
      if (!r.ok) throw new Error(`Maniquí 3D: ${r.status}`);
      return new Response(r.body!.pipeThrough(new DecompressionStream("gzip"))).arrayBuffer();
    })
    .then((buf) => {
      const n = new DataView(buf).getUint32(0, true);
      const meta = JSON.parse(new TextDecoder().decode(new Uint8Array(buf, 4, n))) as Meta;
      data = { meta, geometry: decode(meta, new Uint8Array(buf, 4 + n)) };
    })
    .catch((e: unknown) => {
      loading = null;
      throw e;
    });
  return loading;
}

/** Aspecto con el que se montan las figuras: el maniquí o, si no se puede descargar, el de siempre. */
export async function figureStyle(): Promise<"mannequin" | "clean"> {
  try {
    await loadMannequin();
    return "mannequin";
  } catch (e) {
    console.warn("No se pudo descargar el maniquí 3D: se enseña la figura de siempre.", e);
    return "clean";
  }
}

/**
 * El archivo trae medio cuerpo (el otro es su espejo) y cada dato como diferencia con el anterior, para que pese
 * lo mínimo (ver tools/mannequin). Aquí se rehace el cuerpo entero.
 */
function decode(p: Meta, b: Uint8Array): BufferGeometry {
  const { verts: n, tris } = p;
  let at = 0;
  const u8 = (len: number) => b.subarray(at, (at += len));
  const u16 = (len: number) => {
    const lo = u8(len);
    const hi = u8(len);
    return (i: number) => lo[i]! | (hi[i]! << 8);
  };
  const d = [u16(n), u16(n), u16(n)];
  const back = u16(n);
  const ix = u16(tris * 3);
  const si = [u8(n), u8(n), u8(n), u8(n)];
  const sw = [u8(n), u8(n), u8(n)];
  const q = new Int32Array(n * 3);
  // Los del plano medio (x = 0) son comunes a los dos lados; los demás tienen su pareja al final.
  const twin = new Uint16Array(n);
  let total = n;
  for (let i = 0; i < n; i++) {
    const o = i - back(i);
    for (let k = 0; k < 3; k++) {
      const z = d[k]!(i);
      q[i * 3 + k] = (z & 1 ? -(z + 1) / 2 : z / 2) + (o === i ? 0 : q[o * 3 + k]!);
    }
    twin[i] = q[i * 3] === 0 ? i : total++;
  }
  const other = p.bones.map((name) => p.bones.indexOf(name.replace(/^[rl]_/, (s) => (s === "r_" ? "l_" : "r_"))));
  const pos = new Float32Array(total * 3);
  const bone = new Uint8Array(total * 4);
  const w = new Uint8Array(total * 4);
  for (let i = 0; i < n; i++) {
    for (const j of twin[i] === i ? [i] : [i, twin[i]!]) {
      for (let k = 0; k < 3; k++) pos[j * 3 + k] = (p.lo[k]! + q[i * 3 + k]! * p.step[k]!) * (k === 0 && j !== i ? -1 : 1);
      let left = 255;
      for (let k = 3; k >= 0; k--) {
        bone[j * 4 + k] = j === i ? si[k]![i]! : other[si[k]![i]!]!;
        const x = k === 0 ? left : Math.round((sw[k - 1]![i]! * 255) / 63);
        w[j * 4 + k] = x;
        left -= x;
      }
    }
  }
  const index = new Uint16Array(tris * 6);
  for (let i = 0, fresh = 0; i < tris * 3; i++) {
    const v = fresh - ix(i);
    if (v === fresh) fresh++;
    index[i] = v;
    // En el espejo, el triángulo se recorre al revés.
    index[tris * 3 + i + [0, 1, -1][i % 3]!] = twin[v]!;
  }
  const g = new BufferGeometry();
  g.setAttribute("position", new BufferAttribute(pos, 3));
  g.setAttribute("skinIndex", new BufferAttribute(bone, 4));
  g.setAttribute("skinWeight", new BufferAttribute(w, 4, true));
  g.setIndex(new BufferAttribute(index, 1));
  g.computeVertexNormals();
  return g;
}

const X = new Vector3(1, 0, 0);
const Y = new Vector3(0, 1, 0);
const Z = new Vector3(0, 0, 1);
const ONE = new Vector3(1, 1, 1);
const qa = (a: Vector3, r: number) => new Quaternion().setFromAxisAngle(a, r);
const rad = (d: number) => (d * Math.PI) / 180;
/** Parte de un giro que va alrededor del eje Y (el del segmento). */
const twistY = (q: Quaternion) => 2 * Math.atan2(q.y, q.w);

/** Separación de los brazos en la postura en que se guarda el cuerpo (ARM en tools/mannequin). */
const ARM_REST = 22;

export class MannequinPerson {
  readonly group = new Group();
  readonly parts = new Map<Object3D, string>();
  private readonly mat: MeshStandardMaterial;
  private readonly bones: Bone[];
  private readonly ix = new Map<string, number>();
  private stick: Mesh | null = null;
  private readonly skeleton: Skeleton;
  private readonly meta: Meta;

  constructor(readonly look: Look) {
    if (!data) throw new Error("Falta cargar el maniquí 3D (loadMannequin)");
    this.meta = data.meta;
    this.bones = this.meta.bones.map((n, i) => {
      this.ix.set(n, i);
      const b = new Bone();
      b.matrixAutoUpdate = b.matrixWorldAutoUpdate = false;
      return b;
    });
    this.skeleton = new Skeleton(
      this.bones,
      this.meta.inv.map((m) => new Matrix4().fromArray(m)),
    );
    this.mat = new MeshStandardMaterial({ color: ROLE_COLORS[look], roughness: 0.62 });
    const m = new SkinnedMesh(data.geometry.clone(), this.mat);
    m.bindMode = DetachedBindMode;
    m.bind(this.skeleton, new Matrix4());
    m.frustumCulled = false;
    m.castShadow = m.receiveShadow = true;
    this.group.add(m);
    this.parts.set(m, "body");
  }

  materials(): MeshStandardMaterial[] {
    return [this.mat];
  }

  boneName(i: number): string {
    return this.meta.bones[i]!;
  }

  /** Del cuerpo en reposo al marco del hueso. */
  inverse(i: number): Matrix4 {
    return new Matrix4().fromArray(this.meta.inv[i]!);
  }

  /** Punto de un hueso (cm en su marco), en la escena. */
  at(name: string, y = 0, z = 0): Vector3 {
    return new Vector3(0, y, z).applyMatrix4(this.bones[this.boneIndex(name)]!.matrixWorld);
  }

  boneIndex(name: string): number {
    return this.ix.get(name) ?? -1;
  }

  private set(name: string, p: Vector3, q: Quaternion, s = ONE) {
    this.bones[this.ix.get(name)!]!.matrixWorld.compose(p, q, s);
  }

  apply(pose: Pose3, breath = 0) {
    this.meta.spine.forEach((y, i) => {
      const f = spineAt(pose, y);
      // Respiración: el pecho y el abdomen se llenan un poco hacia delante.
      const k = [0, 0.012, 0.022, 0.018, 0.022, 0.02, 0.008][i] ?? 0;
      this.set(`sp${i}`, f.p, f.q, new Vector3(1 + k * 0.3 * breath, 1, 1 + k * breath));
    });
    this.set("nk", new Vector3(0, 0, 2).applyQuaternion(pose.trunkQ).add(pose.neck.p), pose.trunkQ.clone().slerp(pose.neck.q, 0.6));
    this.set("hd", pose.head.p, pose.head.q);
    if (this.stick) {
      const { inner, outer } = DEPRESSOR;
      this.stick.position.copy(inner).lerp(outer, 0.5).applyQuaternion(pose.head.q).add(pose.head.p);
      this.stick.quaternion.copy(pose.head.q).multiply(new Quaternion().setFromUnitVectors(new Vector3(0, 0, 1), outer.clone().sub(inner).normalize()));
    }
    // La mandíbula gira en la articulación, por delante del oído: la boca se abre de verdad.
    const open = qa(X, rad(pose.jaw));
    const hinge = new Vector3(0, JAW_PIVOT.y, JAW_PIVOT.z);
    // Al abrir, el cóndilo además se desliza hacia delante.
    const glide = new Vector3(0, -0.01 * pose.jaw, 0.045 * pose.jaw);
    this.set("jw", hinge.clone().sub(hinge.clone().applyQuaternion(open)).add(glide).applyQuaternion(pose.head.q).add(pose.head.p), pose.head.q.clone().multiply(open));
    const chest = spineAt(pose, DIM.shoulderY);
    for (const s of ["r", "l"] as const) {
      this.set(`${s}_cl`, chest.p.clone().addScaledVector(pose.girdle[s], 0.5), pose.trunkQ);
      // Escápula y deltoides: acompañan al brazo la mitad del giro, para que el hombro no pierda volumen al elevarlo.
      const ua = pose.seg[`${s}_upperarm`];
      const d = new Vector3(0, -1, 0).applyQuaternion(ua.q).applyQuaternion(pose.trunkQ.clone().invert());
      const half = new Quaternion().slerp(new Quaternion().setFromUnitVectors(new Vector3((s === "l" ? 1 : -1) * Math.sin(rad(ARM_REST)), -Math.cos(rad(ARM_REST)), 0), d), 0.5);
      this.set(`${s}_sc`, ua.p, pose.trunkQ.clone().multiply(half));
      this.limb(pose, s, "ua", pose.seg[`${s}_upperarm`], pose.trunkQ);
      const fa = pose.seg[`${s}_forearm`];
      [0.1, 0.55, 1].forEach((t, i) => this.set(`${s}_fa${i}`, fa.p, fa.q.clone().multiply(qa(Y, rad(forearmTwist(pose, s, t) * (i === 0 ? 0 : 1))))));
      const h = pose.seg[`${s}_hand`];
      this.set(`${s}_ha`, h.p, h.q);
      this.fingers(h, s, pose.hands?.[s] ?? { curl: HAND_REST_CURL, grip: "rest" });
      this.limb(pose, s, "th", pose.seg[`${s}_thigh`], pose.pelvisQ);
      const sh = pose.seg[`${s}_shank`];
      this.set(`${s}_sh0`, sh.p, sh.q);
      const ft = pose.seg[`${s}_foot`];
      this.set(`${s}_ft`, ft.p, ft.q);
    }
    this.group.updateMatrixWorld(true);
  }

  /** Brazo o muslo: arriba solo sigue la mitad de la rotación sobre su eje (la piel del hombro y la ingle no gira entera). */
  private limb(_pose: Pose3, s: Side, k: "ua" | "th", f: { p: Vector3; q: Quaternion }, parent: Quaternion) {
    const rel = parent.clone().invert().multiply(f.q);
    const t = twistY(rel);
    const tw = Math.atan2(Math.sin(t), Math.cos(t));
    this.set(`${s}_${k}0`, f.p, f.q.clone().multiply(qa(Y, -0.5 * tw)));
    this.set(`${s}_${k}1`, f.p, f.q);
  }

  private fingers(h: { p: Vector3; q: Quaternion }, s: Side, st: HandState) {
    handBones(st, s).forEach((f, i) => f.forEach((b, k) => this.set(`${s}_f${i}${k}`, b.p.applyQuaternion(h.q).add(h.p), h.q.clone().multiply(b.q))));
  }

  /** Espátula de madera entre los dientes: va con la cabeza. */
  addDepressor() {
    const { inner, outer } = DEPRESSOR;
    const dir = outer.clone().sub(inner);
    this.stick = new Mesh(new BoxGeometry(1.8, 0.22, dir.length()), new MeshStandardMaterial({ color: "#e2c48f", roughness: 0.8 }));
    this.stick.castShadow = true;
    this.group.add(this.stick);
    this.parts.set(this.stick, "head");
  }

  meshes(): Mesh[] {
    return [...this.parts.keys()].filter((o): o is Mesh => o instanceof Mesh);
  }

  dispose() {
    this.group.traverse((o) => {
      if (o instanceof Mesh) o.geometry.dispose();
    });
    this.mat.dispose();
    this.skeleton.dispose();
  }
}

// ---------- La mano: huesos rígidos que solo giran en sus articulaciones ----------

/** Rango de cada articulación (grados; negativo, extensión): nudillo, interfalángica proximal y distal. */
export const FINGER_RANGE: [number, number][] = [
  [-22, 88],
  [0, 105],
  [0, 70],
];
/**
 * Pulgar, contado desde el reposo (que ya queda unos 40° por delante de la palma): oposición (negativa, de vuelta al
 * plano de la palma), aducción (hacia el índice; negativa, abierto) y flexión de sus dos articulaciones.
 */
export const THUMB_RANGE = { opp: [-40, 40], add: [-15, 38], mcp: [-5, 55], ip: [-12, 78] } as const;
const THUMB_BASE: Record<HandState["grip"], { opp: number; add: number; flex: number }> = {
  rest: { opp: 14, add: 14, flex: 22 },
  press: { opp: -14, add: 10, flex: 6 },
  grasp: { opp: 34, add: 6, flex: 30 },
  tips: { opp: 38, add: 20, flex: 30 },
};
const lim = (x: number, [a, b]: readonly [number, number]) => Math.min(b, Math.max(a, x));

/** Ángulos de cada dedo [nudillo, proximal, distal] de una mano. */
export function fingerJoints(st: HandState): [number, number, number][] {
  return st.joints ?? fingerBends(st).map((b) => [0.34 * b, 0.42 * b, 0.24 * b]);
}

type HandRest = { p: Vector3; q: Quaternion; len: number; flex: number; splay: number }[][];
let REST: HandRest | null = null;
/** La mano en reposo: base, orientación y largo de cada falange, y cuánto están ya dobladas. */
function handRest(): HandRest {
  if (REST) return REST;
  if (!data) throw new Error("Falta cargar el maniquí 3D (loadMannequin)");
  REST = data.meta.hand.map((j, i) => {
    const P = j.map((v) => new Vector3(...(v as [number, number, number])));
    const d = [0, 1, 2].map((k) => P[k + 1]!.clone().sub(P[k]!));
    const x = i < 4 ? new Vector3(1, 0, 0) : d[0]!.clone().negate().cross(d[2]!).normalize();
    return d.map((v, k) => {
      const y = v.clone().normalize().negate();
      const xx = x.clone().addScaledVector(y, -x.dot(y)).normalize();
      const q = new Quaternion().setFromRotationMatrix(new Matrix4().makeBasis(xx, y, new Vector3().crossVectors(xx, y)));
      const prev = k ? d[k - 1]!.clone().normalize() : new Vector3(0, -1, 0);
      const flat = (u: Vector3) => u.clone().addScaledVector(xx, -u.dot(xx)).normalize();
      const [a, b] = [flat(prev), flat(v)];
      return { p: P[k]!, q, len: v.length(), flex: (Math.atan2(new Vector3().crossVectors(b, a).dot(xx), a.dot(b)) * 180) / Math.PI, splay: (Math.atan2(v.x, -v.y) * 180) / Math.PI };
    });
  });
  return REST;
}

/** Huesos de los dedos respecto a la mano. Las falanges no cambian de largo ni de grosor. */
export function handBones(st: HandState, s: Side): { p: Vector3; q: Quaternion }[][] {
  const out = handRest().map((bones, i) => {
    const turn = new Quaternion();
    let ang: number[];
    if (i < 4) {
      ang = fingerJoints(st)[i]!.map((a, k) => lim(a, FINGER_RANGE[k]!));
      // Al doblar el nudillo los dedos se juntan; estirados quedan un poco separados.
      const keep = 0.24 - 0.4 * lim((ang[0]! + 0.4 * ang[1]!) / 110, [0, 1]);
      turn.copy(qa(Z, rad(bones[0]!.splay * (keep - 1))));
    } else {
      const g = THUMB_BASE[st.thumbAt ?? st.grip];
      const v = st.thumb ?? g.flex;
      const opp = lim(st.opp ?? g.opp, THUMB_RANGE.opp);
      turn.copy(qa(Y, rad(-opp))).multiply(qa(Z, rad(-lim(st.add ?? g.add, THUMB_RANGE.add))));
      ang = [0, lim(0.45 * v, THUMB_RANGE.mcp), lim(0.55 * v, THUMB_RANGE.ip)];
    }
    const p = bones[0]!.p.clone();
    let q = turn;
    return bones.map((b, k) => {
      const rel = k ? bones[k - 1]!.q.clone().invert().multiply(b.q) : b.q.clone();
      const base = i === 4 && k === 0 ? 0 : i === 4 ? 0 : b.flex;
      q = q.clone().multiply(rel).multiply(qa(X, -rad(ang[k]! - base)));
      const at = p.clone();
      p.add(new Vector3(0, -b.len, 0).applyQuaternion(q));
      return { p: at, q };
    });
  });
  if (s === "r")
    for (const f of out)
      for (const b of f) {
        b.p.x *= -1;
        b.q.set(b.q.x, -b.q.y, -b.q.z, b.q.w);
      }
  return out;
}
