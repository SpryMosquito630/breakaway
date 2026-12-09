// Playwright CLI function; start on the Offline library screen in the isolated8086 preview.
async (page) => {
  const checks = [];
  const check = (name, ok) => {
    if (!ok) throw Error(name);
    checks.push(name);
  };
  let downloads = 0;
  page.on("download", () => downloads++);
  await page.unroute("**/assets/?unstable_path=*drill-*");
  const pattern = /\/assets\/\?unstable_path=.*drill-/;
  await page.route(pattern, async (route) => {
    await new Promise((resolve) => setTimeout(resolve, 600));
    try {
      await route.continue();
    } catch {}
  });
  await page
    .getByRole("button", { name: "Exportar Centrocampista ZIP", exact: true })
    .click();
  await page.getByRole("button", { name: "Cancelar exportación", exact: true }).waitFor();
  check(
    "preparation reports actual initial byte progress",
    await page
      .getByText("Preparando contenido verificado · 0%", { exact: true })
      .isVisible(),
  );
  await page.getByRole("button", { name: "Cancelar exportación", exact: true }).click();
  await page.getByText("Paquete cancelado.", { exact: true }).waitFor();
  check(
    "cancel restores export action",
    await page
      .getByRole("button", { name: "Exportar Centrocampista ZIP", exact: true })
      .isEnabled(),
  );
  check("cancel does not download", downloads === 0);
  await page.unroute(pattern);
  await page.route(pattern, (route) =>
    route.fulfill({
      status: 200,
      contentType: "application/octet-stream",
      body: Buffer.from([1]),
    }),
  );
  await page
    .getByRole("button", { name: "Exportar Centrocampista ZIP", exact: true })
    .click();
  await page
    .getByText("Un archivo incluido tiene un tamaño incorrecto.", { exact: false })
    .waitFor();
  check(
    "incomplete media has actionable error",
    await page
      .getByText("Reintenta la exportación cuando estés listo.", { exact: false })
      .isVisible(),
  );
  check("invalid media does not download", downloads === 0);
  await page.unroute(pattern);
  await page
    .getByRole("radio", { name: "Portero, 7 guías, 3 ejemplos de vídeo", exact: true })
    .click();
  const promise = page.waitForEvent("download");
  await page.getByRole("button", { name: "Exportar Portero ZIP", exact: true }).click();
  const download = await promise;
  await download.saveAs("output/playwright/offline-package/spanish-live-goalkeeper.zip");
  check(
    "retry exports chosen program",
    download.suggestedFilename() === "breakaway-goalkeeper-4-week.zip" &&
      (await download.failure()) === null,
  );
  check(
    "handoff does not claim retained storage",
    await page
      .getByText("Tu navegador gestiona la copia descargada.", { exact: false })
      .isVisible(),
  );
  await page.setViewportSize({ width: 320, height: 760 });
  check(
    "320px app export controls do not overflow",
    await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth),
  );
  await page.screenshot({ path: "output/playwright/offline-library-export-es-320.png" });
  return { checks, downloads };
};
