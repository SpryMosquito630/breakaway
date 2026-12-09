// Run with Playwright CLI --filename after build-package-fixture.ts.
async (page) => {
  const checks = [];
  const check = (label, ok) => { if (!ok) throw Error(label); checks.push(label); };
  const external = [];
  const errors = [];
  page.on("pageerror", (error) => errors.push(error.message));
  await page.context().route(/^https?:/, (route) => { external.push(route.request().url()); return route.abort(); });
  await page.context().setOffline(true);
  await page.goto("file:///Users/chris_tian/Documents/ChatGPT/PlayerAccelerator/output/playwright/offline-package/extracted/index.html");
  check("file player initializes offline", await page.locator("#program").textContent() === "Breakaway · Midfielder");
  const stages = [];
  let videoPlayed = false;
  for (let week = 0; week < 4; week++) {
    await page.locator("#week").selectOption(String(week));
    for (let drill = 0; drill < 3; drill++) {
      await page.waitForFunction(() => document.getElementById("photo").complete && document.getElementById("photo").naturalWidth > 0);
      check("week " + (week + 1) + " drill " + (drill + 1) + " photo loads locally", await page.locator("#photo").evaluate((img) => img.complete && img.naturalWidth > 0));
      for (let stage = 0; stage < 3; stage++) {
        await page.locator("#stage").selectOption(String(stage));
        stages.push(await page.locator("#target").textContent());
        check("authored stage has target/steps " + stages.length, (await page.locator("#target").textContent()).startsWith("Aim for: ") && await page.locator("#steps li").count() > 0);
      }
      if (!videoPlayed && await page.locator("video").count()) {
        check("local MP4 plays without internet", await page.locator("video").evaluate(async (video) => { video.muted = true; await video.play(); await new Promise((resolve) => setTimeout(resolve, 250)); const played = video.currentTime > 0; video.pause(); return played; }));
        videoPlayed = true;
      }
      if (drill < 2) await page.getByRole("button", { name: "Next drill" }).click();
    }
  }
  check("all 36 week/drill/stage combinations visited", stages.length === 36);
  await page.locator("#duration").fill("10"); await page.locator("#duration").dispatchEvent("change");
  await page.getByRole("button", { name: "Start timer", exact: true }).click();
  await page.waitForTimeout(1200);
  check("timer counts actual elapsed time", (await page.locator("#clock").textContent()) === "0:09");
  await page.getByRole("button", { name: "Pause timer", exact: true }).click();
  const paused = await page.locator("#clock").textContent(); await page.waitForTimeout(300);
  check("pause freezes timer", paused === await page.locator("#clock").textContent());
  await page.getByRole("button", { name: "Reset timer", exact: true }).click();
  check("reset restores chosen interval", await page.locator("#clock").textContent() === "0:10");
  await page.setViewportSize({ width: 320, height: 760 });
  check("320px layout does not overflow", await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
  await page.screenshot({ path: "output/playwright/offline-package-player-320.png", fullPage: false });
  await page.emulateMedia({ colorScheme: "dark" });
  await page.setViewportSize({ width: 390, height: 844 });
  await page.screenshot({ path: "output/playwright/offline-package-player-dark-390.png", fullPage: false });
  check("no external requests attempted", external.length === 0);
  check("no player errors", errors.length === 0);
  return { checks, external, errors };
}
