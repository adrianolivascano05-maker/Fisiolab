// El programa que pone el servidor en Cloudflare desde GitHub (tools/deploy-worker.mjs), con un Cloudflare de mentira.
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { deploy, statements, versionOf } from "../tools/deploy-worker.mjs";

const read = (f: string) => readFileSync(new URL(f, import.meta.url), "utf8");
const worker = read("./worker.js");
const schema = read("./schema.sql");

function fake(opts: { fail?: RegExp; health?: unknown } = {}) {
  const calls: { what: string; body?: unknown }[] = [];
  const call = (async (url: string, init: RequestInit = {}) => {
    const what = `${init.method ?? "GET"} ${url.replace("https://api.cloudflare.com/client/v4/accounts/cuenta", "")}`;
    calls.push({ what, body: init.body });
    if (url === "https://servidor/v1/salud") return Response.json(opts.health ?? { ok: true, version: versionOf(worker) });
    expect(new Headers(init.headers).get("Authorization")).toBe("Bearer clave");
    if (opts.fail?.test(what)) return Response.json({ success: false, errors: [{ message: "no" }] }, { status: 403 });
    const result = what.includes("time_travel") ? { bookmark: "marca-1" } : what.includes("?name=") ? [{ name: "cenit-datos-pruebas", uuid: "otra" }, { name: "cenit-datos", uuid: "base" }] : {};
    return Response.json({ success: true, result });
  }) as typeof fetch;
  const log: string[] = [];
  const run = () => deploy({ account: "cuenta", token: "clave", healthUrl: "https://servidor/v1/salud", worker, schema, fetch: call, log: (s) => log.push(s), wait: async () => {} });
  return { calls, log, run };
}

describe("poner el servidor desde GitHub", () => {
  it("apunta el punto de vuelta, crea las tablas, sube solo el código y comprueba la versión, en ese orden", async () => {
    const f = fake();
    expect(await f.run()).toBe(versionOf(worker));
    const kinds = f.calls.map((c) => c.what);
    expect(kinds[1]).toBe("GET /d1/database/base/time_travel/bookmark");
    const queries = kinds.filter((k) => k === "POST /d1/database/base/query");
    expect(queries).toHaveLength(statements(schema).length);
    expect(kinds.indexOf("PUT /workers/scripts/cenit-datos/content")).toBe(2 + queries.length);
    expect(kinds.at(-1)).toBe("GET https://servidor/v1/salud");
    const form = f.calls.find((c) => c.what.startsWith("PUT"))!.body as FormData;
    expect([...form.keys()]).toEqual(["metadata", "worker.js"]);
    expect(await (form.get("worker.js") as File).text()).toBe(worker);
    expect(JSON.parse(await (form.get("metadata") as File).text())).toEqual({ main_module: "worker.js" });
    expect(f.log.join("\n")).toContain("marca-1");
    expect(f.log.join("\n")).not.toContain("clave");
  });

  it("si falla una tabla, no sube el código; si la versión no llega, lo dice y explica cómo volver", async () => {
    const f = fake({ fail: /query/ });
    await expect(f.run()).rejects.toThrow(/no ha aceptado POST/);
    expect(f.calls.some((c) => c.what.startsWith("PUT"))).toBe(false);
    await expect(fake({ health: { ok: false, version: versionOf(worker) } }).run()).rejects.toThrow(/Rollback/);
  });

  it("schema.sql solo puede crear lo que no exista", () => {
    expect(statements(schema).length).toBeGreaterThan(15);
    expect(() => statements("CREATE TABLE IF NOT EXISTS a (b TEXT); -- nota; con punto y coma\nDROP TABLE a;")).toThrow(/DROP TABLE a/);
  });
});
