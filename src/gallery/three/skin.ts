// Distancia a la piel DE VERDAD del maniquí (la malla colocada en esa postura), no al cuerpo aproximado de
// collide.ts. Es más lenta: se usa al preparar los vídeos de los tests, para que la palma y cada dedo se apoyen
// justo en la piel, ni dentro ni separados.
import { SkinnedMesh, Triangle, Vector3 } from "three";
import type { BodySDF } from "./collide";
import { MannequinPerson } from "./mannequin";
import type { Pose3 } from "./rig";

const CELL = 2;
const cell = (x: number, y: number, z: number) => ((x + 512) << 20) | ((y + 512) << 10) | (z + 512);

/** Prepara la medida (una por escena): `skin(pose)` da la distancia a la piel en esa postura (negativa, dentro). */
export function skinOf(): (pose: Pose3) => BodySDF {
  const body = new MannequinPerson("patient");
  const mesh = body.meshes().find((m): m is SkinnedMesh => m instanceof SkinnedMesh)!;
  const g = mesh.geometry;
  const n = g.attributes.position!.count;
  const index = g.index!.array;
  const si = g.attributes.skinIndex!.array;
  const sw = g.attributes.skinWeight!.array;
  const part = Array.from({ length: n }, (_, i) => {
    let k = 0;
    for (let j = 1; j < 4; j++) if (sw[i * 4 + j]! > sw[i * 4 + k]!) k = j;
    return partOf(body.boneName(si[i * 4 + k]!));
  });
  const around: number[][] = Array.from({ length: n }, () => []);
  for (let t = 0; t < index.length; t += 3) for (let k = 0; k < 3; k++) around[index[t + k]!]!.push(t);
  let last: { pose: Pose3; sdf: BodySDF } | null = null;
  return (pose) => {
    if (last?.pose === pose) return last.sdf;
    body.apply(pose);
    mesh.skeleton.update();
    const P = Array.from({ length: n }, (_, i) => mesh.applyBoneTransform(i, new Vector3().fromBufferAttribute(g.attributes.position as never, i)));
    const N = P.map(() => new Vector3());
    const a = new Vector3();
    const b = new Vector3();
    for (let t = 0; t < index.length; t += 3) {
      const [i, j, k] = [index[t]!, index[t + 1]!, index[t + 2]!];
      a.copy(P[j]!).sub(P[i]!).cross(b.copy(P[k]!).sub(P[i]!));
      N[i]!.add(a);
      N[j]!.add(a);
      N[k]!.add(a);
    }
    for (const v of N) v.normalize();
    const grid = new Map<number, number[]>();
    P.forEach((p, i) => {
      const c = cell(Math.floor(p.x / CELL), Math.floor(p.y / CELL), Math.floor(p.z / CELL));
      const l = grid.get(c);
      if (l) l.push(i);
      else grid.set(c, [i]);
    });
    const tri = new Triangle();
    const q = new Vector3();
    const sdf: BodySDF = (p, skip) => {
      const [cx, cy, cz] = [Math.floor(p.x / CELL), Math.floor(p.y / CELL), Math.floor(p.z / CELL)];
      let near = -1;
      let best = Infinity;
      // Capas de casillas alrededor, hasta que ya no pueda haber nada más cerca.
      for (let R = 0; R <= 6 && (near < 0 || (R - 1) * CELL < Math.sqrt(best)); R++)
        for (let x = -R; x <= R; x++)
          for (let y = -R; y <= R; y++)
            for (let z = -R; z <= R; z += Math.abs(x) === R || Math.abs(y) === R ? 1 : Math.max(1, 2 * R))
              for (const i of grid.get(cell(cx + x, cy + y, cz + z)) ?? []) {
                const d = P[i]!.distanceToSquared(p);
                if (d < best && !skip?.(part[i]!)) [best, near] = [d, i];
              }
      if (near < 0) return { d: 12, part: "" };
      let d2 = Infinity;
      const at = new Vector3();
      for (const t of around[near]!) {
        tri.set(P[index[t]!]!, P[index[t + 1]!]!, P[index[t + 2]!]!).closestPointToPoint(p, q);
        const e = q.distanceToSquared(p);
        if (e < d2) {
          d2 = e;
          at.copy(q);
        }
      }
      return { d: Math.sqrt(d2) * (q.copy(p).sub(at).dot(N[near]!) < 0 ? -1 : 1), part: part[near]! };
    };
    last = { pose, sdf };
    return sdf;
  };
}

/** Nombre de la parte (el de collide.ts) a la que pertenece un hueso del maniquí. */
function partOf(bone: string): string {
  if (bone.startsWith("sp") || bone === "nk" || bone === "hd" || bone === "jw") return bone === "nk" ? "neck" : bone.startsWith("sp") ? "torso" : "head";
  const [s, k] = bone.split("_") as [string, string];
  if (k === "cl" || k === "sc") return "torso";
  return `${s}_${k.startsWith("ua") ? "upperarm" : k.startsWith("fa") ? "forearm" : k.startsWith("th") ? "thigh" : k.startsWith("sh") ? "shank" : k === "ft" ? "foot" : "hand"}`;
}
