import { readFileSync, statSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { drawn as tests } from "./data/figuras";
import { videoKey } from "./three/cameras";
import { videoIds, videoOf } from "./videos";

const KEYS = JSON.parse(readFileSync("src/gallery/videos/claves.json", "utf8")) as Record<string, string>;
const figures = tests.flatMap((t) => t.figures.map((f, i) => ({ uid: `${t.id}-${i}`, f })));

describe("vídeos de los tests", () => {
  it("cada figura tiene el suyo, y ninguno sobra", () => {
    expect(videoIds().sort()).toEqual(figures.map((x) => x.uid).sort());
    expect(videoOf("no-existe-0")).toBeNull();
  });

  it("ninguno se ha quedado viejo (si falla: node scripts/gallery-videos/grabar.mjs <ids>)", () => {
    expect(figures.filter((x) => KEYS[x.uid] !== videoKey(x.f)).map((x) => x.uid)).toEqual([]);
  });

  it("pesan poco: se bajan de uno en uno con datos del móvil", () => {
    expect(videoIds().filter((id) => statSync(`src/gallery/videos/${id}.mp4`).size > 400 * 1024)).toEqual([]);
  });
});
