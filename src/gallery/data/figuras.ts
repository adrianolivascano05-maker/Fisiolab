// Todo lo que tiene figura: las fichas de la Biblioteca y los tests nuevos de la revisión. Lo usan el grabador de
// vídeos, las tablas (cámaras y colocaciones) y las pruebas, para que nada se quede sin revisar.
import type { FigureSpec } from "../figure";
import type { RegionId } from "../types";
import { tests } from "./index";
import { newFigures } from "./nuevos";

export type Drawn = { id: string; name: string; region: RegionId | "transversal"; figures: FigureSpec[] };
export const drawn: Drawn[] = [...tests, ...newFigures];
