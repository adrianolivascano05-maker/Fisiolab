// Figuras de los tests nuevos de la revisión (src/gallery/evidencia): se enlazan por su id («new_014»). Los guiones salen
// de la propuesta de Antigravity (`animacion` del maestro v1.5.1); los grados sin fuente van en `supuestos` y su ficha
// los enseña. Pendientes de que los revise un fisioterapeuta.
import type { BodyPose, FigureSpec } from "../figure";
import type { Drawn } from "./figuras";
import { marcha } from "./marcha";

const GRADOS = "Los grados son un supuesto del dibujo: la fuente del test no los da.";

/** La persona abraza la rodilla izquierda contra el pecho (la misma postura que en el test de Thomas). */
const ABRAZO: BodyPose = { l_hip: { flex: 120 }, l_knee: { flex: 130 }, l_shoulder: { flex: 30, abd: 30, rot: 60 }, r_shoulder: { flex: 38, abd: 0, rot: 60 }, l_elbow: { flex: 60, pron: 60 }, r_elbow: { flex: 50, pron: 60 } };

/** Antebrazo derecho por delante, con el codo a 90°, para los tests de la mano (`pron`: giro del antebrazo). */
const MESA = (pron: number): BodyPose => ({ r_shoulder: { flex: 20, abd: 10, rot: 0 }, r_elbow: { flex: 90, pron }, r_wrist: { flex: 0, abd: 0 } });

/** De pie, inclinado sobre el borde de una camilla: codos estirados (0) o a 40° (1). Las manos no se mueven del borde. */
const TABLERO = (m: 0 | 1): BodyPose => {
  const [lean, sh, el, wr] = m ? [20, 32, 40, -45] : [14, 45, 5, -35];
  const arm = { shoulder: { flex: sh, abd: 6, rot: 0 }, elbow: { flex: el, pron: -80 }, wrist: { flex: wr } };
  return { pelvis: { flex: lean }, r_ankle: { flex: lean }, l_ankle: { flex: lean }, r_shoulder: arm.shoulder, l_shoulder: arm.shoulder, r_elbow: arm.elbow, l_elbow: arm.elbow, r_wrist: arm.wrist, l_wrist: arm.wrist };
};

/** Puente lateral sobre el lado derecho: lo que no cambia (antebrazo apoyado, piernas rectas y la mano libre en el hombro contrario). */
const PUENTE: BodyPose = { neck: { lat: 0 }, r_elbow: { flex: 90, pron: 80 }, r_hip: { flex: 0, abd: 2 }, r_knee: { flex: 0 }, l_hip: { flex: 8 }, l_knee: { flex: 0 }, l_shoulder: { flex: 60, abd: -25 }, l_elbow: { flex: 125 } };

const hombro: Record<string, [string, FigureSpec]> = {
  new_014: ["Rent Test", {
    view: "front", posture: "sitting", side: "r",
    hands: ["r_shoulder", "r_elbow"],
    grips: [{ kind: "tips", face: "anterior" }, { kind: "grasp", face: "lateral" }],
    pain: ["r_shoulder"],
    place: { from: "behind" },
    script: {
      start: { r_shoulder: { flex: 0, abd: 30, rot: 0 }, r_elbow: { flex: 90, pron: 0 } },
      steps: [
        { by: "examiner", dur: 0.8, hold: 0.8, marks: [{ kind: "push", at: "r_shoulder", dir: "posterior", label: "Palpa el troquíter" }], text: "Palpa justo por delante y por fuera del borde del acromion." },
        { to: { r_shoulder: { flex: -20 } }, by: "examiner", dur: 1.4, hold: 0.4, text: "Sin dejar de palpar, lleva el brazo a extensión." },
        { to: { r_shoulder: { rot: 12 } }, by: "examiner", dur: 1.2, hold: 0.3, text: "Gira el brazo hacia dentro…" },
        { to: { r_shoulder: { rot: -30 } }, by: "examiner", dur: 1.6, hold: 1, text: "…y hacia fuera, buscando un surco o un punto de dolor." },
      ],
    },
    text: { setup: "Paciente sentado con el brazo derecho relajado y el codo a 90°. El examinador, detrás: una mano palpa por delante del acromion y la otra guía el codo.", look: "Se busca un surco o hueco en el tendón, o dolor en ese punto." },
    supuestos: [GRADOS],
  }],
  new_015: ["Belly-off Sign", {
    view: "front", posture: "standing", side: "r",
    hands: ["r_wrist", "r_elbow"],
    grips: [{ kind: "press", face: "anterior" }, { kind: "grasp", face: "lateral" }],
    pain: [],
    place: { stance: "stand", from: "side" },
    camera: { from: [0.35, 0.15, 1] },
    script: {
      start: { r_shoulder: { flex: 27, abd: 28, rot: 90 }, r_elbow: { flex: 102 } },
      steps: [
        { by: "examiner", dur: 0.8, hold: 1.2, marks: [{ kind: "push", at: "r_wrist", dir: "posterior", label: "Palma en el abdomen" }], text: "Coloca la palma en el abdomen, con la muñeca recta y el codo hacia delante, y pide que la mantenga." },
        { to: { r_shoulder: { rot: 72 } }, dur: 1, hold: 1.6, release: [0], label: "La mano se despega", text: "Suelta la mano sin soltar el codo: si no puede mantenerla, se separa del abdomen." },
      ],
    },
    text: { setup: "Paciente de pie con la palma derecha en el abdomen. El examinador sostiene el codo por delante del cuerpo y la mano contra el abdomen.", look: "Positivo si, al soltar, la mano se despega del abdomen." },
    supuestos: ["Se enseña un positivo: la mano se separa 18° de rotación.", GRADOS],
  }],
  new_016: ["Lateral Jobe Test", {
    view: "front", posture: "standing", side: "both",
    hands: ["l_upperarm@0.85", "r_upperarm@0.85"],
    grips: [{ kind: "press", face: "cranial" }, { kind: "press", face: "cranial" }],
    pain: ["r_shoulder"],
    script: {
      start: { r_shoulder: { flex: 0, abd: 90, rot: 80 }, l_shoulder: { flex: 0, abd: 90, rot: 80 }, r_elbow: { flex: 90, pron: 0 }, l_elbow: { flex: 90, pron: 0 } },
      steps: [{ by: "patient", dur: 0.8, hold: 1.8, marks: [{ kind: "push", at: "r_upperarm@0.85", dir: "caudal", label: "Empuja hacia abajo" }, { kind: "push", at: "l_upperarm@0.85", dir: "caudal", label: "" }], text: "Empuja los dos brazos hacia abajo mientras el paciente aguanta, y compara los dos lados." }],
    },
    text: { setup: "Paciente de pie con los hombros a 90° de abducción, los codos a 90° y las manos hacia abajo. El examinador, delante, con una mano sobre cada brazo.", look: "Positivo si aparece dolor o no puede aguantar el empuje." },
    supuestos: ["Rotación interna de 80° para que las manos miren al suelo.", "Se marca el dolor en el hombro derecho."],
  }],
  new_017: ["Dynamic Labral Shear Test", {
    view: "front", posture: "sitting", side: "r",
    hands: ["r_wrist", "r_upperarm@0.14"],
    grips: [{ kind: "grasp", face: "lateral", stick: true }, { kind: "press", face: "posterior" }],
    pain: ["r_shoulder"],
    place: { from: "behind" },
    script: {
      start: { r_shoulder: { flex: 0, abd: 120, rot: -75 }, r_elbow: { flex: 90, pron: 0 } },
      steps: [
        { by: "examiner", dur: 0.8, hold: 0.5, marks: [{ kind: "push", at: "r_upperarm@0.14", dir: "anterior", label: "Empuje hacia delante" }], text: "Con el brazo arriba y en rotación externa, empuja la cabeza del húmero hacia delante." },
        { to: { r_shoulder: { abd: 60 } }, by: "examiner", dur: 2.4, hold: 0.8, pain: true, label: "Baja hasta 60°", marks: [{ kind: "push", at: "r_upperarm@0.14", dir: "anterior", label: "Mantén el empuje" }], text: "Sin dejar de empujar, baja el brazo de 120° a 60°." },
      ],
    },
    text: { setup: "Paciente sentado con el brazo derecho a 120° de abducción, rotación externa y codo a 90°. El examinador, detrás.", look: "Positivo si reproduce el dolor o un chasquido doloroso durante la bajada." },
    supuestos: ["Rotación externa de 75° y movimiento dibujado en el plano frontal (el guion dice plano escapular).", GRADOS],
  }],
  new_018: ["Shoulder Shrug Sign", {
    view: "front", posture: "standing", side: "both",
    script: {
      start: { r_shoulder: { flex: 0, abd: 8, rot: 0 }, l_shoulder: { flex: 0, abd: 8, rot: 0 }, r_elbow: { flex: 5 }, l_elbow: { flex: 5 } },
      steps: [{ to: { r_shoulder: { abd: 90 }, l_shoulder: { abd: 90 } }, by: "patient", dur: 2.2, hold: 1.6, label: "Separa los brazos a 90°", text: "Pide que separe los dos brazos hasta 90° y mira por detrás si sube toda la escápula." }],
    },
    camera: { from: [0.25, 0.1, -1] },
    text: { setup: "Paciente de pie, de espaldas al examinador, con los brazos relajados.", look: "Positivo si no llega a 90° sin levantar toda la escápula (se encoge de hombros)." },
    supuestos: ["Se dibuja solo el movimiento que se pide: el encogimiento del hombro no se ve en el dibujo."],
  }],
  new_019: ["Scapular Assistance Test", {
    view: "front", posture: "standing", side: "r",
    hands: ["r_scapula", "r_shoulder"],
    grips: [{ kind: "press", face: "posterior" }, { kind: "press", face: "cranial" }],
    pain: ["r_shoulder"],
    place: { stance: "stand", from: "behind" },
    script: {
      start: { r_shoulder: { flex: 25, abd: 8, rot: 0 }, r_elbow: { flex: 5 } },
      steps: [{ to: { r_shoulder: { flex: 120, abd: 30 } }, by: "patient", dur: 2.4, hold: 1.4, marks: [{ kind: "push", at: "r_scapula", dir: "anterior", label: "Acompaña la escápula" }], label: "Eleva el brazo", text: "Pide que eleve el brazo mientras acompañas la escápula hacia arriba y hacia fuera." }],
    },
    camera: { from: [-0.7, 0.15, -0.9] },
    text: { setup: "Paciente de pie. El examinador, detrás, con una mano en la escápula derecha y la otra en el borde superior del hombro.", look: "Se compara con la elevación sin ayuda: positivo si con la ayuda duele menos o sube más." },
    supuestos: ["Solo se dibuja la ayuda a la escápula (SAT); la recolocación (SRT) va en el texto.", GRADOS],
  }],
  new_020: ["Scapular Dyskinesis Test", {
    view: "front", posture: "standing", side: "both",
    script: {
      start: { r_shoulder: { flex: 5, abd: 5, rot: 0 }, l_shoulder: { flex: 5, abd: 5, rot: 0 }, r_elbow: { flex: 5 }, l_elbow: { flex: 5 } },
      steps: [
        { to: { r_shoulder: { flex: 160 }, l_shoulder: { flex: 160 } }, by: "patient", dur: 2.2, hold: 0.3, label: "Sube hacia delante", text: "Con una pesa ligera en cada mano, sube los brazos hacia delante…" },
        { to: { r_shoulder: { flex: 5 }, l_shoulder: { flex: 5 } }, by: "patient", dur: 2.2, hold: 0.4, label: "Baja despacio", text: "…y bájalos despacio mirando el borde interno y el ángulo inferior de las escápulas." },
        { to: { r_shoulder: { flex: 0, abd: 160 }, l_shoulder: { flex: 0, abd: 160 } }, by: "patient", dur: 2.2, hold: 0.3, label: "Sube hacia los lados", text: "Repite separando los brazos hacia los lados." },
      ],
    },
    camera: { from: [0.3, 0.1, -1] },
    text: { setup: "Paciente de pie, de espaldas al examinador, con una pesa ligera en cada mano.", look: "Se busca que una escápula se despegue o se mueva a destiempo respecto a la otra." },
    supuestos: ["No se dibujan las pesas ni el movimiento de las escápulas.", "Se dibuja una repetición de cada movimiento (el test pide cinco)."],
  }],
  new_021: ["Anterior Slide Test", {
    view: "front", posture: "standing", side: "r",
    hands: ["r_elbow", "r_shoulder"],
    grips: [{ kind: "press", face: "posterior" }, { kind: "press", face: "cranial" }],
    pain: ["r_shoulder"],
    place: { from: "behind" },
    script: {
      start: { r_shoulder: { flex: -12, abd: 45, rot: 45 }, r_elbow: { flex: 100, pron: 40 } },
      steps: [{ by: "examiner", dur: 0.8, hold: 1.8, pain: true, marks: [{ kind: "push", at: "r_elbow", dir: "cranial", label: "Empuja hacia arriba y delante" }], text: "Empuja desde el codo hacia arriba y hacia delante mientras el paciente aguanta." }],
    },
    text: { setup: "Paciente de pie con la mano derecha en la cadera. El examinador, detrás: una mano en el codo y la otra sobre el hombro.", look: "Positivo si reproduce el dolor o un chasquido en la parte de delante del hombro." },
    supuestos: [GRADOS],
  }],
  new_022: ["Bony Apprehension Test", {
    view: "front", posture: "supine", side: "r",
    hands: ["r_wrist", "r_elbow"],
    grips: [{ kind: "grasp", face: "anterior", stick: true }, { kind: "grasp", face: "posterior", stick: true }],
    pain: ["r_shoulder"],
    script: {
      start: { r_shoulder: { flex: 0, abd: 10, rot: 0 }, r_elbow: { flex: 90, pron: 0 } },
      steps: [
        { to: { r_shoulder: { abd: 45 } }, by: "examiner", dur: 1.6, hold: 0.4, text: "Separa el brazo solo hasta 45°." },
        { to: { r_shoulder: { rot: -45 } }, by: "examiner", dur: 2, hold: 1.2, pain: true, text: "Gíralo despacio hacia fuera hasta 45°, mirando la cara del paciente." },
      ],
    },
    text: { setup: "Paciente en supino con el hombro derecho en el borde de la camilla y el codo a 90°. El examinador sujeta la muñeca y el codo.", look: "Positivo si aparece aprensión (miedo a que se salga) con el brazo solo a 45°." },
    supuestos: ["La mano del examinador sujeta el codo (el guion la pone detrás del hombro, contra la camilla).", GRADOS],
  }],
  new_023: ["Gagey Hyperabduction Test", {
    view: "front", posture: "sitting", side: "r",
    hands: ["r_shoulder", "r_elbow"],
    grips: [{ kind: "press", face: "cranial" }, { kind: "grasp", face: "lateral", stick: true }],
    pain: [],
    place: { from: "behind" },
    script: {
      start: { r_shoulder: { flex: 0, abd: 15, rot: 0 }, r_elbow: { flex: 90, pron: 0 } },
      steps: [
        { by: "examiner", dur: 0.8, hold: 0.4, marks: [{ kind: "push", at: "r_shoulder", dir: "caudal", label: "Fija el hombro" }], text: "Fija el hombro hacia abajo para que la escápula no suba." },
        { to: { r_shoulder: { abd: 115 } }, by: "examiner", dur: 2.4, hold: 1.2, marks: [{ kind: "push", at: "r_shoulder", dir: "caudal", label: "Mantén la fijación" }], text: "Separa el brazo relajado hasta donde llegue sin que se mueva la escápula." },
      ],
    },
    text: { setup: "Paciente sentado con el brazo derecho relajado y el codo a 90°. El examinador, detrás.", look: "Se apunta el ángulo al que llega y se compara con el otro lado." },
    supuestos: ["El dibujo llega a 115°.", GRADOS],
  }],
  new_024: ["Distension Test", {
    view: "front", posture: "supine", side: "r",
    hands: ["r_wrist", "r_elbow"],
    grips: [{ kind: "grasp", face: "anterior", stick: true }, { kind: "grasp", face: "lateral", stick: true }],
    pain: ["r_shoulder"],
    script: {
      start: { r_shoulder: { flex: 0, abd: 8, rot: 0 }, r_elbow: { flex: 90, pron: 0 } },
      steps: [{ to: { r_shoulder: { rot: -55 } }, by: "examiner", dur: 2.4, hold: 1.4, text: "Con el codo pegado al cuerpo, lleva la mano hacia fuera despacio hasta el primer tope." }],
    },
    text: { setup: "Paciente en supino con el brazo derecho junto al cuerpo y el codo a 90°. El examinador sujeta la muñeca y el codo.", look: "Se nota el dolor y el tope al final del giro, y se compara con el otro lado." },
    supuestos: ["El dibujo se para a 55° de rotación externa.", GRADOS],
  }],
  new_025: ["Test de Tyler", {
    view: "front", posture: "sidelying", side: "r",
    hands: ["r_scapula", "r_elbow"],
    grips: [{ kind: "press", face: "lateral" }, { kind: "grasp", face: "posterior", stick: true }],
    pain: [],
    place: { from: "front" },
    script: {
      start: { r_shoulder: { flex: 90, abd: 70, rot: 0 }, r_elbow: { flex: 90, pron: 0 } },
      steps: [{ to: { r_shoulder: { abd: -20 } }, by: "examiner", dur: 2.6, hold: 1.4, label: "Deja bajar el brazo", text: "Con la escápula fija, deja bajar el brazo hacia la camilla hasta que se pare." }],
    },
    text: { setup: "Paciente tumbado sobre el lado izquierdo con el brazo derecho en alto y el codo a 90°. El examinador, delante, fija la escápula.", look: "Se mide la distancia del codo a la camilla y se compara con el otro lado." },
    supuestos: ["El brazo para 20° más allá de «justo delante» (el guion propone 30° sin fuente).", "No se dibuja la cinta métrica."],
  }],
  new_026: ["Olecranon-Manubrium Percussion Test", {
    view: "front", posture: "sitting", side: "r",
    hands: ["r_elbow", "trunk@0.88"],
    grips: [{ kind: "tips", face: "posterior" }, { kind: "tips", face: "anterior" }],
    pain: [],
    script: {
      start: { r_shoulder: { flex: 0, abd: 15, rot: 40 }, l_shoulder: { flex: 0, abd: 15, rot: 40 }, r_elbow: { flex: 90, pron: 0 }, l_elbow: { flex: 90, pron: 0 } },
      steps: [{ by: "examiner", dur: 0.8, hold: 2, marks: [{ kind: "push", at: "r_elbow", dir: "cranial", label: "Golpea el olécranon" }], text: "Con el estetoscopio sobre el esternón, golpea suavemente el olécranon y escucha. Repite en el otro codo." }],
    },
    text: { setup: "Paciente sentado con los dos codos a 90°. El examinador, delante, con una mano en el manubrio del esternón (ahí va el estetoscopio) y la otra en el codo.", look: "Anormal si en el lado lesionado el sonido es más apagado que en el otro." },
    supuestos: ["No se dibujan el estetoscopio ni el golpe repetido.", "Codos a 90° según la fuente (PMID 3364829); la separación de los brazos es un supuesto."],
  }],
};

const cadera: Record<string, [string, FigureSpec]> = {
  new_069: ["IROP (Internal Rotation Over Pressure)", {
    view: "side", posture: "supine", side: "r",
    hands: ["r_knee", "r_ankle"],
    grips: [{ kind: "press", face: "anterior" }, { kind: "grasp", face: "lateral" }],
    pain: ["r_hip"],
    script: {
      start: { r_hip: { flex: 90, abd: 0, rot: 0 }, r_knee: { flex: 90 } },
      steps: [
        { to: { r_hip: { rot: 32 } }, by: "examiner", dur: 1.6, hold: 0.4, text: "Gira la cadera hacia dentro (el pie va hacia fuera) hasta el tope natural." },
        { by: "examiner", dur: 0.8, hold: 1.2, pain: true, marks: [{ kind: "push", at: "r_knee", dir: "posterior", label: "Presión hacia la cadera" }], text: "Sin soltar el giro, empuja con suavidad desde la rodilla hacia la cadera." },
      ],
    },
    text: { setup: "Paciente en supino con la cadera y la rodilla derechas dobladas a 90°. El examinador, al lado derecho, con una mano en la rodilla y la otra en la pierna, cerca del tobillo.", look: "Positivo si reproduce su dolor en la ingle o en la parte de delante de la cadera." },
    supuestos: ["Rotación interna de 32°.", GRADOS],
  }],
  new_070: ["HEER Test", {
    view: "side", posture: "supine", side: "r",
    hands: ["r_thigh@0.75", "r_shank@0.8"],
    grips: [{ kind: "press", face: "anterior" }, { kind: "grasp", face: "medial" }],
    pain: ["r_hip"],
    script: {
      start: { ...ABRAZO, r_hip: { flex: 0, abd: 0, rot: 0 }, r_knee: { flex: 30 } },
      steps: [
        { to: { r_hip: { flex: -20 } }, by: "examiner", dur: 1.6, hold: 0.4, text: "Con la otra rodilla abrazada al pecho, deja bajar el muslo por debajo del borde de la camilla." },
        { to: { r_hip: { rot: -35 } }, by: "examiner", dur: 1.8, hold: 1.2, text: "Gira la cadera hacia fuera (el pie va hacia dentro) y pregunta por dolor o sensación de que se sale." },
      ],
    },
    text: { setup: "Paciente en supino con las nalgas en el extremo de la camilla: abraza la rodilla izquierda y la pierna derecha cuelga. El examinador, al lado derecho.", look: "Positivo si aparece dolor en la parte de delante de la cadera o sensación de inestabilidad." },
    supuestos: [GRADOS],
  }],
  new_071: ["Modified Bent-Knee Stretch Test", {
    view: "side", posture: "supine", side: "r",
    hands: ["r_thigh@0.6", "r_ankle"],
    grips: [{ kind: "press", face: "posterior" }, { kind: "grasp", face: "posterior", stick: true }],
    pain: ["r_thigh@0.05"],
    script: {
      start: { r_hip: { flex: 115, abd: 0, rot: 0 }, r_knee: { flex: 125 } },
      steps: [{ to: { r_knee: { flex: 45 } }, by: "examiner", dur: 0.9, hold: 1.6, label: "Extiende la rodilla rápido", text: "Con la cadera al máximo de flexión, extiende la rodilla de forma rápida y controlada." }],
    },
    text: { setup: "Paciente en supino con la cadera y la rodilla derechas dobladas al máximo y la otra pierna estirada. El examinador fija el muslo y sujeta el tobillo.", look: "Positivo si reproduce su dolor justo en el isquion, no un simple estiramiento del muslo." },
    supuestos: ["La rodilla se para a 45° de flexión: con la cadera tan doblada no llega a estirarse del todo (el guion propone 0°).", GRADOS],
  }],
  new_072: ["Bent-Knee Stretch Test", {
    view: "side", posture: "supine", side: "r",
    hands: ["r_thigh@0.8", "r_ankle"],
    grips: [{ kind: "press", face: "anterior" }, { kind: "grasp", face: "posterior", stick: true }],
    pain: ["r_thigh@0.05"],
    script: {
      start: { r_hip: { flex: 90, abd: 0, rot: 0 }, r_knee: { flex: 90 } },
      steps: [{ to: { r_knee: { flex: 20 } }, by: "examiner", dur: 2.6, hold: 1.4, label: "Extiende la rodilla despacio", text: "Sin mover el muslo, extiende la rodilla despacio hasta que note tensión o dolor." }],
    },
    text: { setup: "Paciente en supino con la cadera y la rodilla derechas a 90°. El examinador fija el muslo y sujeta el tobillo.", look: "Positivo si el dolor aparece o aumenta en el isquion." },
    supuestos: ["La rodilla se para a 20° de flexión, donde suele aparecer la tensión (el guion propone 0°).", GRADOS],
  }],
  new_073: ["Puranen-Orava Test", {
    view: "side", posture: "standing", side: "r", prop: "heelrest",
    pain: ["r_thigh@0.05"],
    script: {
      start: { r_hip: { flex: 80, abd: 0, rot: 0 }, r_knee: { flex: 0 }, r_ankle: { flex: 0 } },
      steps: [{ to: { trunk: { flex: 0 }, pelvis: { flex: 20 }, l_hip: { flex: 20 }, r_hip: { flex: 100 }, r_shoulder: { flex: 25 }, l_shoulder: { flex: 25 } }, by: "patient", dur: 2, hold: 1.6, path: false, text: "Con la espalda recta, inclina el tronco hacia delante desde la cadera." }],
    },
    text: { setup: "Paciente de pie con el talón derecho sobre un apoyo y la rodilla estirada.", look: "Positivo si reproduce el dolor localizado en el isquion." },
    supuestos: ["Pierna a 80° y tronco inclinado 20°.", GRADOS],
  }],
  new_074: ["Ischiofemoral Impingement (IFI) Test", {
    view: "side", posture: "sidelying", side: "r",
    hands: ["pelvis", "r_knee"],
    grips: [{ kind: "press", face: "lateral" }, { kind: "grasp", face: "medial" }],
    pain: ["r_thigh@0.05"],
    place: { from: "behind" },
    script: {
      start: { l_hip: { flex: 40 }, l_knee: { flex: 50 }, r_hip: { flex: 0, abd: 8, rot: 0 }, r_knee: { flex: 15 } },
      steps: [
        { to: { r_hip: { flex: -20 } }, by: "examiner", dur: 1.4, hold: 0.3, text: "Fija la pelvis y lleva la cadera hacia atrás (extensión)." },
        { to: { r_hip: { abd: -10 } }, by: "examiner", dur: 1.4, hold: 1.2, pain: true, text: "Sin perder la extensión, baja la pierna hacia la camilla (aducción)." },
        { to: { r_hip: { abd: 15 } }, by: "examiner", dur: 1.6, hold: 1, pain: false, text: "Repite con la pierna algo separada: el dolor debe bajar." },
      ],
    },
    text: { setup: "Paciente sobre el lado izquierdo, con la pierna de abajo doblada. El examinador, detrás, con una mano en la pelvis y la otra en la rodilla derecha.", look: "Positivo si el dolor profundo del glúteo aparece en extensión con aducción y se alivia al separar la pierna." },
    supuestos: ["Rotación neutra (el guion añade 30° de rotación externa como variante) y aducción de 10°.", "Los demás grados son del guion, que cita PMID 34993087."],
  }],
  new_075: ["Long-Stride Walking (LSW) Test", {
    view: "side", posture: "standing", side: "r",
    pain: ["r_hip"],
    script: {
      start: {},
      steps: [...marcha("Camina con zancadas muy largas: mira el final del apoyo, cuando la cadera va más atrás.", { size: 1.6, dur: 0.45 }), ...marcha("Repite con pasos cortos: el dolor debe bajar.", { size: 0.6, dur: 0.32, cycles: 1 })],
    },
    text: { setup: "Paciente de pie en un pasillo despejado. El examinador mira desde un lado.", look: "Positivo si el dolor profundo del glúteo aparece con la zancada larga y mejora con la corta." },
    supuestos: ["El dibujo camina en el sitio, sin avanzar.", GRADOS],
  }],
  new_076: ["Signo de Pace", {
    view: "front", posture: "sitting", side: "both",
    hands: ["l_knee", "r_knee"],
    grips: [{ kind: "press", face: "lateral" }, { kind: "press", face: "lateral" }],
    pain: ["r_hip"],
    place: { stance: "sit", from: "front" },
    script: {
      start: {},
      steps: [{ by: "patient", dur: 0.8, hold: 2, marks: [{ kind: "resist", at: "r_knee", dir: "lateral", label: "Separa las rodillas" }, { kind: "resist", at: "l_knee", dir: "lateral", label: "" }], text: "Pide que separe las rodillas mientras tú se lo impides unos segundos." }],
    },
    text: { setup: "Paciente sentado con las rodillas a 90°. El examinador, delante, con una mano por fuera de cada rodilla.", look: "Positivo si reproduce dolor profundo en el glúteo o hay menos fuerza en ese lado." },
    supuestos: ["Se marca el dolor en el lado derecho."],
  }],
  new_077: ["Signo de Drehmann", {
    view: "side", posture: "supine", side: "r",
    hands: ["r_knee", "r_ankle"],
    grips: [{ kind: "press", face: "anterior" }, { kind: "grasp", face: "posterior", stick: true }],
    pain: [],
    script: {
      start: { r_hip: { flex: 15, abd: 0, rot: 0 }, r_knee: { flex: 25 } },
      steps: [
        { to: { r_hip: { flex: 45, abd: 5, rot: -8 }, r_knee: { flex: 60 } }, by: "examiner", dur: 1.4, hold: 0, text: "Dobla la cadera y la rodilla con suavidad, sin guiar el giro." },
        { to: { r_hip: { flex: 85, abd: 25, rot: -40 }, r_knee: { flex: 90 } }, by: "examiner", dur: 1.8, hold: 1.4, label: "El muslo gira hacia fuera", text: "Al doblar más, el muslo se va solo hacia fuera: no lo fuerces." },
      ],
    },
    text: { setup: "Paciente en supino (niño o adolescente). El examinador, al lado derecho, sujeta la rodilla y el tobillo sin apretar.", look: "Positivo si la cadera no se puede doblar sin que el muslo gire hacia fuera." },
    supuestos: ["Se enseña un positivo.", "El maniquí es de una persona adulta.", GRADOS],
  }],
  extra_001: ["HEC Test", {
    view: "side", posture: "supine", side: "r",
    hands: ["r_thigh@0.85", "pelvis"],
    grips: [{ kind: "press", face: "anterior" }, { kind: "press", face: "anterior" }],
    pain: ["r_hip"],
    script: {
      start: { r_hip: { flex: 10, abd: 0, rot: 0 }, r_knee: { flex: 15 } },
      steps: [
        { to: { r_hip: { flex: 75, abd: 5, rot: -35 }, r_knee: { flex: 20 } }, by: "examiner", dur: 2.2, hold: 0.4, text: "Lleva la pierna hacia el techo, con la cadera girada hacia fuera." },
        { by: "patient", dur: 0.8, hold: 1.8, pain: true, marks: [{ kind: "resist", at: "r_thigh@0.85", dir: "anterior", label: "Empuja hacia el techo" }], text: "Pide que siga empujando hacia arriba mientras tú se lo impides." },
      ],
    },
    text: { setup: "Paciente en supino. El examinador, al lado derecho, con una mano en el muslo, cerca de la rodilla, y la otra fijando la pelvis.", look: "Positivo si reproduce su dolor en la ingle." },
    supuestos: ["Cadera a 75° y rotación externa de 35° (el guion propone 90° y 45°, que con la rodilla casi estirada no son realistas).", GRADOS],
  }],
};

const codo: Record<string, [string, FigureSpec]> = {
  new_031: ["Biceps Crease Interval (BCI) y Biceps Crease Ratio (BCR)", {
    view: "front", posture: "sitting", side: "r",
    hands: ["r_elbow", "r_upperarm@0.7"],
    grips: [{ kind: "tips", face: "anterior" }, { kind: "tips", face: "anterior" }],
    pain: [],
    script: {
      start: { r_shoulder: { flex: 45, abd: 15, rot: -10 }, r_elbow: { flex: 0, pron: -80 } },
      steps: [{ by: "examiner", dur: 0.8, hold: 2, marks: [{ kind: "slide", at: "r_upperarm@0.82", face: "anterior", dir: "cranial", label: "Mide esta distancia" }], text: "Marca el pliegue del codo, busca dónde empieza la curva del bíceps y mide la distancia. Repite en el otro brazo." }],
    },
    text: { setup: "Paciente sentado con el codo derecho estirado y la palma hacia arriba. El examinador, delante, con una mano en el pliegue del codo y la otra en el bíceps.", look: "Anormal si la distancia pasa de 6 cm o de 1,2 veces la del otro brazo." },
    supuestos: ["No se dibujan la cinta métrica ni el bíceps retraído.", "Hombro a 45° de flexión y 15° de separación para que se vea el codo.", GRADOS],
  }],
  new_032: ["Passive Forearm Pronation (PFP) Test", {
    view: "front", posture: "sitting", side: "r",
    hands: ["r_wrist", "r_upperarm@0.65"],
    grips: [{ kind: "grasp", face: "cranial" }, { kind: "press", face: "anterior" }],
    pain: [],
    script: {
      start: { r_shoulder: { flex: 15, abd: 10, rot: 0 }, r_elbow: { flex: 80, pron: -75 } },
      steps: [
        { to: { r_elbow: { pron: 75 } }, by: "examiner", dur: 2, hold: 0.8, text: "Gira la palma hacia abajo y nota si el bíceps baja hacia el codo." },
        { to: { r_elbow: { pron: -75 } }, by: "examiner", dur: 2, hold: 0.8, text: "Gírala hacia arriba y nota si el bíceps sube. Compara con el otro brazo." },
      ],
    },
    text: { setup: "Paciente sentado con el codo derecho a 80°. El examinador sujeta la muñeca y apoya la otra mano sobre el bíceps.", look: "Anormal si el bíceps no se mueve arriba y abajo al girar el antebrazo." },
    supuestos: ["El dibujo no enseña el desplazamiento del músculo.", GRADOS],
  }],
  new_033: ["Diferencia de fuerza de prensión (flexión vs extensión de codo)", {
    view: "side", posture: "sitting", side: "r",
    pain: ["r_elbow"],
    script: {
      start: { r_shoulder: { flex: 0, abd: 10, rot: 0 }, r_elbow: { flex: 90, pron: 0 } },
      steps: [
        { by: "patient", dur: 0.8, hold: 1.2, pain: false, text: "Aprieta el dinamómetro con el codo a 90° y apunta la fuerza." },
        { to: { r_shoulder: { flex: 50, abd: 15 }, r_elbow: { flex: 0 } }, by: "patient", dur: 1.6, hold: 0.3, pain: false, label: "Estira el codo", text: "Estira el codo del todo." },
        { by: "patient", dur: 0.8, hold: 1.6, pain: true, text: "Vuelve a apretar y compara la fuerza de las dos posiciones." },
      ],
    },
    text: { setup: "Paciente sentado con el dinamómetro en la mano derecha y el codo a 90°.", look: "Apoya una tendinopatía lateral si con el codo estirado pierde un 5-10 % de fuerza o más." },
    supuestos: ["No se dibuja el dinamómetro ni la mano cerrada.", "Hombro a 50° con el codo estirado para que la mano no toque la camilla.", GRADOS],
  }],
  new_034: ["Tabletop Relocation Test", {
    view: "side", posture: "standing", side: "r", prop: "handrest",
    hands: ["r_elbow", "r_upperarm@0.6"],
    grips: [{ kind: "tips", face: "lateral" }, { kind: "grasp", face: "posterior" }],
    pain: ["r_elbow"],
    script: {
      start: TABLERO(0),
      steps: [
        { to: TABLERO(1), by: "patient", dur: 1.8, hold: 1, pain: true, path: false, release: [0], text: "Fase 1: se apoya en el borde y dobla los codos; pregunta si nota dolor o miedo hacia los 40°." },
        { to: TABLERO(0), by: "patient", dur: 1.4, hold: 0.2, pain: false, path: false, text: "Vuelve a estirar los codos." },
        { to: TABLERO(1), by: "patient", dur: 1.8, hold: 1, pain: false, path: false, marks: [{ kind: "push", at: "r_elbow", dir: "anterior", label: "Pulgar en la cabeza del radio" }], text: "Fase 2: repite empujando hacia delante la cabeza del radio con el pulgar: debe molestar menos." },
        { by: "examiner", dur: 0.6, hold: 1.2, pain: true, release: [0], text: "Fase 3: quita el pulgar y mira si vuelve la molestia." },
      ],
    },
    text: { setup: "Paciente de pie, con las manos en el borde de la camilla y las palmas giradas hacia arriba. El examinador, al lado derecho.", look: "Positivo si la molestia aparece hacia los 40°, baja con el pulgar y vuelve al quitarlo." },
    supuestos: ["El pulgar apoya en la cara de fuera del codo.", "La inclinación del cuerpo es un supuesto del dibujo.", GRADOS],
  }],
  new_035: ["Palpación de la huella bicipital y debilidad en supinación activa", {
    view: "front", posture: "sitting", side: "r",
    hands: ["r_wrist", "r_forearm@0.12"],
    grips: [{ kind: "grasp", face: "cranial" }, { kind: "tips", face: "cranial" }],
    pain: ["r_elbow"],
    script: {
      start: { r_shoulder: { flex: 0, abd: 8, rot: 0 }, r_elbow: { flex: 90, pron: 45 } },
      steps: [
        { by: "examiner", dur: 0.8, hold: 1.2, pain: true, marks: [{ kind: "push", at: "r_forearm@0.12", dir: "caudal", label: "Palpa a fondo" }], text: "Palpa a fondo el pliegue del codo, donde se inserta el bíceps." },
        { by: "patient", dur: 0.8, hold: 1.8, pain: false, marks: [{ kind: "resist", joint: "r_elbow", dof: "pron", sign: -1, label: "Gira la palma hacia arriba" }], text: "Pide que gire la palma hacia arriba mientras tú se lo impides, y compara la fuerza con el otro lado." },
      ],
    },
    text: { setup: "Paciente sentado con el codo derecho a 90°, pegado al cuerpo. El examinador sujeta la muñeca y palpa el pliegue del codo.", look: "Orienta a lesión del bíceps el dolor en ese punto o la falta clara de fuerza al girar." },
    supuestos: [GRADOS],
  }],
  new_036: ["Estrés en varo a 0° y 30° (con antebrazo en pronación)", {
    view: "front", posture: "sitting", side: "r",
    hands: ["r_wrist", "r_upperarm@0.88"],
    grips: [{ kind: "grasp", face: "lateral", stick: true }, { kind: "grasp", face: "medial", stick: true }],
    pain: ["r_elbow"],
    script: {
      start: { r_shoulder: { flex: 35, abd: 25, rot: 0 }, r_elbow: { flex: 0, abd: 0, pron: 80 } },
      steps: [
        { to: { r_elbow: { abd: -6 } }, by: "examiner", dur: 1, hold: 0.9, pain: true, marks: [{ kind: "push", at: "r_wrist", dir: "medial", label: "Empuja hacia dentro" }], label: "Varo a 0°", text: "Con el codo estirado, sujeta el brazo por dentro y lleva la muñeca hacia dentro (varo)." },
        { to: { r_elbow: { flex: 30, abd: 0 } }, by: "examiner", dur: 1.2, hold: 0.2, pain: false, text: "Suelta la tensión y dobla el codo a 30°." },
        { to: { r_elbow: { abd: -6 } }, by: "examiner", dur: 1, hold: 1.2, pain: true, marks: [{ kind: "push", at: "r_wrist", dir: "medial", label: "Empuja hacia dentro" }], label: "Varo a 30°", text: "Repite el varo con el codo a 30° y compara con el otro lado." },
      ],
    },
    text: { setup: "Paciente sentado con el brazo derecho adelantado y la palma hacia abajo. El examinador sujeta el brazo por dentro del codo y la muñeca por fuera.", look: "Positivo si el codo se abre por fuera más que el otro, el tope es blando o duele." },
    supuestos: ["La apertura de 6° está exagerada para que se vea.", "La fuente de los grados (PMID 31086726) describe la maniobra tumbado y con anestesia; aquí se dibuja sentado."],
  }],
};

const mano: Record<string, [string, FigureSpec]> = {
  new_040: ["Pressure-Shear Test", {
    view: "side", posture: "sitting", side: "r",
    hands: ["r_hand@0.35", "r_forearm@0.85"],
    grips: [{ kind: "grasp", face: "cranial" }, { kind: "grasp", face: "lateral" }],
    pain: ["r_wrist"],
    script: {
      start: MESA(0),
      steps: [{ by: "examiner", dur: 0.8, hold: 2, path: false, marks: [{ kind: "push", at: "r_hand@0.2", dir: "lateral", label: "Hacia el dorso" }], text: "Localiza la base del pulgar y empuja el primer metacarpiano hacia el dorso contra el trapecio." }],
    },
    text: { setup: "Paciente sentado con el antebrazo derecho en posición neutra (pulgar arriba). El examinador sujeta la muñeca y la base del pulgar.", look: "Positivo si reproduce su dolor en la base del pulgar." },
    supuestos: ["No se dibuja el pequeño deslizamiento del hueso.", GRADOS],
  }],
  new_041: ["ECU Synergy Test", {
    view: "front", posture: "sitting", side: "r",
    hands: ["r_hand@0.45", "r_forearm@0.88"],
    grips: [{ kind: "tips", face: "lateral" }, { kind: "tips", face: "medial" }],
    pain: ["r_wrist"],
    script: {
      start: MESA(-80),
      steps: [{ by: "patient", dur: 0.8, hold: 2, path: false, marks: [{ kind: "resist", at: "r_hand@0.45", dir: "lateral", label: "Separa el pulgar" }], text: "Pide que separe el pulgar hacia fuera mientras tú se lo impides y palpas el tendón en el lado del meñique." }],
    },
    text: { setup: "Paciente sentado con el codo derecho a 90° y la palma hacia arriba. El examinador, delante: unos dedos en el pulgar y otros en el tendón cubital.", look: "Positivo si reproduce su dolor en el lado del meñique de la muñeca." },
    supuestos: [GRADOS],
  }],
  new_042: ["Flick Sign", {
    view: "side", posture: "sitting", side: "r",
    pain: ["r_hand"],
    script: {
      start: MESA(20),
      steps: [
        { by: "examiner", dur: 0.6, hold: 0.8, path: false, pain: true, text: "Pregunta qué hace cuando se despierta con hormigueo en la mano." },
        ...[30, -25, 30, -25].map((flex) => ({ to: { r_wrist: { flex } }, by: "patient" as const, dur: 0.25, hold: 0, path: false as const, text: "Mira si sacude la mano para aliviarse." })),
        { to: { r_wrist: { flex: 0 } }, by: "patient", dur: 0.3, hold: 1.2, path: false, painEnd: true, text: "Mira si sacude la mano para aliviarse." },
      ],
    },
    text: { setup: "Paciente sentado, con la mano libre. No hay contacto: solo se pregunta y se observa.", look: "Positivo si cuenta o enseña que sacude la mano para aliviar el hormigueo nocturno." },
    supuestos: ["Se dibujan dos sacudidas de 25-30°.", GRADOS],
  }],
  new_043: ["Ulnocarpal Stress Test (Nakamura)", {
    view: "side", posture: "sitting", side: "r",
    hands: ["r_hand@0.6", "r_forearm@0.5"],
    grips: [{ kind: "grasp", face: "caudal", stick: true }, { kind: "grasp", face: "lateral" }],
    pain: ["r_wrist"],
    script: {
      start: MESA(0),
      steps: [
        { to: { r_wrist: { abd: -30 } }, by: "examiner", dur: 1.2, hold: 0.3, text: "Inclina la muñeca hacia el lado del meñique." },
        { by: "examiner", dur: 0.8, hold: 0.6, marks: [{ kind: "push", at: "r_hand@0.6", dir: "posterior", label: "Carga hacia el codo" }], text: "Empuja desde la mano hacia el codo." },
        { to: { r_elbow: { pron: 60 } }, by: "examiner", dur: 1.6, hold: 0.3, pain: true, text: "Sin soltar la carga, gira la palma hacia abajo…" },
        { to: { r_elbow: { pron: -45 } }, by: "examiner", dur: 2, hold: 0.8, pain: true, text: "…y hacia arriba." },
      ],
    },
    text: { setup: "Paciente sentado con el codo derecho a 90°. El examinador sujeta la mano y el antebrazo.", look: "Positivo si reproduce su dolor en el lado del meñique, a menudo con un chasquido." },
    supuestos: ["Giro de 60° hacia abajo y 45° hacia arriba.", GRADOS],
  }],
  new_044: ["Tests de extensión y aducción metacarpiana del pulgar (CMC-1)", {
    view: "side", posture: "sitting", side: "r",
    hands: ["r_hand@0.38", "r_forearm@0.88"],
    grips: [{ kind: "grasp", face: "cranial" }, { kind: "grasp", face: "lateral" }],
    pain: ["r_wrist"],
    script: {
      start: MESA(0),
      steps: [
        { by: "examiner", dur: 0.8, hold: 1.2, path: false, marks: [{ kind: "pull", at: "r_hand@0.38", dir: "cranial", label: "Extensión" }], text: "Fija la muñeca y lleva el primer metacarpiano a extensión, sin tirar de la punta del pulgar." },
        { by: "examiner", dur: 0.8, hold: 1.4, path: false, marks: [{ kind: "push", at: "r_hand@0.38", dir: "caudal", label: "Aducción" }], text: "Después acércalo al segundo metacarpiano (aducción)." },
      ],
    },
    text: { setup: "Paciente sentado con el antebrazo derecho en posición neutra. El examinador fija la muñeca con una mano y toma el metacarpiano del pulgar con la otra.", look: "Positivo si duele justo en la base del pulgar." },
    supuestos: ["El maniquí no mueve el pulgar: la flecha dice hacia dónde se lleva.", GRADOS],
  }],
  new_045: ["Piano Key Test (DRUJ)", {
    view: "side", posture: "sitting", side: "r",
    hands: ["r_forearm@0.93", "r_forearm@0.65"],
    grips: [{ kind: "tips", face: "cranial" }, { kind: "grasp", face: "lateral" }],
    pain: ["r_wrist"],
    script: {
      start: MESA(80),
      steps: [
        { by: "examiner", dur: 0.8, hold: 1.4, path: false, pain: true, marks: [{ kind: "push", at: "r_forearm@0.93", dir: "caudal", label: "Presiona como una tecla" }], text: "Presiona hacia abajo la cabeza del cúbito, como una tecla de piano." },
        { by: "examiner", dur: 0.6, hold: 1.2, path: false, pain: false, release: [0], text: "Suelta y mira si rebota. Compara con la otra muñeca." },
      ],
    },
    text: { setup: "Paciente sentado con la palma derecha hacia abajo. El examinador fija el antebrazo y pone los dedos sobre la cabeza del cúbito.", look: "Positivo si se hunde y rebota más que en el otro lado, con dolor." },
    supuestos: ["No se dibujan el hundimiento ni el rebote del hueso.", GRADOS],
  }],
  new_046: ["Kleinman Shear Test", {
    view: "side", posture: "sitting", side: "r",
    hands: ["r_hand@0.2", "r_forearm@0.92"],
    grips: [{ kind: "grasp", face: "medial" }, { kind: "grasp", face: "lateral" }],
    pain: ["r_wrist"],
    script: {
      start: MESA(80),
      steps: [{ by: "examiner", dur: 0.8, hold: 2, path: false, marks: [{ kind: "push", at: "r_hand@0.2", dir: "cranial", label: "Hacia el dorso" }], text: "Con una mano fija el semilunar y el radio; con la otra empuja el pisiforme y el piramidal hacia el dorso." }],
    },
    text: { setup: "Paciente sentado con la palma derecha hacia abajo. El examinador sujeta la muñeca con las dos manos, una a cada lado de la interlínea.", look: "Positivo si duele en el lado del meñique, cruje o se desplaza más que en la otra mano." },
    supuestos: ["No se dibuja el pequeño deslizamiento entre los huesos.", GRADOS],
  }],
  new_047: ["Midcarpal Shift Test (Lichtman)", {
    view: "side", posture: "sitting", side: "r",
    hands: ["r_hand@0.35", "r_forearm@0.75"],
    grips: [{ kind: "press", face: "cranial", stick: true }, { kind: "grasp", face: "lateral" }],
    pain: ["r_wrist"],
    script: {
      start: { ...MESA(80), r_wrist: { flex: 15, abd: 15 } },
      steps: [
        { by: "examiner", dur: 0.8, hold: 0.5, path: false, marks: [{ kind: "push", at: "r_hand@0.35", dir: "caudal", label: "Presión hacia la palma" }], text: "Con la muñeca algo doblada, presiona el dorso de la mano hacia la palma." },
        { to: { r_wrist: { abd: -30 } }, by: "examiner", dur: 2, hold: 1.2, text: "Sin soltar la presión, lleva la mano hacia el lado del meñique." },
      ],
    },
    text: { setup: "Paciente sentado con la palma derecha hacia abajo. El examinador fija el antebrazo y apoya la otra mano en el dorso.", look: "Positivo si aparece un resalte doloroso como el que nota en su día a día." },
    supuestos: ["No se dibuja el resalte.", GRADOS],
  }],
};

const tobillo: Record<string, [string, FigureSpec]> = {
  new_092: ["Reverse Anterolateral Drawer Test", {
    view: "side", posture: "supine", side: "r",
    hands: ["r_shank@0.85", "r_foot@0.05"],
    grips: [{ kind: "press", face: "anterior" }, { kind: "grasp", face: "posterior" }],
    pain: [],
    script: {
      start: { r_hip: { flex: 60 }, r_knee: { flex: 60 }, r_ankle: { flex: -15 } },
      steps: [{ by: "examiner", dur: 0.9, hold: 2, path: false, marks: [{ kind: "push", at: "r_shank@0.85", dir: "posterior", label: "Tibia hacia atrás" }], text: "Con el talón fijo, empuja la tibia hacia atrás. Repite en el otro tobillo." }],
    },
    text: { setup: "Paciente en supino con la rodilla derecha doblada y el pie algo hacia abajo. El examinador fija el talón y apoya la otra mano en la tibia, por encima del tobillo.", look: "Positivo si se desplaza más que el otro lado, el tope es blando o aparece un hoyuelo por delante y por fuera." },
    supuestos: ["Rodilla a 60° para que el talón apoye en la camilla (el guion propone 30°).", "No se dibuja el desplazamiento ni el hoyuelo.", GRADOS],
  }],
  new_093: ["Palpación anterolateral del astrágalo", {
    view: "side", posture: "sitting", side: "r",
    hands: ["r_ankle", "r_foot@0.75"],
    grips: [{ kind: "tips", face: "anterior" }, { kind: "press", face: "caudal" }],
    pain: ["r_ankle"],
    script: {
      start: { r_ankle: { flex: -15 } },
      steps: [
        { by: "examiner", dur: 0.8, hold: 0.8, pain: false, marks: [{ kind: "push", at: "r_ankle", dir: "posterior", label: "Palpa aquí" }], text: "Palpa por delante del maléolo de fuera, con el pie algo hacia abajo." },
        { to: { r_ankle: { flex: 10 } }, by: "examiner", dur: 1.4, hold: 1.4, pain: true, text: "Sin dejar de palpar, lleva el pie hacia arriba. Compara con el otro tobillo." },
      ],
    },
    text: { setup: "Paciente sentado con la pierna derecha colgando. El examinador palpa por delante del tobillo con una mano y mueve el pie con la otra.", look: "Positivo si duele justo en ese punto." },
    supuestos: [GRADOS],
  }],
  new_094: ["Weight-Bearing Lunge Test (WBLT)", {
    view: "side", posture: "standing", side: "r", prop: "wallfront",
    camera: { from: [-1, 0.12, -0.3] },
    script: {
      start: { r_hip: { flex: 22 }, r_knee: { flex: 25 }, r_ankle: { flex: 3 }, l_hip: { flex: -18 }, l_knee: { flex: 8 }, l_ankle: { flex: 22 }, r_shoulder: { flex: 40 }, l_shoulder: { flex: 40 }, r_elbow: { flex: 70 }, l_elbow: { flex: 70 } },
      steps: [{ to: { r_hip: { flex: 38 }, r_knee: { flex: 70 }, r_ankle: { flex: 32 }, l_hip: { flex: -14 }, l_knee: { flex: 30 }, l_ankle: { flex: 30 } }, by: "patient", dur: 2.2, hold: 1.8, path: false, text: "Lleva la rodilla hacia la pared sin despegar el talón. Mide la distancia del dedo gordo a la pared o el ángulo de la tibia." }],
    },
    text: { setup: "Paciente de pie, en zancada frente a una pared, con el pie derecho delante y recto. El examinador mira desde un lado.", look: "Se apunta la distancia o el ángulo y se compara con el otro tobillo." },
    supuestos: ["No se dibujan la cinta métrica ni el inclinómetro.", GRADOS],
  }],
  new_095: ["MTP Drawer Sign", {
    view: "side", posture: "sitting", side: "r",
    hands: ["r_foot@0.95", "r_foot@0.7"],
    grips: [{ kind: "grasp", face: "anterior" }, { kind: "grasp", face: "lateral" }],
    pain: ["r_foot@0.85"],
    script: {
      start: { r_ankle: { flex: -10 } },
      steps: [{ by: "examiner", dur: 0.8, hold: 2, path: false, marks: [{ kind: "pull", at: "r_foot@0.95", dir: "cranial", label: "Dedo hacia arriba" }], text: "Fija la cabeza del segundo metatarsiano y sube la base del segundo dedo, sin doblarlo." }],
    },
    text: { setup: "Paciente sentado con la pierna derecha colgando. El examinador sujeta el antepié con una mano y la base del segundo dedo con la otra.", look: "Positivo si reproduce su dolor en la planta o el dedo sube más que en el otro pie." },
    supuestos: ["El maniquí no mueve los dedos: la flecha dice hacia dónde se lleva.", GRADOS],
  }],
  new_096: ["Crossed-Leg Test", {
    view: "front", posture: "sitting", side: "r",
    hands: ["r_knee"],
    grips: [{ kind: "press", face: "medial" }],
    pain: ["r_shank@0.88"],
    script: {
      start: { r_hip: { flex: 125, abd: 15, rot: -50 }, r_knee: { flex: 103 }, l_hip: { flex: 90, abd: 0 } },
      steps: [{ by: "examiner", dur: 0.8, hold: 2, marks: [{ kind: "push", at: "r_knee", dir: "caudal", label: "Presiona la rodilla hacia abajo" }], text: "Presiona con suavidad la rodilla de arriba hacia el suelo." }],
    },
    text: { setup: "Paciente sentado con la pierna derecha cruzada: apoya el tobillo, justo por encima del maléolo, en el muslo izquierdo.", look: "Positivo si duele por encima del tobillo, entre la tibia y el peroné." },
    supuestos: [GRADOS],
  }],
  new_097: ["Test de hiperflexión plantar", {
    view: "side", posture: "prone", side: "r",
    hands: ["r_foot@0.7", "r_shank@0.8"],
    grips: [{ kind: "press", face: "anterior", stick: true }, { kind: "grasp", face: "posterior" }],
    pain: ["r_foot@0.02"],
    script: {
      start: { r_knee: { flex: 90 }, r_ankle: { flex: 0 } },
      steps: [{ to: { r_ankle: { flex: -50 } }, by: "examiner", dur: 0.8, hold: 1.8, text: "Lleva el pie hacia abajo hasta el tope, rápido pero con control, y mantén un instante." }],
    },
    text: { setup: "Paciente boca abajo con la rodilla derecha a 90°. El examinador fija la pierna y apoya la otra mano en el empeine.", look: "Positivo si reproduce el dolor profundo por detrás del tobillo." },
    supuestos: [GRADOS],
  }],
  new_098: ["Too Many Toes Sign", {
    view: "front", posture: "standing", side: "both",
    script: {
      start: { r_hip: { rot: 0 }, l_hip: { rot: 0 } },
      steps: [{ to: { r_ankle: { rot: -22, inv: -12 } }, dur: 1.6, hold: 2.2, path: false, text: "Mira los pies justo desde atrás y cuenta los dedos que asoman por fuera de cada talón." }],
    },
    camera: { from: [0, -0.35, -1], zoom: 2.4 },
    text: { setup: "Paciente de pie descalzo, con los pies paralelos. El examinador, agachado detrás.", look: "Positivo si en un pie asoman más dedos por fuera que en el otro." },
    supuestos: ["Se enseña un positivo en el pie derecho: el talón cae hacia dentro y el pie se abre 22°.", "El dibujo parte del pie recto para que se vea la diferencia; en el test no hay movimiento."],
  }],
  new_099: ["Test de estiramiento pasivo del tibial anterior", {
    view: "side", posture: "sitting", side: "r",
    hands: ["r_foot@0.65", "r_shank@0.85"],
    grips: [{ kind: "grasp", face: "anterior" }, { kind: "grasp", face: "posterior" }],
    pain: ["r_ankle"],
    script: {
      start: { r_ankle: { flex: 0, inv: 0 } },
      steps: [{ to: { r_ankle: { flex: -40, inv: -18 } }, by: "examiner", dur: 2, hold: 1.4, text: "Lleva el pie hacia abajo y hacia fuera despacio, hasta estirar el tendón." }],
    },
    text: { setup: "Paciente sentado con la pierna derecha colgando. El examinador fija la pierna y apoya la otra mano en el empeine.", look: "Positivo si reproduce su dolor por delante del tobillo o en el borde interno del empeine." },
    supuestos: ["Sentado (el guion lo propone tumbado; la técnica admite las dos).", GRADOS],
  }],
  new_100: ["Coleman Block Test", {
    view: "front", posture: "standing", side: "r", prop: "block",
    script: {
      start: { r_hip: { flex: 9, abd: 3 }, r_knee: { flex: 18 }, r_ankle: { flex: 9, inv: 12 } },
      steps: [{ to: { r_ankle: { inv: -2 } }, dur: 1.8, hold: 2.2, path: false, text: "Con el talón y el borde de fuera sobre el taco y el dedo gordo en el aire, mira si el talón se endereza." }],
    },
    camera: { from: [0, -0.3, -1], zoom: 2.4 },
    text: { setup: "Paciente de pie descalzo, con el talón y el borde de fuera del pie derecho sobre un taco de 2-3 cm. El examinador, detrás.", look: "Si el talón se endereza, la deformidad es flexible; si sigue torcido hacia dentro, es rígida." },
    supuestos: ["Se enseña un talón que se corrige (12° hacia dentro al empezar).", "No se dibuja la comparación previa sobre el suelo plano."],
  }],
};

const rodilla: Record<string, [string, FigureSpec]> = {
  new_084: ["Moving Patellar Apprehension Test (MPAT)", {
    view: "side", posture: "supine", side: "r",
    hands: ["r_knee", "r_shank@0.85"],
    grips: [{ kind: "tips", face: "medial" }, { kind: "grasp", face: "posterior", stick: true }],
    pain: ["r_knee"],
    script: {
      start: { r_hip: { flex: 5 }, r_knee: { flex: 5 } },
      steps: [
        { by: "examiner", dur: 0.8, hold: 0.3, pain: false, marks: [{ kind: "push", at: "r_knee", dir: "lateral", label: "Rótula hacia fuera" }], text: "Parte 1: empuja la rótula hacia fuera con el pulgar." },
        { to: { r_hip: { flex: 50 }, r_knee: { flex: 90 } }, by: "examiner", dur: 2.2, hold: 0.8, pain: true, marks: [{ kind: "push", at: "r_knee", dir: "lateral", label: "Mantén el empuje" }], text: "Dobla la rodilla hasta 90° sin soltar la rótula." },
        { to: { r_hip: { flex: 5 }, r_knee: { flex: 5 } }, by: "examiner", dur: 1.6, hold: 0.2, pain: false, text: "Vuelve a estirar la rodilla." },
        { to: { r_hip: { flex: 50 }, r_knee: { flex: 90 } }, by: "examiner", dur: 2.2, hold: 0.8, pain: false, marks: [{ kind: "push", at: "r_knee", dir: "medial", label: "Rótula hacia dentro" }], text: "Parte 2: repite empujando la rótula hacia dentro: debe molestar menos." },
      ],
    },
    text: { setup: "Paciente en supino con la pierna derecha relajada. El examinador pone una mano en la rótula y sujeta la pierna con la otra.", look: "Positivo si al doblar con la rótula hacia fuera aparece miedo o tensión, y mejora al llevarla hacia dentro." },
    supuestos: ["Los 90° de rodilla son de la fuente (PMID 19193601); los de la cadera son un supuesto.", "En la parte 2 la mano no cambia de lado en el dibujo: lo dice la flecha."],
  }],
  new_085: ["Test del Royal London Hospital para tendinopatía rotuliana", {
    view: "side", posture: "supine", side: "r",
    hands: ["r_shank@0.06", "r_shank@0.85"],
    grips: [{ kind: "tips", face: "anterior" }, { kind: "grasp", face: "posterior", stick: true }],
    pain: ["r_shank@0.06"],
    script: {
      start: { r_hip: { flex: 5 }, r_knee: { flex: 5 } },
      steps: [
        { by: "examiner", dur: 0.8, hold: 1.2, pain: true, marks: [{ kind: "push", at: "r_shank@0.06", dir: "posterior", label: "Palpa el tendón" }], text: "Con la rodilla estirada, palpa el tendón por debajo de la rótula y busca el punto que más duele." },
        { to: { r_hip: { flex: 50 }, r_knee: { flex: 90 } }, by: "examiner", dur: 2, hold: 0.3, pain: false, text: "Dobla la rodilla a 90°." },
        { by: "examiner", dur: 0.8, hold: 1.4, pain: false, marks: [{ kind: "push", at: "r_shank@0.06", dir: "posterior", label: "Mismo punto, misma presión" }], text: "Vuelve a palpar el mismo punto con la misma presión." },
      ],
    },
    text: { setup: "Paciente en supino con la rodilla derecha estirada. El examinador palpa el tendón con una mano y sujeta la pierna con la otra.", look: "Positivo si duele con la rodilla estirada y el dolor baja mucho o desaparece a 90°." },
    supuestos: ["Se enseña un positivo.", GRADOS],
  }],
  new_087: ["External Rotation Recurvatum Test", {
    view: "side", posture: "supine", side: "both",
    hands: ["l_foot@0.8", "r_foot@0.8"],
    grips: [{ kind: "grasp", face: "anterior", stick: true }, { kind: "grasp", face: "anterior", stick: true }],
    pain: [],
    script: {
      start: { r_hip: { flex: 0 }, l_hip: { flex: 0 }, r_knee: { flex: 0 }, l_knee: { flex: 0 }, r_ankle: { flex: 0 }, l_ankle: { flex: 0 } },
      steps: [{ to: { r_hip: { flex: 18 }, l_hip: { flex: 15 }, r_knee: { flex: -8, rot: -10 }, l_knee: { flex: 0 } }, by: "examiner", dur: 2, hold: 1.8, path: ["r_hip"], label: "Levanta los dos pies", text: "Levanta a la vez las dos piernas sujetándolas por los pies y compara las rodillas." }],
    },
    text: { setup: "Paciente en supino con las piernas relajadas. El examinador, a los pies de la camilla, sujeta los dos pies por el dedo gordo.", look: "Positivo si una rodilla se va más hacia atrás y la tibia gira hacia fuera." },
    supuestos: ["Se enseña un positivo en la rodilla derecha.", "La mano sujeta el antepié: el maniquí no permite tomar solo el dedo gordo.", "No se dibuja el Heel Height Test.", GRADOS],
  }],
  new_088: ["Single-Leg Vertical Jump (SLVJ)", {
    view: "side", posture: "standing", side: "r",
    script: {
      start: { l_hip: { flex: 20 }, l_knee: { flex: 60 } },
      steps: [
        { to: { trunk: { flex: 15 }, r_hip: { flex: 55 }, r_knee: { flex: 65 }, r_ankle: { flex: 25 }, l_hip: { flex: 35 }, l_knee: { flex: 80 }, r_shoulder: { flex: -30 }, l_shoulder: { flex: -30 } }, by: "patient", dur: 0.9, hold: 0.1, path: false, text: "Sobre una pierna, se agacha para coger impulso…" },
        { to: { trunk: { flex: 0 }, r_hip: { flex: 0 }, r_knee: { flex: 0 }, r_ankle: { flex: -35 }, l_hip: { flex: 25 }, l_knee: { flex: 60 }, r_shoulder: { flex: 100 }, l_shoulder: { flex: 100 } }, by: "patient", dur: 0.35, hold: 0.25, path: false, text: "…salta lo más alto que pueda…" },
        { to: { trunk: { flex: 12 }, r_hip: { flex: 40 }, r_knee: { flex: 45 }, r_ankle: { flex: 18 }, l_hip: { flex: 25 }, l_knee: { flex: 60 }, r_shoulder: { flex: 30 }, l_shoulder: { flex: 30 } }, by: "patient", dur: 0.4, hold: 1.6, path: false, text: "…y cae sobre la misma pierna, con control. Repite con la otra y compara." },
      ],
    },
    text: { setup: "Paciente de pie sobre una pierna, con calzado deportivo y suelo firme. Primero la pierna sana.", look: "Se compara la altura de los dos lados; por debajo del 90 % queda un déficit." },
    supuestos: ["El maniquí no se despega del suelo: se dibuja el impulso hasta las puntillas y la caída.", "Solo se dibuja el salto vertical, no los cuatro saltos horizontales.", GRADOS],
  }],
};

const PUNOS: BodyPose = { r_shoulder: { flex: 25, abd: 8, rot: 0 }, l_shoulder: { flex: 25, abd: 8, rot: 0 }, r_elbow: { flex: 90, pron: 80 }, l_elbow: { flex: 90, pron: 80 } };

const cervical: Record<string, [string, FigureSpec]> = {
  new_004: ["Arm Squeeze Test (Gumina)", {
    view: "front", posture: "sitting", side: "r",
    hands: ["r_upperarm@0.5", "r_shoulder"],
    grips: [{ kind: "grasp", face: "lateral" }, { kind: "press", face: "cranial" }],
    pain: ["r_upperarm@0.5"],
    script: {
      start: { r_shoulder: { flex: 0, abd: 12, rot: 0 } },
      steps: [
        { by: "examiner", dur: 0.8, hold: 1.2, pain: false, marks: [{ kind: "push", at: "r_shoulder", dir: "caudal", label: "Presiona el hombro" }], text: "Presiona la parte de arriba del hombro y pide que puntúe el dolor de 0 a 10." },
        { by: "examiner", dur: 0.8, hold: 1.8, pain: true, marks: [{ kind: "push", at: "r_upperarm@0.5", dir: "medial", label: "Aprieta el brazo" }], text: "Aprieta con la pinza de la mano la mitad del brazo unos segundos y vuelve a pedir la puntuación." },
      ],
    },
    text: { setup: "Paciente sentado con el brazo derecho relajado. El examinador, al lado, con una mano en el hombro y la otra rodeando la mitad del brazo.", look: "Positivo si al apretar el brazo duele al menos 3 puntos más que al presionar el hombro." },
    supuestos: ["El orden (primero hombro, luego brazo) es el del guion."],
  }],
  new_005: ["ULNT2a (variante sesgo mediano con depresión escapular)", {
    view: "front", posture: "supine", side: "r",
    hands: ["r_shoulder", "r_hand"],
    grips: [{ kind: "press", face: "cranial" }, { kind: "grasp", face: "anterior" }],
    pain: ["r_forearm@0.5"],
    place: { stance: "stand", from: "side" },
    script: {
      start: { r_shoulder: { flex: 0, abd: 25, rot: 0 }, r_elbow: { flex: 90, pron: 0 }, r_wrist: { flex: 0 }, neck: { lat: 0 } },
      steps: [
        { by: "examiner", dur: 0.8, hold: 0.5, pain: false, marks: [{ kind: "push", at: "r_shoulder", dir: "caudal", label: "Baja el hombro" }], text: "Baja el hombro y mantenlo así." },
        { to: { r_shoulder: { rot: -45 }, r_elbow: { flex: 5, pron: -80 } }, by: "examiner", dur: 2.2, hold: 0.3, pain: false, text: "Estira el codo mientras giras el brazo hacia fuera y la palma hacia arriba." },
        { to: { r_wrist: { flex: -55 } }, by: "examiner", dur: 1.4, hold: 0.8, pain: true, text: "Extiende la muñeca y los dedos despacio." },
        { to: { neck: { lat: -20 } }, by: "patient", dur: 1.4, hold: 1, pain: true, text: "Para diferenciar, pide que incline la cabeza hacia el otro lado y pregunta si cambian los síntomas." },
      ],
    },
    text: { setup: "Paciente en supino, cerca del borde derecho. El examinador baja el hombro con una mano (también puede hacerlo con su cadera) y sujeta la mano derecha con la otra.", look: "Positivo si reproduce sus síntomas y cambian al mover el cuello o soltar la muñeca." },
    supuestos: ["El hombro se baja con la mano, no con la cadera, para que se vea.", "El maniquí no extiende los dedos por separado.", GRADOS],
  }],
  new_006: ["Signo de Trömner", {
    view: "side", posture: "sitting", side: "r",
    hands: ["r_hand@0.85", "r_hand@0.45"],
    grips: [{ kind: "tips", face: "caudal" }, { kind: "grasp", face: "cranial" }],
    pain: [],
    script: {
      start: { r_shoulder: { flex: 20, abd: 10, rot: 0 }, r_elbow: { flex: 90, pron: 75 }, r_wrist: { flex: -15 } },
      steps: [{ by: "examiner", dur: 0.6, hold: 2, path: false, marks: [{ kind: "push", at: "r_hand@0.85", dir: "cranial", label: "Golpe breve" }], text: "Sujeta el dedo medio y da un golpe breve en la yema, de abajo arriba. Mira si el pulgar o el índice se doblan solos." }],
    },
    text: { setup: "Paciente sentado con la mano derecha relajada y la muñeca algo extendida. El examinador sujeta la mano y golpea la yema del dedo medio.", look: "Positivo si el pulgar o el índice se doblan de golpe sin querer." },
    supuestos: ["El maniquí no mueve los dedos: no se ve la respuesta.", GRADOS],
  }],
  new_007: ["Test de agarre y suelta de 10 segundos", {
    view: "front", posture: "sitting", side: "both",
    script: {
      start: PUNOS,
      steps: [{ by: "patient", dur: 0.8, hold: 2.4, path: false, marks: [{ kind: "pull", at: "r_hand", dir: "anterior", label: "Abre y cierra la mano" }], text: "Pide que abra y cierre la mano del todo lo más rápido que pueda durante 10 segundos y cuenta las veces." }],
    },
    text: { setup: "Paciente sentado con los codos a 90° y las palmas hacia abajo. El examinador, delante, con un cronómetro.", look: "Se cuentan las veces completas en 10 segundos: cuantas menos, más afectación." },
    supuestos: ["El maniquí no abre ni cierra la mano: solo se dibuja la postura.", GRADOS],
  }],
  new_008: ["Deep Neck Flexor Endurance Test (DNFET)", {
    view: "side", posture: "hooklying", side: "both",
    pain: [],
    script: {
      start: { neck: { flex: 0 } },
      steps: [
        { to: { neck: { flex: 8 } }, by: "patient", dur: 1.2, hold: 0.4, label: "Recoge la barbilla", text: "Pide que recoja la barbilla sin levantar la cabeza." },
        { to: { neck: { flex: 20 } }, by: "patient", dur: 1.2, hold: 2.4, label: "Levanta la cabeza 2,5 cm", text: "Que levante la cabeza unos 2,5 cm sin perder la barbilla recogida. Cuenta los segundos que aguanta." },
      ],
    },
    text: { setup: "Paciente en supino con las rodillas dobladas. El examinador, junto a la cabeza, con los dedos debajo sin sostener el peso.", look: "Se apunta el tiempo hasta que pierde la barbilla recogida o apoya la cabeza." },
    supuestos: ["No se dibuja la mano del examinador bajo la cabeza, porque quedaría tapada.", "El maniquí dobla el cuello entero: la barbilla recogida se ve poco.", GRADOS],
  }],
  new_009: ["Cervical Joint Position Error (JPE)", {
    view: "front", posture: "sitting", side: "both",
    script: {
      start: { neck: { rot: 0 } },
      steps: [
        { to: { neck: { rot: 45 } }, by: "patient", dur: 2, hold: 0.4, text: "Con los ojos cerrados, gira la cabeza despacio hacia un lado…" },
        { to: { neck: { rot: 5 } }, by: "patient", dur: 2, hold: 1.8, label: "Vuelve al centro", text: "…y vuelve a donde cree que está el centro. Mide cuánto se ha desviado el punto del láser." },
      ],
    },
    text: { setup: "Paciente sentado a 90 cm de una diana, con un puntero láser en la frente y los ojos cerrados.", look: "Se mide la distancia entre el centro y el punto al que vuelve; se repite varias veces." },
    supuestos: ["Se enseña un error de 5°.", "No se dibujan la diana ni el láser.", GRADOS],
  }],
};

const lumbar: Record<string, [string, FigureSpec]> = {
  new_056: ["Crossed Femoral Nerve Stretch Test", {
    view: "side", posture: "prone", side: "l", near: "l",
    hands: ["l_shank@0.7", "pelvis"],
    grips: [{ kind: "grasp", face: "anterior", stick: true }, { kind: "press", face: "posterior" }],
    pain: ["r_thigh@0.4"],
    script: {
      start: { l_knee: { flex: 20 }, l_hip: { flex: 0 } },
      steps: [
        { to: { l_knee: { flex: 110 } }, by: "examiner", dur: 2, hold: 0.6, marks: [{ kind: "push", at: "pelvis", dir: "anterior", label: "Fija la pelvis" }], text: "Con la pelvis fija, dobla la rodilla del lado que no duele." },
        { to: { l_hip: { flex: -12 } }, by: "examiner", dur: 1.4, hold: 1.2, text: "Si lo tolera, levanta un poco el muslo y pregunta por síntomas en la otra pierna." },
      ],
    },
    text: { setup: "Paciente boca abajo. El examinador, en el lado que no duele (aquí el izquierdo), fija la pelvis y sujeta la pierna.", look: "Positivo si aparece el dolor en la parte de delante del muslo contrario, el que duele." },
    supuestos: ["Los síntomas están en el lado derecho; se mueve la pierna izquierda.", GRADOS],
  }],
  new_058: ["McGill Side Bridge", {
    view: "side", posture: "sidelying", side: "r", prop: "bridge",
    script: {
      start: { ...PUENTE, pelvis: { lat: -4 }, trunk: { lat: -40 }, r_shoulder: { flex: 0, abd: 70, rot: 0 } },
      steps: [{ to: { pelvis: { lat: -15 }, trunk: { lat: 0 }, r_shoulder: { abd: 90 } }, by: "patient", dur: 1.8, hold: 2.6, path: false, text: "Levanta la pelvis hasta quedar recto de la cabeza a los pies. Cuenta los segundos que aguanta." }],
    },
    text: { setup: "Paciente sobre el lado derecho, apoyado en el antebrazo y en los pies, con la otra mano en el hombro contrario.", look: "Se apunta el tiempo hasta que cae la cadera y se compara con el otro lado." },
    supuestos: ["Se dibuja sobre la camilla (el test se hace en una colchoneta).", GRADOS],
  }],
};

const dorsal: Record<string, [string, FigureSpec]> = {
  new_050: ["Hooking Maneuver", {
    view: "side", posture: "hooklying", side: "r",
    hands: ["trunk@0.42"],
    grips: [{ kind: "tips", face: "anterior" }],
    pain: ["trunk@0.45"],
    script: {
      steps: [{ by: "examiner", dur: 0.8, hold: 2, marks: [{ kind: "pull", at: "trunk@0.45", dir: "anterior", label: "Tira hacia arriba" }], text: "Mete los dedos curvados bajo el borde de las costillas y tira con suavidad hacia arriba y hacia la cabeza." }],
    },
    text: { setup: "Paciente en supino con las rodillas dobladas y el abdomen relajado. El examinador, al lado que duele.", look: "Positivo si reproduce su dolor, con o sin un chasquido." },
    supuestos: ["El maniquí no curva los dedos bajo la costilla: se dibuja el punto y la dirección."],
  }],
  new_051: ["Adam's Forward Bend Test + Escoliómetro", {
    view: "side", posture: "standing", side: "both",
    hands: ["trunk@0.62"],
    grips: [{ kind: "press", face: "posterior" }],
    pain: [],
    place: { stance: "stand", from: "side" },
    script: {
      start: { pelvis: { flex: 0 }, trunk: { flex: 0 }, r_hip: { flex: 0, abd: 0 }, l_hip: { flex: 0, abd: 0 }, r_shoulder: { flex: 10, abd: 0 }, l_shoulder: { flex: 10, abd: 0 } },
      steps: [
        { to: { pelvis: { flex: 45 }, trunk: { flex: 40 }, neck: { flex: 25 }, r_hip: { flex: 45 }, l_hip: { flex: 45 }, r_shoulder: { flex: 85 }, l_shoulder: { flex: 85 } }, by: "patient", dur: 2.4, hold: 0.6, path: false, release: [0], text: "Con las palmas juntas, se dobla hacia delante despacio, con las rodillas estiradas. Mira la espalda desde atrás." },
        { by: "examiner", dur: 0.8, hold: 1.8, path: false, text: "Apoya el escoliómetro donde un lado sobresale más y lee los grados." },
      ],
    },
    text: { setup: "Paciente de pie, con los pies juntos y la espalda descubierta. El examinador mira la espalda desde atrás.", look: "Se busca si un lado de las costillas o de la zona lumbar sobresale más que el otro." },
    supuestos: ["El examinador se dibuja a un lado para que se vea la espalda; se mira desde atrás.", "No se dibujan el escoliómetro ni la asimetría.", GRADOS],
  }],
  new_052: ["Distancia Occipucio-Pared (OWD)", {
    view: "side", posture: "standing", side: "both", prop: "wallback",
    script: {
      start: { neck: { flex: 22 } },
      steps: [{ to: { neck: { flex: 6 } }, by: "patient", dur: 1.8, hold: 2, label: "Cabeza hacia la pared", text: "Pide que lleve la nuca hacia la pared sin levantar la barbilla, y mide la distancia que queda." }],
    },
    text: { setup: "Paciente de pie, con los talones, las nalgas y la espalda contra la pared.", look: "Se apunta la distancia entre la nuca y la pared: 0 cm si la toca." },
    supuestos: ["Se enseña una nuca que no llega a tocar la pared.", "No se dibuja la regla.", GRADOS],
  }],
  new_055: ["BASMI (Bath Ankylosing Spondylitis Metrology Index)", {
    view: "front", posture: "standing", side: "both",
    script: {
      start: { trunk: { lat: 0 }, neck: { rot: 0 }, r_shoulder: { abd: 10 }, l_shoulder: { abd: 10 } },
      steps: [
        { to: { trunk: { lat: 25 }, r_shoulder: { abd: 28 } }, by: "patient", dur: 1.6, hold: 0.9, label: "Inclinación lateral", text: "Flexión lateral lumbar: baja la mano por el lado del muslo sin girarse. Se mide a cada lado." },
        { to: { trunk: { lat: -25 }, r_shoulder: { abd: 10 }, l_shoulder: { abd: 28 } }, by: "patient", dur: 2.2, hold: 0.9, label: "Hacia el otro lado", text: "Repite hacia el otro lado." },
        { to: { trunk: { lat: 0 }, l_shoulder: { abd: 10 } }, by: "patient", dur: 1.2, hold: 0.3, path: false, text: "Vuelve al centro." },
        { to: { neck: { rot: 60 } }, by: "patient", dur: 1.6, hold: 0.9, label: "Rotación cervical", text: "Rotación cervical: gira la cabeza todo lo que pueda. Se mide a cada lado." },
        { to: { neck: { rot: -60 } }, by: "patient", dur: 2.2, hold: 0.9, label: "Hacia el otro lado", text: "Repite hacia el otro lado." },
      ],
    },
    text: { setup: "Paciente de pie, descalzo, con los pies separados al ancho de las caderas.", look: "Se apunta cada medida y se pasa a puntos con las tablas oficiales." },
    supuestos: ["Se dibujan dos de las cinco medidas. La flexión lumbar (Schober) y la distancia a la pared están en «Tests que usa»; la distancia entre los tobillos no se dibuja.", "Según el protocolo, la rotación cervical también se mide sentado o tumbado.", GRADOS],
  }],
};

const sacroiliaca: Record<string, [string, FigureSpec]> = {
  new_064: ["5-Second Squeeze Test (Copenhague)", {
    view: "side", posture: "supine", side: "both",
    hands: ["l_ankle", "r_ankle"],
    grips: [{ kind: "press", face: "medial" }, { kind: "press", face: "medial" }],
    pain: ["r_thigh@0.08"],
    script: {
      start: { r_hip: { flex: 0, abd: 10 }, l_hip: { flex: 0, abd: 10 } },
      steps: [{ by: "patient", dur: 0.8, hold: 2.4, marks: [{ kind: "resist", at: "r_ankle", dir: "medial", label: "Aprieta 5 segundos" }, { kind: "resist", at: "l_ankle", dir: "medial", label: "" }], text: "Pide que junte los tobillos con toda su fuerza durante 5 segundos y que puntúe el dolor de la ingle de 0 a 10." }],
    },
    text: { setup: "Paciente en supino con las piernas estiradas. El examinador, a los pies, resiste entre los tobillos.", look: "0-2 verde, 3-5 amarillo y 6-10 rojo, según el dolor en la ingle." },
    supuestos: ["Se dibujan las dos manos entre los tobillos; en el test se pone el antebrazo.", "Se marca el dolor en el lado derecho."],
  }],
  new_065: ["Fortin Finger Test", {
    view: "front", posture: "standing", side: "r",
    pain: ["r_hip"],
    script: {
      start: {},
      steps: [
        { to: { r_shoulder: { flex: -30, abd: 55, rot: 70 }, r_elbow: { flex: 100, pron: 40 } }, by: "patient", dur: 1.6, hold: 1, path: false, text: "Pide que señale con un dedo el punto exacto que más le duele." },
        { to: { r_shoulder: { flex: 0, abd: 10, rot: 0 }, r_elbow: { flex: 8, pron: -20 } }, by: "patient", dur: 1.2, hold: 0.2, path: false, text: "Más tarde, vuelve a pedírselo…" },
        { to: { r_shoulder: { flex: -30, abd: 55, rot: 70 }, r_elbow: { flex: 100, pron: 40 } }, by: "patient", dur: 1.6, hold: 1.2, path: false, text: "…y mira si señala el mismo punto, a menos de 1 cm de la espina ilíaca de detrás." },
      ],
    },
    camera: { from: [-0.35, 0.1, -1] },
    text: { setup: "Paciente de pie, de espaldas al examinador.", look: "Positivo si las dos veces señala el mismo punto, a menos de 1 cm de la espina ilíaca posterosuperior." },
    supuestos: ["El maniquí señala con la mano abierta, no con un dedo."],
  }],
  new_066: ["Batería aguda inguinal (Serner 2016)", {
    view: "front", posture: "supine", side: "r",
    hands: ["r_shank@0.85", "r_thigh@0.15"],
    grips: [{ kind: "grasp", face: "medial", stick: true }, { kind: "tips", face: "anterior" }],
    pain: ["r_thigh@0.08"],
    script: {
      start: { r_hip: { flex: 0, abd: 8, rot: 0 }, r_knee: { flex: 0 } },
      steps: [
        { by: "examiner", dur: 0.8, hold: 0.9, pain: true, marks: [{ kind: "push", at: "r_thigh@0.15", dir: "posterior", label: "Palpa los aductores" }], text: "Palpa los aductores cerca de la ingle y busca un dolor localizado." },
        { by: "patient", dur: 0.8, hold: 1.2, pain: true, marks: [{ kind: "resist", at: "r_shank@0.85", dir: "medial", label: "Cierra la pierna" }], text: "Pide que cierre la pierna mientras tú se lo impides." },
        { to: { r_hip: { abd: 35 } }, by: "examiner", dur: 1.8, hold: 1.2, pain: true, text: "Separa la pierna con suavidad hasta notar el estiramiento. Compara con el otro lado." },
      ],
    },
    text: { setup: "Paciente en supino. El examinador, al lado derecho: una mano palpa cerca de la ingle y la otra sujeta la pierna.", look: "Se busca dolor al palpar, al resistir o al estirar; si no duele al palpar, la lesión es menos probable." },
    supuestos: ["Solo se dibujan los aductores.", GRADOS],
  }],
};

/** De pie, con las palmas planas en el suelo y las rodillas estiradas. */
const PALMAS: BodyPose = { pelvis: { flex: 85 }, trunk: { flex: 50 }, neck: { flex: 0 }, r_hip: { flex: 85, abd: 3 }, l_hip: { flex: 85, abd: 3 }, r_knee: { flex: 0 }, l_knee: { flex: 0 }, r_shoulder: { flex: 128, abd: 4 }, l_shoulder: { flex: 128, abd: 4 }, r_elbow: { flex: 0, pron: 88 }, l_elbow: { flex: 0, pron: 88 }, r_wrist: { flex: -80 }, l_wrist: { flex: -80 } };

const general: Record<string, [string, FigureSpec]> = {
  new_110: ["Escala de Beighton (hiperlaxitud articular generalizada)", {
    view: "side", posture: "standing", side: "both", hypermobile: true,
    camera: { from: [0.9, 0.12, 0.42] },
    script: {
      start: { r_shoulder: { flex: 85, abd: 10, rot: -80 }, l_shoulder: { flex: 85, abd: 10, rot: -80 }, r_elbow: { flex: 10, pron: -80 }, l_elbow: { flex: 10, pron: -80 }, r_knee: { flex: 5 }, l_knee: { flex: 5 } },
      steps: [
        { to: { r_elbow: { flex: -15 }, l_elbow: { flex: -15 } }, by: "patient", dur: 1.4, hold: 1, label: "Codos: más de 10°", text: "Codos: ¿pasan de 10° de extensión? Un punto por cada lado." },
        { to: { r_shoulder: { flex: 0, abd: 10, rot: 0 }, l_shoulder: { flex: 0, abd: 10, rot: 0 }, r_elbow: { flex: 5, pron: 0 }, l_elbow: { flex: 5, pron: 0 } }, by: "patient", dur: 1.4, hold: 0.2, path: false, text: "Baja los brazos." },
        { to: { r_knee: { flex: -15 }, l_knee: { flex: -15 } }, by: "patient", dur: 1.4, hold: 1, label: "Rodillas: más de 10°", text: "Rodillas: ¿pasan de 10° de extensión? Un punto por cada lado." },
        { to: PALMAS, by: "patient", dur: 2.4, hold: 1.4, label: "Palmas al suelo", text: "Tronco: ¿apoya las palmas planas en el suelo con las rodillas estiradas? Un punto." },
      ],
    },
    text: { setup: "Paciente de pie y descalzo.", look: "Se suma un punto por cada hallazgo, hasta 9, y se mira con el corte de su edad." },
    supuestos: ["Se dibujan tres de las cinco maniobras (codos, rodillas y tronco). El meñique y el pulgar se explican en el texto: el muñeco no mueve los dedos uno a uno.", "Codos y rodillas a 15° de extensión, para enseñar un caso positivo.", "No se enseña la medida con goniómetro."],
  }],
  new_107: ["Monofilamento de 10 g (Semmes-Weinstein)", {
    view: "side", posture: "supine", side: "r",
    hands: ["r_foot@0.75"],
    grips: [{ kind: "tips", face: "caudal" }],
    pain: [],
    script: {
      start: { r_ankle: { flex: 0 } },
      steps: [{ by: "examiner", dur: 0.8, hold: 2, marks: [{ kind: "push", at: "r_foot@0.75", dir: "cranial", label: "Hasta que se doble" }], text: "Apoya el filamento recto en la planta 1-2 segundos, hasta que se doble un poco, y pide que avise cuando lo note. Repite en los demás puntos y en el otro pie." }],
    },
    text: { setup: "Paciente en supino, descalzo y con los ojos cerrados. El examinador, frente a la planta del pie.", look: "Anormal si no nota el toque en uno o más puntos, de forma repetida." },
    supuestos: ["No se dibuja el filamento: la mano marca el punto.", "Se dibuja un solo punto y un pie."],
  }],
  new_108: ["Diapasón de 128 Hz", {
    view: "side", posture: "supine", side: "r",
    hands: ["r_foot@0.95"],
    grips: [{ kind: "tips", face: "anterior" }],
    pain: [],
    script: {
      start: { r_ankle: { flex: 0 } },
      steps: [{ by: "examiner", dur: 0.8, hold: 2.2, marks: [{ kind: "push", at: "r_foot@0.95", dir: "posterior", label: "Apoya el diapasón" }], text: "Apoya la base del diapasón vibrando en el dorso del dedo gordo y pide que diga cuándo deja de notar la vibración. Compara con el otro pie." }],
    },
    text: { setup: "Paciente en supino, descalzo y con los ojos cerrados. El examinador, frente al pie.", look: "Anormal si no nota la vibración o la pierde mucho antes que en el otro lado." },
    supuestos: ["No se dibuja el diapasón: la mano marca el punto."],
  }],
};

const list = (region: Drawn["region"], o: Record<string, [string, FigureSpec]>): Drawn[] => Object.entries(o).map(([id, [name, f]]) => ({ id, name, region, figures: [f] }));

export const newFigures: Drawn[] = [
  ...list("hombro", hombro),
  ...list("cadera", cadera),
  ...list("codo", codo),
  ...list("muneca_mano", mano),
  ...list("tobillo_pie", tobillo),
  ...list("rodilla", rodilla),
  ...list("cervical", cervical),
  ...list("lumbar", lumbar),
  ...list("dorsal", dorsal),
  ...list("sacroiliaca", sacroiliaca),
  ...list("transversal", general),
];
