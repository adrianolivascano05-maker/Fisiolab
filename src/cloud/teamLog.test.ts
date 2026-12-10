// El registro de la clínica (teamLog.ts): cada línea en una frase y el aviso de cuentas de Google distintas.
import { describe, expect, it } from "vitest";
import { otherAccountAttempts, teamLogText } from "./teamLog";

describe("registro de la clínica", () => {
  it("cada línea en una frase", () => {
    expect(teamLogText({ at: "", actor: "ana@x.es", action: "baja", target: "eva@x.es" })).toBe("ana@x.es quitó del equipo a eva@x.es");
    expect(teamLogText({ at: "", actor: "eva@x.es", action: "otra_cuenta", target: "" })).toContain("desde otra cuenta de Google");
    expect(teamLogText({ at: "", actor: "ana@x.es", action: "nuevo", target: "" })).toBe("ana@x.es: nuevo");
  });
  it("el aviso: los correos con intentos desde otra cuenta en los últimos 30 días, una vez cada uno", () => {
    const now = Date.parse("2026-12-09T12:00:00Z");
    const at = (d: number) => new Date(now - d * 86_400_000).toISOString();
    expect(
      otherAccountAttempts(
        [
          { at: at(1), actor: "eva@x.es", action: "otra_cuenta", target: "" },
          { at: at(2), actor: "eva@x.es", action: "otra_cuenta", target: "" },
          { at: at(40), actor: "luis@x.es", action: "otra_cuenta", target: "" },
          { at: at(1), actor: "ana@x.es", action: "baja", target: "eva@x.es" },
        ],
        now,
      ),
    ).toEqual(["eva@x.es"]);
  });
});
