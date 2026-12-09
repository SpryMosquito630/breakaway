import test from "node:test";
import assert from "node:assert/strict";
import { initialLocale, restoreLocale, localeStorageKey } from "../src/i18n/locale";
import { presentation, spanishPresentation } from "../src/i18n/presentation";
import { countLabel, template, templates } from "../src/i18n/templates";
import { createLocalStoreCore } from "../src/features/localStoreCore";
test("locale restoration accepts only the versioned allowlist and strips other data", () => {
  for (const input of [
    null,
    "es",
    {},
    { version: 1, locale: "fr" },
    { version: 2, locale: "es" },
  ])
    assert.deepEqual(restoreLocale(input), initialLocale());
  assert.deepEqual(restoreLocale({ version: 1, locale: "es", notes: "private" }), {
    version: 1,
    locale: "es",
  });
});
test("locale changes and reset touch only their independent preference key", async () => {
  const records = new Map<string, string>([
    ["training", '{"notes":"Leave these alone"}'],
    [localeStorageKey, JSON.stringify({ version: 1, locale: "es" })],
  ]);
  const storage = {
    getItem: async (key: string) => records.get(key) ?? null,
    setItem: async (key: string, value: string) => {
      records.set(key, value);
    },
    removeItem: async (key: string) => {
      records.delete(key);
    },
  };
  const store = createLocalStoreCore(
    { key: localeStorageKey, initial: initialLocale, restore: restoreLocale },
    storage,
  );
  await store.load();
  assert.equal(store.get().locale, "es");
  assert.equal(await store.update(() => ({ version: 1, locale: "en" })), true);
  assert.equal(JSON.parse(records.get(localeStorageKey)!).locale, "en");
  await store.reset();
  assert.equal(store.get().locale, "en");
  assert.equal(records.get("training"), '{"notes":"Leave these alone"}');
});
test("explicit presentation catalog preserves original English and supplies nonempty Spanish", () => {
  for (const key of Object.keys(
    spanishPresentation,
  ) as (keyof typeof spanishPresentation)[]) {
    assert.equal(presentation(key, "en"), key);
    assert.ok(presentation(key, "es").trim().length);
  }
});
test("template catalogs preserve placeholder parity and interpolate values once", () => {
  for (const copy of Object.values(templates)) {
    const slots = (value: string) =>
      [...value.matchAll(/\{([^{}]+)\}/g)].map((match) => match[1]).sort();
    assert.deepEqual(slots(copy.en), slots(copy.es));
  }
  assert.equal(
    template("photo.source", { author: "{count} $& María" }, "es"),
    "Fuente de la foto · {count} $& María",
  );
  assert.equal(
    template("offline.allDrills", { count: 12.5 }, "es"),
    "Todos los ejercicios incluidos (12,5)",
  );
  assert.equal(countLabel(1, "sessions", "es"), "1 sesión");
  assert.equal(countLabel(0, "sessions", "es"), "0 sesiones");
  assert.equal(countLabel(1.5, "minutes", "es"), "1,5 minutos");
  assert.equal(countLabel(2, "drills", "en"), "2 drills");
});

test("football labels preserve the persisted IDs and unknown custom values", async () => {
  const { positionLabel, goalLabel, weekdayLabel, gearLabel, spaceLabel } =
    await import("../src/i18n/domainLabels");
  const { pitchLabel, presentPlayerStyle } = await import("../src/i18n/playerStyles.es");
  const { playerStyles } = await import("../src/domain/playerStyles");
  assert.equal(positionLabel("Midfielder", "es"), "Centrocampista");
  assert.equal(goalLabel("Weaker foot", "es"), "Pie menos hábil");
  assert.equal(weekdayLabel("Mon", "es"), "Lun");
  assert.equal(weekdayLabel("My own day", "es"), "My own day");
  assert.equal(gearLabel("my gear", "es"), "my gear");
  assert.equal(spaceLabel("a custom space", "es"), "a custom space");
  assert.equal(pitchLabel("CM · AM", "es"), "MC · MCO");
  for (const player of playerStyles) {
    const copy = JSON.stringify(player);
    const shown = presentPlayerStyle(player, "es");
    assert.equal(shown.id, player.id);
    assert.equal(shown.name, player.name);
    assert.equal(shown.tags.length, player.tags.length);
    assert.notEqual(shown.description, player.description);
    assert.equal(JSON.stringify(player), copy);
  }
});
test("feedback translates authored copy while modified personal content remains untouched", async () => {
  const { presentOnboardingFeedback } = await import("../src/i18n/onboardingFeedback");
  const message = {
    id: "four-days",
    title: "Four days, serious rhythm",
    body: "Your week has four practice days. You can adjust them any time.",
    icon: "calendar" as const,
  };
  assert.equal(
    presentOnboardingFeedback(message, "es").title,
    "Cuatro días para crear ritmo",
  );
  assert.equal(
    presentOnboardingFeedback({ ...message, title: "My own title" }, "es").title,
    "My own title",
  );
  assert.equal(message.title, "Four days, serious rhythm");
});

test("Spanish report exports preserve numeric results, omit private notes and retain English compatibility", async () => {
  const { initialData } = await import("../src/domain/model");
  const { progressReport, progressReportHtml } =
    await import("../src/domain/progressReport");
  const { renderProgressReport } = await import("../src/i18n/renderProgressReport");
  const data = initialData();
  data.onboardingAnswers = { name: "Private María {count}" };
  data.practiceNotes = [
    {
      id: "n",
      date: "2026-11-16T12:00:00Z",
      kind: "training",
      focus: "Private observation",
      next: "Private next step",
    },
  ];
  data.history = [
    {
      id: "session",
      date: "2026-11-16T12:00:00Z",
      seconds: 60,
      done: 1,
      total: 1,
      skipped: 0,
      completed: true,
    },
  ];
  data.assessments = [
    {
      id: "pace",
      date: "2026-11-16T12:00:00Z",
      skill: "pace",
      protocolVersion: 1,
      value: 2.5,
    },
  ];
  const before = JSON.stringify(data);
  const report = progressReport(data, 30, new Date("2026-11-17T12:00:00Z"));
  assert.equal(renderProgressReport(report, "en"), progressReportHtml(report));
  const html = renderProgressReport(report, "es");
  assert.match(html, /<html lang="es">/);
  assert.match(html, /2,5 s/);
  assert.match(html, /1 día de práctica/);
  assert.match(html, /1 sesión completada/);
  assert.match(html, /1 minuto registrado/);
  assert.doesNotMatch(html, /Private observation|Private María|Private next step/);
  assert.equal(JSON.stringify(data), before);
});

test("playlist validation presentation preserves custom names and authoritative issue coverage", async () => {
  const { initialData } = await import("../src/domain/model");
  const { drills } = await import("../src/data/drills");
  const { playlistIssues } = await import("../src/domain/training");
  const { presentPlaylistIssues } = await import("../src/i18n/playlistIssues");
  const profile = initialData().profile;
  const wall = drills.find((d) => d.id === "wall")!;
  const custom = { ...wall, id: "custom-test", name: "My own {name} $& drill" };
  const catalog = [wall, custom];
  const ids = [wall.id, custom.id];
  const before = JSON.stringify(catalog);
  assert.deepEqual(
    presentPlaylistIssues(ids, catalog, profile, "en"),
    playlistIssues(ids, catalog, profile),
  );
  const spanish = presentPlaylistIssues(ids, catalog, profile, "es");
  assert.equal(spanish.length, playlistIssues(ids, catalog, profile).length);
  assert.ok(spanish.some((issue) => issue.startsWith("My own {name} $& drill:")));
  assert.ok(spanish.every((issue) => issue.includes("necesita")));
  assert.deepEqual(presentPlaylistIssues([], catalog, profile, "es"), [
    "Elige al menos un ejercicio.",
  ]);
  assert.equal(JSON.stringify(catalog), before);
});

test("changing practice notification language keeps the exact block deadline, identity and opt-in", async () => {
  const { makeSession } = await import("../src/domain/model");
  const { drills } = await import("../src/data/drills");
  const { practiceDeadline } = await import("../src/domain/practiceClock");
  const { createPracticeNotifier } =
    await import("../src/notifications/practiceSchedule");
  const { practiceNotificationCopy } = await import("../src/i18n/practiceNotifications");
  const active = {
    ...makeSession(["sole"], 5, 100000, drills),
    warmed: true,
    phase: "timer" as const,
    running: true,
    backgroundClock: true,
  };
  const before = JSON.stringify(active);
  const events: { deadline: number; title: string }[] = [];
  let cancelled = 0;
  const notifier = createPracticeNotifier(
    {
      cancel: async () => {
        cancelled++;
      },
      schedule: async (deadline, locale = "en") => {
        events.push({ deadline, title: practiceNotificationCopy[locale].title });
      },
    },
    () => 100000,
  );
  await notifier.sync(active, "en");
  await notifier.sync(active, "es");
  await notifier.sync(active, "es");
  assert.equal(events.length, 2);
  assert.equal(events[0].deadline, practiceDeadline(active));
  assert.equal(events[1].deadline, events[0].deadline);
  assert.notEqual(events[0].title, events[1].title);
  assert.equal(cancelled, 2);
  assert.equal(JSON.stringify(active), before);
  await notifier.sync({ ...active, backgroundClock: false }, "es");
  assert.equal(events.length, 2);
  assert.equal(cancelled, 3);
});

test("reminder language refresh reschedules presentation once while IDs and dates remain canonical", async () => {
  const { desiredReminders, reconcileReminders } =
    await import("../src/notifications/schedule");
  const { reminderForLocale } = await import("../src/i18n/reminders");
  const raw = desiredReminders(
    ["Mon"],
    { enabled: true, hour: 18, minute: 0 },
    [],
    new Date(2026, 10, 16, 8),
  );
  const before = JSON.stringify(raw);
  const items = new Map<
    string,
    { identifier: string; content: { data: { reminderSignature: string } } }
  >();
  const added: { identifier: string; date: Date; signature: string }[] = [];
  const api = {
    list: async () => [...items.values()],
    cancel: async (id: string) => {
      items.delete(id);
    },
    schedule: async (row: (typeof raw)[number]) => {
      added.push(row);
      items.set(row.identifier, {
        identifier: row.identifier,
        content: { data: { reminderSignature: row.signature } },
      });
    },
  };
  await reconcileReminders(api, raw);
  const spanish = raw.map((row) => reminderForLocale(row, "es"));
  await reconcileReminders(api, spanish);
  await reconcileReminders(api, spanish);
  assert.equal(added.length, raw.length * 2);
  assert.equal(items.size, raw.length);
  assert.deepEqual(
    spanish.map((row) => [row.identifier, row.date]),
    raw.map((row) => [row.identifier, row.date]),
  );
  assert.equal(JSON.stringify(raw), before);
});
