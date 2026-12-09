// Isolated localhost:8086 preview only; replaces fixtures in this browser context.
// Playwright CLI reads this file as a function expression.
// prettier-ignore
async (page) => {
  const requests = [];
  page.on("request", (request) => requests.push(request.url()));
  const checks = [],
    timings = {};
  const check = (value, label) => {
    if (!value) throw Error(label);
    checks.push(label);
  };
  await page.setViewportSize({ width: 390, height: 844 });
  await page.emulateMedia({ reducedMotion: "reduce" });
  const fixture = {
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
  const seed = async (data) => {
    await page.evaluate(
      (data) => localStorage.setItem("player-accelerator-v1", JSON.stringify(data)),
      data,
    );
    await page.reload();
    await page.getByRole("tab", { name: "Train", exact: true }).waitFor();
  };
  await seed(fixture);
  await page.getByRole("tab", { name: "Drills", exact: true }).click();
  check(
    (await page.locator("video,iframe").count()) === 0,
    "Library rows mount no players",
  );
  await page.getByRole("button", { name: /View Sole rolls/ }).click();
  await page.getByRole("button", { name: "Play demo", exact: true }).waitFor();
  await page.waitForFunction(() => document.querySelector("video")?.readyState >= 2);
  check(
    (await page.locator("video").count()) === 1,
    "One local player in drill guidance",
  );
  check(await page.locator("video").evaluate((v) => v.paused), "Demo starts paused");
  const start = Date.now();
  await page.getByRole("button", { name: "Play demo", exact: true }).click();
  await page.waitForFunction(() => {
    const v = document.querySelector("video");
    return v && !v.paused && v.currentTime > 0;
  });
  timings.explicitPlayUntilTimeAdvancesMs = Date.now() - start;
  await page.getByRole("button", { name: "Slow · 0.5×", exact: true }).click();
  check(
    await page.locator("video").evaluate((v) => v.playbackRate === 0.5),
    "Half speed reaches media element",
  );
  await page.getByRole("button", { name: "Back", exact: true }).click();
  await page.getByRole("tab", { name: "Drills", exact: true }).waitFor();
  check(
    (await page.locator("video,iframe").count()) === 0,
    "Leaving drill detail removes player elements",
  );
  await page.getByRole("tab", { name: "Plan", exact: true }).click();
  await page.getByRole("button", { name: /^(?:Start session|Train now)$/, exact: true }).click();
  await page.getByRole("button", { name: "Warm-up done", exact: true }).click();
  await page.getByRole("button", { name: /^Start Sole rolls,/ }).click();
  check(
    (await page.locator("video,iframe").count()) === 0,
    "Running practice mounts no guidance media",
  );
  await page.getByRole("button", { name: "Pause practice timer", exact: true }).click();
  check(
    await page
      .getByRole("button", { name: "Resume practice timer", exact: true })
      .isVisible(),
    "Practice pause remains immediately actionable",
  );
  await seed(fixture);
  await page.keyboard.press("Tab");
  const focused = await page.evaluate(() => {
    const e = document.activeElement,
      s = getComputedStyle(e);
    return {
      role: e.getAttribute("role"),
      label: e.getAttribute("aria-label") || e.textContent.trim(),
      outline: s.outlineStyle,
      width: s.outlineWidth,
    };
  });
  check(
    Boolean(focused.label) && focused.outline !== "none" && focused.width !== "0px",
    "Keyboard focus has a visible outline",
  );
  await page.getByRole("tab", { name: "Progress", exact: true }).click();
  await page.getByRole("button", { name: "All skill tests", exact: true }).click();
  await page.getByRole("button", { name: /Passing, not tested/ }).focus();
  await page.keyboard.press("Enter");
  check(
    await page.getByRole("button", { name: "Start assessment", exact: true }).isVisible(),
    "Keyboard Enter opens selected skill assessment",
  );
  const large = {
    ...fixture,
    history: Array.from({ length: 1000 }, (_, i) => ({
      id: `load-${i}`,
      date: new Date(Date.UTC(2026, 10, 15, 12, 0, -i)).toISOString(),
      seconds: 600,
      done: 2,
      skipped: 0,
      total: 2,
      completed: true,
    })),
    assessments: Array.from({ length: 600 }, (_, i) => ({
      id: `test-${i}`,
      date: new Date(Date.UTC(2026, 10, 15, 12, 0, -i)).toISOString(),
      skill: ["pace", "shooting", "passing", "dribbling", "defending", "physical"][i % 6],
      protocolVersion: 1,
      value: [4, 7, 14, 18, 12, 60][i % 6],
    })),
  };
  const load = Date.now();
  await seed(large);
  timings.largeFixtureReloadToTrainMs = Date.now() - load;
  await page.getByRole("tab", { name: "Progress", exact: true }).click();
  const reportStart = Date.now();
  await page.getByRole("button", { name: "Results & reports", exact: true }).click();
  await page.getByText(/1,?000 completed sessions/).waitFor();
  timings.largeFixtureReportNavigationMs = Date.now() - reportStart;
  check(
    await page.evaluate(
      () =>
        JSON.parse(localStorage.getItem("player-accelerator-v1")).history.length === 1000,
    ),
    "Large fixture retains 1000 actual session rows",
  );
  const resources = await page.evaluate(() => {
    const rows = performance.getEntriesByType("resource");
    return {
      count: rows.length,
      transferBytes: rows.reduce((a, r) => a + r.transferSize, 0),
      videoResources: rows.filter((r) => /\.mp4(?:\?|$)/.test(r.name)).length,
      remoteProviders: rows
        .filter((r) => /youtube|googlevideo|vimeo/.test(r.name))
        .map((r) => r.name),
    };
  });
  resources.providerRequestsAcrossFlow = requests.filter((url) =>
    /youtube|googlevideo|vimeo/.test(url),
  );
  resources.videoRequestsAcrossFlow = requests.filter((url) =>
    /\.mp4(?:\?|$)/.test(url),
  ).length;
  check(
    resources.providerRequestsAcrossFlow.length === 0,
    "No online provider requested during local practice/report flows",
  );
  const result = {
    environment:
      "Chromium Expo DEVELOPMENT web; warmed local server/cache; single sample, not a native benchmark or speedup claim",
    checks,
    timings,
    focused,
    resources,
  };
  await page.evaluate(
    (result) =>
      sessionStorage.setItem("media-performance-result", JSON.stringify(result)),
    result,
  );
  return result;
}
