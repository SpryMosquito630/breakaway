// Isolated preview only. Run with playwright-cli -s=visual-overnight run-code --filename tools/qa/visual-regression.js
// Writes candidates, never approved goldens. Review screenshots and use compare-visuals.py for subsequent runs.
// Playwright CLI reads this file as a function expression.
// prettier-ignore
async (page) => {
  const out =
    (await page.evaluate(() => sessionStorage.getItem("visual-output-directory"))) ||
    "output/playwright/visual-2026-11-17";
  const selectedScenes = await page.evaluate(() =>
    JSON.parse(sessionStorage.getItem("visual-capture-scenes") || "null"),
  );
  const results = [];
  const consoleErrors = [];
  page.on("pageerror", (e) => consoleErrors.push(String(e)));
  page.on("console", (m) => {
    if (m.type() === "error") consoleErrors.push(m.text());
  });
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.clock.install({ time: new Date("2026-11-16T12:00:00-08:00") });
  const base = {
    version: 1,
    onboarded: true,
    planCustomized: true,
    profile: {
      goal: "Ball control",
      experience: "New to training",
      days: ["Mon", "Wed", "Fri"],
      minutes: 15,
      gear: [],
      space: "Small space",
    },
    plan: ["sole", "inside"],
    active: null,
    history: [],
    benchmarks: [],
    assessments: [],
  };
  const populated = {
    ...base,
    assessments: Object.entries({
      pace: 4,
      shooting: 7,
      passing: 14,
      dribbling: 18,
      defending: 12,
      physical: 60,
    }).map(([skill, value], i) => ({
      id: `qa-${i}`,
      date: "2026-11-15T12:00:00.000Z",
      skill,
      value,
      protocolVersion: 1,
    })),
    history: [
      {
        id: "qa-session",
        date: "2026-11-15T12:00:00.000Z",
        seconds: 600,
        done: 2,
        skipped: 0,
        total: 2,
        completed: true,
      },
    ],
    benchmarks: [
      { id: "touch1", date: "2026-11-14T12:00:00.000Z", count: 40 },
      { id: "touch2", date: "2026-11-15T12:00:00.000Z", count: 52 },
    ],
    customDrills: [
      {
        id: "custom-qa-long",
        name: "Receive across your body and pass with your less comfortable foot",
        skill: "Ball control",
        gear: [],
        space: "Small space",
        level: "New to training",
        cue: "Keep the first touch close and look up before the pass.",
        steps: ["Receive with control.", "Pass into clear space."],
        tip: "Use a clear area.",
      },
    ],
  };
  const audit = () => {
    const visible = (e) => {
      const r = e.getBoundingClientRect();
      const s = getComputedStyle(e);
      return (
        r.width > 0 &&
        r.height > 0 &&
        s.visibility !== "hidden" &&
        s.display !== "none" &&
        !e.closest('[aria-hidden="true"]')
      );
    };
    const label = (e) =>
      e.getAttribute("aria-label") ||
      e.textContent?.trim().slice(0, 100) ||
      e.getAttribute("placeholder") ||
      "";
    const controls = [
      ...document.querySelectorAll('[role="button"],[role="tab"],button,input,textarea'),
    ].filter(visible);
    const undersized = controls
      .map((e) => ({
        name: label(e),
        width: e.getBoundingClientRect().width,
        height: e.getBoundingClientRect().height,
      }))
      .filter((e) => e.width < 43.5 || e.height < 43.5);
    const overflow = [...document.querySelectorAll("body *")]
      .filter(visible)
      .filter((e) => {
        const r = e.getBoundingClientRect();
        return r.left < -1 || r.right > innerWidth + 1;
      })
      .slice(0, 12)
      .map((e) => ({
        tag: e.tagName,
        name: label(e),
        left: e.getBoundingClientRect().left,
        right: e.getBoundingClientRect().right,
      }));
    const rgb = (s) => {
      const m = s.match(/[\d.]+/g);
      return m ? m.map(Number) : [0, 0, 0, 0];
    };
    const blend = (fg, bg) => {
      const a = fg[3] ?? 1;
      return [0, 1, 2].map((i) => fg[i] * a + bg[i] * (1 - a));
    };
    const lum = (c) =>
      c
        .slice(0, 3)
        .map((v) => {
          v /= 255;
          return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
        })
        .reduce((a, v, i) => a + v * [0.2126, 0.7152, 0.0722][i], 0);
    const contrast = [];
    for (const e of document.querySelectorAll("body *")) {
      if (
        !visible(e) ||
        ![...e.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim()) ||
        e.closest('[aria-disabled="true"]')
      )
        continue;
      const st = getComputedStyle(e);
      let bg = [255, 255, 255];
      const parents = [];
      for (let p = e; p; p = p.parentElement) parents.push(p);
      for (const p of parents.reverse())
        bg = blend(rgb(getComputedStyle(p).backgroundColor), bg);
      const fg = blend(rgb(st.color), bg);
      const a = lum(fg),
        b = lum(bg),
        ratio = (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
      const large =
        parseFloat(st.fontSize) >= 24 ||
        (parseFloat(st.fontSize) >= 18.66 && parseInt(st.fontWeight) >= 700);
      if (ratio < (large ? 3 : 4.5) - 0.03)
        contrast.push({
          text: label(e),
          ratio: +ratio.toFixed(2),
          size: st.fontSize,
          color: st.color,
          bg,
        });
    }
    return {
      viewport: { width: innerWidth, height: innerHeight },
      documentOverflow: document.documentElement.scrollWidth > innerWidth,
      overflow,
      undersized,
      unnamed: controls.filter((e) => !label(e)).length,
      contrast,
      videoCount: document.querySelectorAll("video,iframe").length,
      activeAnimations: document.getAnimations().filter((a) => a.playState === "running")
        .length,
    };
  };
  const seed = async (theme, data) => {
    await page.evaluate(
      ({ theme, data }) => {
        localStorage.setItem("player-accelerator-v1", JSON.stringify(data));
        localStorage.setItem("breakaway-appearance-v1", theme);
      },
      { theme, data },
    );
    await page.reload();
    await page.getByRole("tab", { name: "Train", exact: true }).waitFor();
    await page.evaluate(() => document.fonts.ready);
  };
  const capture = async (name) => {
    if (selectedScenes && !selectedScenes.some((scene) => name.endsWith(`-${scene}`)))
      return;
    await page.waitForTimeout(500);
    await page.mouse.click(1, 1);
    const metrics = await page.evaluate(audit);
    await page.screenshot({ path: `${out}/${name}.png`, animations: "disabled" });
    results.push({ name, ...metrics });
  };
  for (const width of [320, 390, 768])
    for (const theme of ["dark", "light"]) {
      await page.setViewportSize({ width, height: 844 });
      await seed(theme, populated);
      await capture(`${width}-${theme}-train`);
      await page.getByRole("tab", { name: "Drills", exact: true }).click();
      await page.getByRole("button", { name: "All", exact: true }).click();
      await page
        .getByRole("textbox", { name: "Search drills", exact: true })
        .fill("Receive across");
      await page
        .getByRole("button", {
          name: /View Receive across your body and pass with your less comfortable foot/,
        })
        .waitFor();
      await capture(`${width}-${theme}-library-long`);
      await page.getByRole("tab", { name: "Progress", exact: true }).click();
      await capture(`${width}-${theme}-progress-full`);
      await page.getByRole("button", { name: "Results & reports", exact: true }).click();
      await capture(`${width}-${theme}-report-full`);
      await seed(theme, base);
      await page.getByRole("tab", { name: "Progress", exact: true }).click();
      await capture(`${width}-${theme}-progress-empty`);
      await page.getByRole("button", { name: "Practice notebook", exact: true }).click();
      await capture(`${width}-${theme}-notebook-empty`);
    }
  const report = {
    environment:
      "Chromium / Expo development web preview, 844px height; reduced-motion; viewport CSS pixels; no native claims",
    results,
    consoleErrors,
  };
  await page.evaluate(
    (report) =>
      sessionStorage.setItem("visual-regression-result", JSON.stringify(report)),
    report,
  );
  return report;
}
