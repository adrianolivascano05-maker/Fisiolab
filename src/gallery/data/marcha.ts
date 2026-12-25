import type { BodyPose, Step } from "../figure";

/**
 * La marcha para el guion de una figura: contacto del talón, apoyo medio con la otra pierna pasando, y lo mismo del
 * otro lado, sin paradas entre un gesto y el siguiente. El paciente anda sin avanzar por la pantalla.
 * `lean`: tronco inclinado (cuesta arriba); `abd`: caderas separadas (base ancha); `size`: largo del paso.
 */
export function marcha(text: string, { cycles = 2, lean = 0, abd = 0, size = 1, dur = 0.32 }: { cycles?: number; lean?: number; abd?: number; size?: number; dur?: number } = {}): Step[] {
  const pose = (s: "r" | "l", mid: boolean): BodyPose => {
    const o = s === "r" ? "l" : "r";
    const [hs, ks, as, ho, ko, ao, arm] = mid ? [4, 8, 6, 24, 55, 0, 2] : [25, 5, 0, -12, 25, -10, 20];
    const leg = (h: number) => ({ flex: Math.round(h * size) + lean, ...(abd ? { abd } : {}) });
    return {
      trunk: { flex: lean },
      [`${s}_hip`]: leg(hs!),
      [`${s}_knee`]: { flex: ks! },
      [`${s}_ankle`]: { flex: as! },
      [`${o}_hip`]: leg(ho!),
      [`${o}_knee`]: { flex: ko! },
      [`${o}_ankle`]: { flex: ao! },
      [`${s}_shoulder`]: { flex: Math.round(-arm! * size) },
      [`${o}_shoulder`]: { flex: Math.round(arm! * size) },
      r_elbow: { flex: 20 },
      l_elbow: { flex: 20 },
    };
  };
  const one = [pose("r", false), pose("r", true), pose("l", false), pose("l", true)];
  return Array.from({ length: cycles * 4 + 1 }, (_, i) => ({ to: one[i % 4]!, by: "patient" as const, dur, hold: 0, path: false as const, flow: true as const, text }));
}
