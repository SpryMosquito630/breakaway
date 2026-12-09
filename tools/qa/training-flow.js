// Run against an isolated browser session on the local preview:
// playwright-cli -s=training-flow run-code --filename tools/qa/training-flow.js
// Browser storage is replaced with explicit test fixtures in THIS browser context only.
// Playwright CLI reads this file as a function expression.
// prettier-ignore
async (page) => {
  const checks = [];
  const runId = `training-${Math.random().toString(36).slice(2)}`;
  await page.evaluate(() => sessionStorage.removeItem("training-flow-result"));
  const check = (ok, label) => {
    if (!ok) throw new Error(label);
    checks.push(label);
  };
  const saved = () =>
    page.evaluate(() => JSON.parse(localStorage.getItem("player-accelerator-v1")));
  const button = (name) => page.getByRole("button", { name, exact: true });
  const seed = async (minutes, ids) => {
    await page.evaluate(
      ({ minutes, ids }) =>
        localStorage.setItem(
          "player-accelerator-v1",
          JSON.stringify({
            version: 1,
            onboarded: true,
            planCustomized: true,
            profile: {
              goal: "Ball control",
              experience: "New to training",
              days: ["Mon", "Wed", "Fri"],
              minutes: minutes === 10 ? 15 : minutes,
              gear: [],
              space: "Small space",
            },
            plan: ids,
            active: null,
            history: [],
            benchmarks: [],
            assessments: [],
            ...(minutes === 10
              ? {
                  todaySession: {
                    date: new Date().toLocaleDateString("en-CA"),
                    minutes: 10,
                  },
                }
              : {}),
          }),
        ),
      { minutes, ids },
    );
    await page.reload();
    await button(/^(?:Start session|Train now)$/).waitFor();
  };
  const setup = async () => {
    await button(/^(?:Start session|Train now)$/).click();
    check((await saved()).active.warmed === false, "Start opens untimed warm-up");
    await button("Warm-up done").click();
    check(
      (await saved()).active.running === false,
      "Warm-up completion opens setup without starting time",
    );
    await page.getByRole("button", { name: /^Start Sole rolls,/ }).click();
  };
  await page.clock.install();
  await page.setViewportSize({ width: 390, height: 844 });
  await seed(10, ["sole", "inside"]);
  await setup();
  await page.clock.fastForward(2200);
  await button("Pause practice timer").click();
  const first = (await saved()).active.elapsed;
  check(first >= 2 && first < 4, "Running practice records real clock delta");
  await page.clock.fastForward(60000);
  check(
    (await saved()).active.elapsed === first,
    "Paused practice excludes waiting time",
  );
  await button("Resume practice timer").click();
  await page.clock.fastForward(2200);
  await button("Pause practice timer").click();
  check((await saved()).active.elapsed >= first + 2, "Resume continues the same drill");
  await button("Skip drill").click();
  check(
    (await saved()).active.index === 1 && !(await saved()).active.running,
    "Skip opens next drill setup without auto-start",
  );
  await page.getByRole("button", { name: /^Start Inside touches,/ }).click();
  await page.clock.fastForward(1100);
  page.once("dialog", (dialog) => dialog.dismiss());
  await button("End session").click();
  check(
    (await saved()).active !== null && (await saved()).history.length === 0,
    "Cancel early-end retains paused active session without history",
  );
  page.once("dialog", (dialog) => dialog.accept());
  await button("End session").click();
  await button("Done").waitFor();
  const ended = await saved();
  check(
    !ended.active && ended.history.length === 1 && !ended.history[0].completed,
    "Confirm early-end saves exactly one partial recap",
  );
  await button("Challenging").click();
  check(
    (await saved()).history[0].effort === "Challenging",
    "Recap effort attaches to saved practice",
  );
  check(
    await page.getByText("2 partial drills.", { exact: true }).isVisible(),
    "Recap includes both saved partial drill results",
  );
  await page.screenshot({ path: "work/qa-training-session-recap.png" });
  await seed(30, ["sole", "inside"]);
  await setup();
  const duration = (await saved()).active.duration;
  check(
    duration === 840,
    "Thirty-minute two-drill session freezes fourteen-minute blocks",
  );
  await page.clock.fastForward((duration + 1) * 1000);
  check(
    (await saved()).active.index === 0 && !(await saved()).active.running,
    "Expired long block stops once on the current drill",
  );
  await page.getByRole("button", { name: /^Next drill, Inside touches/ }).click();
  check(
    (await saved()).active.index === 1 && !(await saved()).active.running,
    "Next after completion still opens untimed setup",
  );
  await page.getByRole("button", { name: /^Start Inside touches,/ }).click();
  await page.clock.fastForward((duration + 1) * 1000);
  await button("Finish and save session").click();
  await button("Done").waitFor();
  const full = await saved();
  check(
    full.history.length === 1 && full.history[0].completed && full.history[0].done === 2,
    "Full two-drill session saves one completed recap",
  );
  check(
    full.history[0].seconds === 1680,
    "Saved thirty-minute plan counts drill time only, excluding untimed warm-up",
  );
  await button("Done").click();
  await page.getByRole("tab", { name: "Progress", exact: true }).click();
  await button("All skill tests").click();
  await page.getByRole("button", { name: /Passing, not tested/ }).click();
  check(
    await button("Start assessment").isDisabled(),
    "Assessment requires setup confirmation",
  );
  await button("Confirm I have the required setup").click();
  await button("Start assessment").click();
  await button("Cancel test").click();
  check((await saved()).assessments.length === 0, "Cancelled assessment saves no score");
  await button("Start assessment").click();
  await page.clock.fastForward(3200);
  await button("All attempts complete").click();
  const entry = page.getByRole("textbox");
  await entry.fill("21");
  check(
    await button("Save test score").isDisabled(),
    "Passing test rejects above-protocol attempt count",
  );
  await entry.fill("10");
  await button("Save test score").click();
  const scores = (await saved()).assessments;
  check(
    scores.length === 1 && scores[0].skill === "passing" && scores[0].value === 10,
    "Actual passing result saves one raw versioned test",
  );
  check(
    !Object.hasOwn(scores[0], "score"),
    "Saved result does not trust a client-authored rating",
  );
  await page.screenshot({ path: "work/qa-training-assessment-profile.png" });
  check(
    await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth),
    "390px flows have no horizontal document overflow",
  );
  await page.getByRole("button", { name: /Passing, test score/ }).click();
  await button("Retest").click();
  check(
    await button("Start assessment").isDisabled(),
    "Retest requires a new explicit setup confirmation",
  );
  await button("Confirm I have the required setup").click();
  await button("Start assessment").click();
  await page.evaluate(() => {
    Object.defineProperty(document, "visibilityState", {
      configurable: true,
      get: () => "hidden",
    });
    document.dispatchEvent(new Event("visibilitychange"));
  });
  await page.clock.fastForward(10000);
  await page.evaluate(() => {
    Object.defineProperty(document, "visibilityState", {
      configurable: true,
      get: () => "visible",
    });
    document.dispatchEvent(new Event("visibilitychange"));
  });
  check(
    await page.getByText("Test cancelled. Nothing saved.", { exact: true }).isVisible(),
    "Browser visibility loss cancels assessment countdown",
  );
  check(
    (await saved()).assessments.length === 1,
    "Cancelled retest preserves previous actual result",
  );
  await button("Do this later").click();
  await page.getByRole("button", { name: /Pace, not tested/ }).click();
  await button("Confirm I have the required setup").click();
  await button("Start assessment").click();
  await page.clock.fastForward(8100);
  await button("Finish · helper taps").click();
  await button("Save test score").click();
  const timed = (await saved()).assessments.find((result) => result.skill === "pace");
  check(
    timed.value >= 5 && timed.value < 6,
    "Helper stopwatch excludes three-second preparation countdown",
  );
  await button("Results & reports").click();
  await button("Touch check history").click();
  await button("Set your baseline").click();
  await button("Start touch test").click();
  await button("Cancel test").click();
  check(
    (await saved()).benchmarks.length === 0,
    "Cancelled touch test creates no baseline",
  );
  await button("Start touch test").click();
  await page.clock.fastForward(33100);
  await page.getByRole("textbox").fill("0");
  await button("Save result").click();
  check(
    (await saved()).benchmarks.length === 1 && (await saved()).benchmarks[0].count === 0,
    "Zero controlled touches remains a valid actual baseline",
  );
  await button("Set your baseline").click();
  await button("Start touch test").click();
  await page.clock.fastForward(33100);
  await page.getByRole("textbox").fill("40");
  await button("Save result").click();
  const touches = (await saved()).benchmarks;
  check(
    touches.length === 2 && touches[0].count === 0 && touches[1].count === 40,
    "Touch retest appends while preserving baseline",
  );
  check(
    (await saved()).assessments.length === 2,
    "Touch history remains distinct from skill assessments",
  );
  check(
    await page.getByText("2 touch tests saved", { exact: true }).isVisible(),
    "Touch summary counts zero results in saved-test total",
  );
  await page.screenshot({ path: "work/qa-training-touch-retest.png" });
  const result = {
    runId,
    environment:
      "Expo web preview; Playwright controlled clock and browser visibility event; not native lock-screen QA",
    checks,
  };
  await page.evaluate(
    (result) => sessionStorage.setItem("training-flow-result", JSON.stringify(result)),
    result,
  );
  return result;
}
