// Vídeos de los tests (dibujo animado con primeros planos de las manos), uno por figura: src/gallery/videos/<test>-<n>.mp4.
// Se graban con scripts/gallery-videos (ver README). Cada uno se baja solo al abrir su test y queda guardado para
// verlo sin conexión (vite.config.ts).
const files = import.meta.glob<string>("./videos/*.mp4", { eager: true, query: "?url", import: "default" });

/** Dirección del vídeo de una figura («rod-lachman-0») o null si aún no tiene. */
export const videoOf = (uid: string): string | null => files[`./videos/${uid}.mp4`] ?? null;
export const videoIds = () => Object.keys(files).map((f) => f.slice("./videos/".length, -".mp4".length));
