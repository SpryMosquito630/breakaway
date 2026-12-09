import type { StaffContent } from "../../src/domain/staffContent";
const escape = (v: string) =>
  v.replace(
    /[&<>"']/g,
    (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!,
  );
export function renderContentPreview(c: StaffContent): string {
  const e = escape;
  return `<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'; img-src 'self' file:; media-src 'self' file:"><title>${e(c.id)} — staff content preview</title><style>
:root{color-scheme:light;font-family:system-ui,sans-serif;color:#182b23;background:#f5f6f2}*{box-sizing:border-box}body{margin:0 auto;padding:36px 24px 80px;max-width:1100px}h1{font-size:2rem;line-height:1.15;letter-spacing:-.025em}h2{font-size:1.45rem;margin-top:36px}h3{font-size:1.15rem;margin:24px 0 12px}p,li{line-height:1.6;max-width:75ch}header{border-bottom:1px solid #b6c1b7;padding-bottom:20px}.meta{color:#42564a}article{padding:4px 0 28px;border-bottom:1px solid #b6c1b7}details{padding:16px 0;border-top:1px solid #d0d7ce}summary{cursor:pointer;min-height:44px;font-weight:650;line-height:1.5}summary:focus-visible,a:focus-visible{outline:3px solid #1b6844;outline-offset:4px}a{color:#155839;text-underline-offset:.2em;overflow-wrap:anywhere}img,video{max-width:100%;max-height:400px}code{overflow-wrap:anywhere}::selection{background:#c2e8c7}footer{margin-top:36px} @media(max-width:540px){body{padding:24px 16px}h1{font-size:1.65rem}}@media print{details{break-inside:avoid}body{padding:0}}
</style><header><h1>Staff content preview</h1><p class="meta">${e(c.id)} · Revision ${c.revision} · ${e(c.status)}<br>Authored by ${e(c.author)} · ${e(c.updatedAt)}</p><p>${e(c.changeNote)}</p><p>This local review artifact does not change the player catalog. Open each drill to review the selected stage and setup.</p></header><main>${c.programs
    .map(
      (p) =>
        `<section><h2>${e(p.name)}</h2><p>${e(p.description)}</p>${p.weeks
          .map(
            (w, i) =>
              `<article><h3>Week ${i + 1}: ${e(w.title)}</h3><p>${e(w.goal)}</p><p><strong>Practice rule:</strong> ${e(w.rule)}</p>${w.drills
                .map((ref) => {
                  const d = c.drills.find((d) => d.id === ref.drillId)!;
                  const s = d.stages.find((s) => s.stage === ref.stage)!;
                  return `<details open><summary>${e(d.name)} · Stage ${s.stage}: ${e(s.label)}</summary><p><strong>Setup:</strong> ${e(d.setup.space)} · ${d.setup.equipment.map(e).join(", ")}<br>${e(d.setup.instructions)}</p><p><strong>Target:</strong> ${e(s.target)}<br><strong>Cue:</strong> ${e(s.cue)}</p><ol>${s.steps.map((step) => `<li>${e(step)}</li>`).join("")}</ol><p><strong>Reminder:</strong> ${e(s.tip)}</p>${
                    d.mediaIds.length
                      ? d.mediaIds
                          .map((id) => {
                            const m = c.media.find((m) => m.id === id)!;
                            const src =
                              "../../../../" +
                              m.file.split("/").map(encodeURIComponent).join("/");
                            return `<figure>${m.kind === "video" ? `<video controls preload="none" src="${e(src)}"></video>` : `<img src="${e(src)}" alt="${e(d.name)} reference">`}<figcaption>${e(m.attribution)} — ${e(m.license)}. <a href="${e(m.sourceUrl)}">Source</a> · <a href="${e(m.licenseUrl)}">License</a> · <a href="${e(m.evidenceUrl)}">Evidence</a><p>Reviewed by ${e(m.reviewedBy)} on ${e(m.reviewedAt)}. ${e(m.rightsNotes)}</p></figcaption></figure>`;
                          })
                          .join("")
                      : '<p class="meta">No media assigned. Written instructions are the reference.</p>'
                  }</details>`;
                })
                .join("")}</article>`,
          )
          .join("")}</section>`,
    )
    .join(
      "",
    )}</main><footer><p>${c.drills.length} authored drills · ${c.media.length} media records. Media hashes were verified when this preview was generated. License evidence remains a staff review responsibility.</p></footer></html>`;
}
