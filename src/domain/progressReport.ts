import { assessmentProtocols, skillAssessmentHistory } from "./assessments";
import { profileSkills } from "./skillProfile";
import { localDateKey } from "./planning";
import { normalizeHistoryCredit, type AppData } from "./model";
export type ReportPeriod = 7 | 30 | 90 | "all";
export function progressReport(data: AppData, period: ReportPeriod, now = new Date()) {
  const since =
    period === "all"
      ? -Infinity
      : new Date(now.getFullYear(), now.getMonth(), now.getDate() - period + 1).getTime();
  const inRange = (date: string) => {
    const t = Date.parse(date);
    return Number.isFinite(t) && t >= since && t <= now.getTime();
  };
  const sessions = data.history
    .map(normalizeHistoryCredit)
    .filter((h) => inRange(h.date) && h.seconds > 0)
    .sort((a, b) => Date.parse(b.date) - Date.parse(a.date));
  const tests = (data.assessments ?? []).filter((t) => inRange(t.date));
  const skills = profileSkills.map((skill) => {
    const history = skillAssessmentHistory(tests, skill.id);
    const latest = history.at(-1);
    const previous = history.at(-2);
    const measure = assessmentProtocols[skill.id].measure;
    const best = history.length
      ? history.reduce((a, b) =>
          (measure === "seconds" ? b.value < a.value : b.value > a.value) ? b : a,
        )
      : undefined;
    return {
      ...skill,
      latest,
      best,
      history,
      delta: latest && previous ? latest.score - previous.score : null,
    };
  });
  return {
    period,
    generatedAt: now.toISOString(),
    since: period === "all" ? null : new Date(since).toISOString(),
    sessions,
    skills,
    practicedDays: new Set(sessions.map((h) => localDateKey(new Date(h.date)))).size,
    complete: sessions.filter((h) => h.completed).length,
    seconds: sessions.reduce((sum, h) => sum + h.seconds, 0),
  };
}
export const escapeReportText = (value: string) =>
  value.replace(
    /[&<>"']/g,
    (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!,
  );
export function progressReportHtml(
  report: ReturnType<typeof progressReport>,
  includeLegacyTests = true,
) {
  const date = (v: string) => escapeReportText(new Date(v).toLocaleDateString());
  const rows = report.skills
    .map((skill) => {
      const p = assessmentProtocols[skill.id];
      return `<tr><th>${escapeReportText(p.title)}</th><td>${skill.latest ? `${skill.latest.value}${p.measure === "seconds" ? " s" : ""}` : "Not tested"}</td><td>${skill.best ? `${skill.best.value}${p.measure === "seconds" ? " s" : ""}` : "—"}</td><td>${skill.latest ? date(skill.latest.date) : "—"}</td></tr>`;
    })
    .join("");
  return `<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Breakaway practice report</title><style>body{font:16px/1.55 -apple-system,BlinkMacSystemFont,Arial,sans-serif;color:#14231c;max-width:760px;margin:40px auto;padding:0 24px}h1{font-size:30px;line-height:1.2}h2{font-size:20px;margin-top:32px}p{color:#46534a}table{width:100%;border-collapse:collapse}th,td{text-align:left;border-bottom:1px solid #d1dbd2;padding:12px 8px;vertical-align:top}th{font-weight:600}small{color:#46534a} @media print{body{margin:0}tr{break-inside:avoid}}</style><h1>Breakaway practice report</h1><p>${report.period === "all" ? "All saved history" : `Last ${report.period} calendar days`} · through ${date(report.generatedAt)}</p><p>${report.practicedDays} practice ${report.practicedDays === 1 ? "day" : "days"} · ${report.complete} completed ${report.complete === 1 ? "session" : "sessions"} · ${Math.floor(report.seconds / 60)} minutes logged</p>${includeLegacyTests ? `<h2>Self-recorded tests</h2><table><thead><tr><th>Test</th><th>Latest</th><th>Best in period</th><th>Date</th></tr></thead><tbody>${rows}</tbody></table><p><small>Results are self-recorded using app-defined protocols. They are not verified player ratings. Comparison requires the same setup; practice completion does not measure skill improvement.</small></p>` : ""}<h2>Practice history</h2>${
    report.sessions.length
      ? `<table><thead><tr><th>Date</th><th>Session</th><th>Time</th></tr></thead><tbody>${report.sessions
          .slice(0, 100)
          .map(
            (h) =>
              `<tr><td>${date(h.date)}</td><td>${h.completed ? "Complete" : "Saved"} · ${h.done}/${h.total} drills</td><td>${Math.floor(h.seconds / 60)}:${String(Math.floor(h.seconds % 60)).padStart(2, "0")}</td></tr>`,
          )
          .join("")}</tbody></table>`
      : "<p>No practice logged in this period.</p>"
  }${report.sessions.length > 100 ? "<p>Latest 100 sessions shown.</p>" : ""}<p><small>Private notes, accounts and video clips are excluded.</small></p></html>`;
}
