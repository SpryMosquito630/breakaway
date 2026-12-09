// Isolated preview QA only: replaces local training with named fixtures.
// Playwright CLI reads this file as a function expression.
// prettier-ignore
async (page) => {
  const checks = [];
  const check = (label, value) => {
    if (!value) throw Error(label);
    checks.push(label);
  };
  await page.clock.setFixedTime(new Date("2026-11-16T18:00:00-08:00"));
  await page.evaluate(() =>
    localStorage.setItem(
      "player-accelerator-v1",
      JSON.stringify({
        version: 1,
        onboarded: true,
        planCustomized: true,
        profile: {
          goal: "Passing",
          experience: "Some experience",
          days: ["Mon", "Wed", "Fri"],
          minutes: 15,
          gear: ["markers"],
          space: "Open space",
          ageBand: "adult",
        },
        plan: ["sole"],
        active: null,
        history: [
          {
            id: "qa-history",
            date: "2026-11-16T12:00:00-08:00",
            seconds: 300,
            done: 1,
            total: 1,
            skipped: 0,
            completed: true,
          },
        ],
        benchmarks: [],
        assessments: [
          {
            id: "qa-p1",
            date: "2026-11-12T12:00:00-08:00",
            skill: "passing",
            protocolVersion: 1,
            value: 18,
          },
          {
            id: "qa-p2",
            date: "2026-11-16T12:00:00-08:00",
            skill: "passing",
            protocolVersion: 1,
            value: 14,
          },
        ],
        practiceNotes: [],
      }),
    ),
  );
  await page.reload();
  await page.getByRole("tab", { name: "Progress", exact: true }).click();
  await page.getByRole("button", { name: "Practice notebook", exact: true }).click();
  check(
    "Blank notebook cannot save",
    await page.getByRole("button", { name: "Save note", exact: true }).isDisabled(),
  );
  await page
    .getByRole("textbox", { name: "Practice observation", exact: true })
    .fill("QA observation: controlled first touch.");
  // Native-style browser confirmation was exercised manually; stub its answer for the repeatable flow.
  await page.evaluate(() => { window.__qaConfirm = window.confirm; window.confirm = () => false; });
  await page.getByRole("button", { name: "Back", exact: true }).click();
  check(
    "Cancel leaving preserves draft",
    (
      await page
        .getByRole("textbox", { name: "Practice observation", exact: true })
        .inputValue()
    ).includes("QA observation"),
  );
  await page
    .getByRole("textbox", { name: "Next practice step", exact: true })
    .fill("QA next step: look before receiving.");
  await page.getByRole("button", { name: "Save note", exact: true }).click();
  check(
    "Note persists without manufacturing practice",
    await page.evaluate(() => {
      const d = JSON.parse(localStorage.getItem("player-accelerator-v1"));
      return (
        d.practiceNotes?.length === 1 &&
        d.history.length === 1 &&
        d.assessments.length === 2 &&
        !d.practiceNotes[0].sessionId
      );
    }),
  );
  await page
    .getByRole("textbox", { name: "Search practice notes", exact: true })
    .fill("not-present");
  check(
    "Notebook search empty state",
    await page.getByText("No matching notes.", { exact: true }).isVisible(),
  );
  await page.getByRole("button", { name: "Back", exact: true }).click();
  await page.getByRole("button", { name: "Practice history", exact: true }).click();
  await page.getByRole("button", { name: "Add a practice note", exact: true }).click();
  await page.getByRole("button", { name: / · Training$/ }).click();
  await page.getByRole("button", { name: "Edit note", exact: true }).click();
  await page
    .getByRole("textbox", { name: "Next practice step", exact: true })
    .fill("QA edited step: keep the original note unlinked.");
  await page.getByRole("button", { name: "Save changes", exact: true }).click();
  check(
    "Editing unlinked note from another session preserves its link choice",
    await page.evaluate(
      () =>
        !JSON.parse(localStorage.getItem("player-accelerator-v1")).practiceNotes[0]
          .sessionId,
    ),
  );
  await page.getByRole("button", { name: "Back", exact: true }).click();
  await page.getByRole("button", { name: "Back", exact: true }).click();
  await page.getByRole("button", { name: "Results & reports", exact: true }).click();
  check(
    "Report shows actual practice summary",
    await page
      .getByText("1 practice day · 1 completed session · 5 minutes logged", {
        exact: true,
      })
      .isVisible(),
  );
  check(
    "Report preserves negative test-score change",
    await page
      .getByText("-20 test-score points since the previous result in this period", {
        exact: true,
      })
      .isVisible(),
  );
  const [download] = await Promise.all([
    page.waitForEvent("download"),
    page.getByRole("button", { name: "Export report", exact: true }).click(),
  ]);
  await download.saveAs("output/playwright/practice-report-fixture.html");
  check(
    "Actual report file downloads",
    download.suggestedFilename() === "breakaway-practice-report.html",
  );
  await page.screenshot({ path: "output/playwright/notebook-report-final-390.png" });
  await page.evaluate(
    (checks) =>
      sessionStorage.setItem(
        "notebook-report-result",
        JSON.stringify({ fixture: true, checks }),
      ),
    checks,
  );
  await page.evaluate(() => { window.confirm = window.__qaConfirm; delete window.__qaConfirm; });
  return { checks };
}
