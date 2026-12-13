import {
  escapeReportText as escape,
  progressReportHtml,
  type progressReport,
} from "../domain/progressReport";
import { presentAssessmentProtocol } from "./progressCopy";
import { countLabel } from "./templates";
import { formatNumber, type Locale } from "./catalog";
/** Render-only exported report; personal notebook entries and video data never enter it. */
export function renderProgressReport(
  report: ReturnType<typeof progressReport>,
  locale: Locale,
  includeLegacyTests = true,
) {
  if (locale !== "es") return progressReportHtml(report, includeLegacyTests);
  const date = (value: string) => escape(new Date(value).toLocaleDateString(locale));
  const raw = (value: number) => escape(formatNumber(value, locale));
  const rows = report.skills
    .map((skill) => {
      const protocol = presentAssessmentProtocol(skill.id, locale);
      const unit = protocol.measure === "seconds" ? " s" : "";
      return `<tr><th>${escape(protocol.title)}</th><td>${skill.latest ? raw(skill.latest.value) + unit : "Sin evaluar"}</td><td>${skill.best ? raw(skill.best.value) + unit : "—"}</td><td>${skill.latest ? date(skill.latest.date) : "—"}</td></tr>`;
    })
    .join("");
  const sessions = report.sessions
    .slice(0, 100)
    .map(
      (session) =>
        `<tr><td>${date(session.date)}</td><td>${session.completed ? "Completa" : "Guardada"} · ${raw(session.done)}/${raw(session.total)} ejercicios</td><td>${Math.floor(session.seconds / 60)}:${String(Math.floor(session.seconds % 60)).padStart(2, "0")}</td></tr>`,
    )
    .join("");
  return `<!doctype html><html lang="es"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Informe de práctica de Breakaway</title><style>body{font:16px/1.55 -apple-system,BlinkMacSystemFont,Arial,sans-serif;color:#14231c;max-width:760px;margin:40px auto;padding:0 24px}h1{font-size:30px;line-height:1.2}h2{font-size:20px;margin-top:32px}p{color:#46534a}table{width:100%;border-collapse:collapse}th,td{text-align:left;border-bottom:1px solid #d1dbd2;padding:12px 8px;vertical-align:top}th{font-weight:600}small{color:#46534a}@media print{body{margin:0}tr{break-inside:avoid}}</style><h1>Informe de práctica de Breakaway</h1><p>${report.period === "all" ? "Todo el historial guardado" : `Últimos ${raw(report.period)} días naturales`} · hasta ${date(report.generatedAt)}</p><p>${escape(countLabel(report.practicedDays, "practiceDays", locale))} · ${escape(countLabel(report.complete, "completedSessions", locale))} · ${escape(countLabel(Math.floor(report.seconds / 60), "loggedMinutes", locale))}</p>${includeLegacyTests ? `<h2>Pruebas registradas por ti</h2><table><thead><tr><th>Prueba</th><th>Más reciente</th><th>Mejor del periodo</th><th>Fecha</th></tr></thead><tbody>${rows}</tbody></table><p><small>Los resultados se registran manualmente siguiendo los protocolos de la aplicación. No son valoraciones verificadas del jugador. Para comparar resultados, usa la misma preparación; completar una práctica no mide la mejora de habilidad.</small></p>` : ""}<h2>Historial de práctica</h2>${sessions ? `<table><thead><tr><th>Fecha</th><th>Sesión</th><th>Tiempo</th></tr></thead><tbody>${sessions}</tbody></table>` : "<p>No hay práctica registrada en este periodo.</p>"}${report.sessions.length > 100 ? "<p>Se muestran las 100 sesiones más recientes.</p>" : ""}<p><small>Se excluyen las notas privadas, las cuentas y los vídeos.</small></p></html>`;
}
