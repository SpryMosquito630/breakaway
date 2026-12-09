// Isolated session only: -s=program-es on localhost:8086. Replaces test-context browser storage; closes only this page HMR sockets.
async (page) => {
  await page.routeWebSocket("**/*", (route) => route.close());
  await page.evaluate(() => {
    localStorage.setItem(
      "breakaway-language-v1",
      JSON.stringify({ version: 1, locale: "es" }),
    );
    localStorage.setItem(
      "player-accelerator-v1",
      JSON.stringify({
        version: 1,
        onboarded: true,
        profile: {
          goal: "Ball control",
          experience: "New to training",
          days: ["Mon", "Wed", "Fri"],
          minutes: 20,
          gear: [],
          space: "Small space",
        },
        plan: ["inside", "sole", "weak"],
        active: null,
        history: [],
        benchmarks: [],
        assessments: [],
      }),
    );
  });
  await page.setViewportSize({ width: 320, height: 760 });
  await page.reload();
  await page.getByRole("button", { name: /^Mi plan / }).click();
  const checks = [];
  const check = (ok, label) => {
    if (!ok) throw Error(label);
    checks.push(label);
  };
  await page
    .getByRole("button", { name: "Semanas y preparación del programa", exact: true })
    .click();
  for (const name of [
    "Centrocampista",
    "Defensa",
    "Delantero",
    "Portero",
    "Pie menos hábil",
  ]) {
    await page.getByRole("button", { name, exact: true }).click();
    await page
      .getByRole("button", { name: `Empezar programa: ${name}`, exact: true })
      .waitFor();
    check(
      (await page.getByText("Semana 4 ·", { exact: false }).count()) > 0,
      name + " four-week setup displayed",
    );
  }
  await page.screenshot({
    path: "output/playwright/program-es-selector-320.png",
    fullPage: true,
  });
  check(
    await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth),
    "320 no horizontal page overflow",
  );
  await page
    .getByRole("button", { name: "Empezar programa: Pie menos hábil", exact: true })
    .click();
  await page.getByText("Pie menos hábil · semana 1/4", { exact: true }).waitFor();
  await page
    .getByRole("button", { name: "Registrar la prueba inicial", exact: true })
    .click();
  await page
    .getByRole("button", { name: "Empezar prueba de 30 segundos", exact: true })
    .waitFor();
  check(
    await page
      .getByText("0/2 sesiones esta semana · Encuentra el contacto", { exact: true })
      .isVisible(),
    "Spanish progress and stage counts",
  );
  await page.screenshot({
    path: "output/playwright/program-es-progress-320.png",
    fullPage: true,
  });
  await page.setViewportSize({ width: 390, height: 844 });
  await page.screenshot({
    path: "output/playwright/program-es-progress-390.png",
    fullPage: true,
  });
  check(
    await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth),
    "390 no horizontal page overflow",
  );
  const data = await page.evaluate(() =>
    JSON.parse(localStorage.getItem("player-accelerator-v1")),
  );
  check(
    data.trainingProgram.id === "weak-foot-4-week",
    "program selection persists canonical id",
  );
  check(
    data.profile.minutes === 20 && data.profile.days.join() === "Mon,Wed,Fri",
    "session minutes and days unchanged",
  );
  return { checks, program: data.trainingProgram };
};
