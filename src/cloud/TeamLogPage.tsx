// Ajustes → Equipo → Cambios del equipo: el registro que guarda el servidor de la clínica (src/cloud/teamLog.ts):
// altas, bajas y cambios de papel, nombre, borrado o recuperación de la clínica, la clave de recuperación, la copia o
// un archivo borrados, e intentos de entrar con el correo de alguien del equipo desde otra cuenta de Google. Sin
// ningún dato de pacientes. Solo para quien administra la clínica.
import { Navigate } from "react-router";
import { fmtDateTime } from "../app/format";
import { Page } from "../app/Page";
import { useAsync } from "../app/useAsync";
import { Alert } from "../ui/Alert";
import { Card } from "../ui/Card";
import { getToken } from "./auth";
import { useCloud } from "./cloudContext";
import { teamLogText } from "./teamLog";

export function TeamLogPage() {
  const cloud = useCloud();
  const clinic = cloud?.clinic;
  const api = cloud?.clinics;
  const log = useAsync(async () => {
    if (!clinic || !api) return null;
    const token = getToken();
    if (!token) throw new Error("Vuelve a entrar con Google para ver los cambios del equipo.");
    if (!navigator.onLine) throw new Error("Sin conexión: los cambios del equipo se ven con internet.");
    return api.log(token, clinic.id);
  }, [clinic?.id]);
  if (!cloud || !clinic || !api || clinic.role !== "admin") return <Navigate to="/ajustes/equipo" replace />;
  return (
    <Page title="Cambios del equipo" backTo="/ajustes/equipo" backLabel="Equipo">
      <p className="text-text-muted">
        Lo que se ha hecho en {clinic.name} en el servidor, y quién: altas y bajas, cambios de papel, borrados. Sin ningún dato de pacientes. Se guarda un año.
      </p>
      {log.error ? (
        <Alert tone="warning" title={log.error.message} />
      ) : log.loading ? (
        <p className="text-text-muted">Cargando…</p>
      ) : log.data === null ? (
        <Alert tone="info" title="El servidor aún no guarda estos cambios">
          Quien gestiona el servidor tiene que pegar el worker.js nuevo (Ajustes › Proveedor lo indica).
        </Alert>
      ) : !log.data?.length ? (
        <p className="text-text-muted">Aún no hay nada apuntado.</p>
      ) : (
        <Card className="p-0">
          <ul aria-label="Cambios del equipo" className="flex flex-col divide-y divide-border">
            {log.data.map((e, i) => (
              <li key={`${e.at}-${i}`} className={e.action === "otra_cuenta" ? "flex flex-col gap-0.5 bg-warning-soft px-3 py-2" : "flex flex-col gap-0.5 px-3 py-2"}>
                <span className="break-words">{teamLogText(e)}</span>
                <span className="text-sm text-text-muted">{fmtDateTime(e.at)}</span>
              </li>
            ))}
          </ul>
        </Card>
      )}
    </Page>
  );
}
