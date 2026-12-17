import test from "node:test";
import assert from "node:assert/strict";
import { initialData, goals, allowed } from "../src/domain/model";
import { drills } from "../src/data/drills";
import { coachQuestionSuggestions } from "../src/coachAi/savedContext";
import { offlineCoach, coachDrills } from "../src/coachAi/recommendations";
import { queueChatTurn, updateChatTurn } from "../src/coachAi/conversation";
import {
  canonicalOfflineQuestion,
  presentCoachQuestion,
  presentCoachDrillQuestion,
} from "../src/coachAi/authoredQuestions";
import { coachPresentation } from "../src/i18n/coachPresentation";

test("Coach starter prompts retain their intent across English and Spanish", () => {
  const data = initialData();
  for (const question of [
    "Improve my first touch",
    "Help with today’s training",
    "Prepare for match day",
  ] as const) {
    const spanish = coachPresentation(question, "es");
    assert.equal(coachPresentation(question, "en"), question);
    assert.notEqual(spanish, question);
    assert.equal(canonicalOfflineQuestion(spanish, drills), question);
    assert.deepEqual(
      offlineCoach(spanish, data, drills),
      offlineCoach(question, data, drills),
    );
    assert.equal(
      canonicalOfflineQuestion(`${spanish} ${data.profile.goal}`, drills),
      `${spanish} ${data.profile.goal}`,
    );
  }
});

test("Spanish authored suggestion chips dispatch the same plan and practice answers", () => {
  const data = { ...initialData(), plan: ["sole", "inside"] };
  const questions = coachQuestionSuggestions(data, drills);
  const replies = questions.map((question) => {
    const spanish = presentCoachQuestion(question, data, "es");
    assert.notEqual(spanish, question);
    assert.equal(canonicalOfflineQuestion(spanish, drills), question);
    const reply = offlineCoach(spanish, data, drills);
    assert.deepEqual(reply, offlineCoach(question, data, drills));
    const turns = updateChatTurn(queueChatTurn([], 1, spanish), 1, {
      status: "complete",
      answer: reply,
    });
    assert.equal(
      turns[0].question,
      spanish,
      "Visible conversation retains Spanish question",
    );
    return reply;
  });
  assert.match(replies[0].reply, /plan includes Sole rolls, Inside touches/);
  assert.deepEqual(replies[0].drillIds, []);
  assert.ok(
    replies[1].drillIds.length > 0,
    "Routine suggestion returns real drill cards",
  );
  assert.equal(replies.length, 2);
});

test("Spanish start chips retain each requested training focus", () => {
  for (const goal of goals) {
    const data = {
      ...initialData(),
      plan: [],
      profile: {
        ...initialData().profile,
        goal,
        gear: ["markers", "wall", "partner"],
        space: "Open space",
      },
    };
    const english = `Where should I start with ${goal.toLowerCase()}?`;
    const spanish = presentCoachQuestion(english, data, "es");
    const reply = offlineCoach(spanish, data, drills);
    assert.deepEqual(reply, offlineCoach(english, data, drills));
    assert.ok(reply.drillIds.length > 0, goal);
    assert.ok(
      reply.drillIds.every(
        (id) => drills.find((drill) => drill.id === id)?.skill === goal,
      ),
      goal,
    );
  }
});

test("Spanish finishing chips recommend compatible preparation without suggesting actual shots in small space", () => {
  const data = initialData();
  data.profile.goal = "Finishing";
  const english = "Where should I start with finishing?";
  const spanish = presentCoachQuestion(english, data, "es");
  const reply = offlineCoach(spanish, data, drills);
  assert.deepEqual(reply, offlineCoach(english, data, drills));
  assert.deepEqual(reply.drillIds, ["finish-setup-rehearsal"]);
  assert.match(reply.reply, /Rehearse without shooting/);
  const rehearsal = drills.find((drill) => drill.id === reply.drillIds[0])!;
  assert.equal(rehearsal.skill, "Finishing");
  assert.ok(allowed(rehearsal, data.profile));
  const translated = offlineCoach(spanish, data, drills, "es");
  assert.deepEqual(translated.drillIds, reply.drillIds);
  assert.match(translated.reply, /Ensaya sin tirar/);
});

test("Spanish finishing chips still explain unavailable setup when the catalog only offers actual shots", () => {
  const data = initialData();
  data.profile.goal = "Finishing";
  const catalog = drills.filter((drill) => drill.id !== "finish-setup-rehearsal");
  const english = "Where should I start with finishing?";
  const spanish = presentCoachQuestion(english, data, "es");
  const reply = offlineCoach(spanish, data, catalog);
  assert.deepEqual(reply, offlineCoach(english, data, catalog));
  assert.deepEqual(reply.drillIds, []);
  assert.match(reply.reply, /No finishing catalog drills match your setup/);
  const translated = offlineCoach(spanish, data, catalog, "es");
  assert.deepEqual(translated.drillIds, []);
  assert.match(translated.reply, /Ningún ejercicio de finalización del catálogo/);
});

test("Spanish drill follow-up focuses on the same catalog skill as its English authored question", () => {
  const data = initialData();
  data.profile.goal = "Ball control";
  data.profile.gear = ["wall"];
  const passing = drills.find((drill) => drill.id === "wall")!;
  const english = presentCoachDrillQuestion(passing, "en");
  const spanish = presentCoachDrillQuestion(passing, "es");
  assert.equal(spanish, "¿En qué debo centrarme durante Pase y recepción en pared?");
  const reply = offlineCoach(spanish, data, drills);
  assert.deepEqual(reply, offlineCoach(english, data, drills));
  assert.ok(reply.drillIds.length > 0);
  assert.ok(
    reply.drillIds.every(
      (id) => drills.find((drill) => drill.id === id)?.skill === "Passing",
    ),
  );
  assert.deepEqual(
    coachDrills(spanish, data, drills),
    coachDrills(english, data, drills),
  );
});

test("Authored recognition leaves arbitrary user text and original data untouched", () => {
  const data = initialData();
  const before = JSON.stringify(data);
  for (const question of [
    "My own question — no traducir α",
    "¿Cómo debería registrar una prueba inicial? EXTRA",
    "prefix ¿Cómo debería abordar mi plan actual?",
    "injury pain",
  ])
    assert.equal(canonicalOfflineQuestion(question, drills), question);
  offlineCoach("¿Cómo puedo crear una rutina de práctica constante?", data, drills);
  assert.equal(JSON.stringify(data), before);
  assert.equal(
    offlineCoach("injury pain", data, drills).reply,
    "Stop and tell a parent or coach.",
  );
});

test("Spanish saved-history prompts summarize practice while retired test requests avoid test advice", () => {
  const data = initialData();
  data.history = [
    {
      id: "saved-session",
      date: "2026-11-03T09:00:00Z",
      seconds: 300,
      done: 1,
      total: 1,
      skipped: 0,
      completed: true,
    },
  ];
  data.assessments = [
    {
      id: "saved-test",
      date: "2026-11-03T09:00:00Z",
      skill: "passing",
      protocolVersion: 1,
      value: 7,
    },
  ];
  const suggestions = coachQuestionSuggestions(data, drills);
  const history = offlineCoach(
    presentCoachQuestion(suggestions[1], data, "es"),
    data,
    drills,
  );
  const tests = offlineCoach(
    presentCoachQuestion("What do my self-reported tests show?", data, "es"),
    data,
    drills,
  );
  assert.deepEqual(history, offlineCoach(suggestions[1], data, drills));
  assert.deepEqual(
    tests,
    offlineCoach("What do my self-reported tests show?", data, drills),
  );
  assert.match(history.reply, /1 completed saved sessions across 1 saved sessions/);
  assert.match(tests.reply, /1 completed saved sessions across 1 saved sessions/);
  assert.doesNotMatch(tests.reply, /20-pass gate|baseline|Retest/);
  assert.deepEqual(history.drillIds, []);
  assert.deepEqual(tests.drillIds, []);
});

test("New Spanish local replies generate translated plan, drill, practice, fallback and safety guidance", () => {
  const data = { ...initialData(), plan: ["sole", "inside"] };
  const questions = coachQuestionSuggestions(data, drills).map((question) =>
    presentCoachQuestion(question, data, "es"),
  );
  const replies = questions.map((question) => offlineCoach(question, data, drills, "es"));
  assert.match(
    replies[0].reply,
    /Tu plan de Control del balón incluye Rodadas con la planta, Toques con el interior/,
  );
  assert.match(replies[0].reply, /Tu sesión prevista dura 15 minutos/);
  assert.match(
    replies[1].reply,
    /Aquí tienes un buen punto de partida\.\n\nPrueba Rodadas con la planta\./,
  );
  assert.doesNotMatch(replies[1].reply, /Soft touch|Sole rolls|Here’s/);
  assert.match(
    offlineCoach("How should I record a baseline test?", data, drills, "es").reply,
    /Has completado 0 de 0 sesiones guardadas/,
  );
  assert.equal(
    offlineCoach("injury pain", data, drills, "es").reply,
    "Para y avisa a tu madre, padre o entrenador.",
  );
  assert.match(
    offlineCoach("diet", data, drills, "es").reply,
    /Esta guía sin conexión solo busca ejercicios de fútbol/,
  );
  assert.match(
    offlineCoach("hello", data, drills, "es").reply,
    /Esta guía sin conexión busca ejercicios del catálogo/,
  );
  assert.match(
    offlineCoach("passing", data, [], "es").reply,
    /Ningún ejercicio de pases del catálogo/,
  );
  assert.match(
    offlineCoach("my plan", { ...data, plan: [] }, [], "es").reply,
    /Tu plan no tiene ejercicios disponibles/,
  );
  assert.deepEqual(
    replies.map((reply) => reply.drillIds),
    questions.map((question) => offlineCoach(question, data, drills).drillIds),
  );
});

test("New Spanish session replies preserve stored legacy assessments without advertising tests", () => {
  const data = initialData();
  data.history = [
    {
      id: "s",
      date: "2026-11-03T09:00:00Z",
      seconds: 300,
      done: 1,
      total: 1,
      skipped: 0,
      completed: true,
    },
  ];
  data.assessments = [
    {
      id: "t",
      date: "2026-11-03T09:00:00Z",
      skill: "passing",
      protocolVersion: 1,
      value: 7,
    },
  ];
  const before = JSON.stringify(data);
  const suggestions = coachQuestionSuggestions(data, drills);
  const sessions = offlineCoach(
    presentCoachQuestion(suggestions[1], data, "es"),
    data,
    drills,
    "es",
  );
  const tests = offlineCoach(
    presentCoachQuestion("What do my self-reported tests show?", data, "es"),
    data,
    drills,
    "es",
  );
  assert.match(sessions.reply, /Has completado 1 de 1 sesiones guardadas/);
  assert.match(tests.reply, /Has completado 1 de 1 sesiones guardadas/);
  assert.doesNotMatch(tests.reply, /20-pass gate test|count|Your latest|pruebas|inicial/);
  assert.equal(JSON.stringify(data), before);
  const privateAnswer = {
    source: "gemini" as const,
    reply: "Here’s a good place to start. Private α",
    drillIds: [],
  };
  const oldTurn = updateChatTurn(queueChatTurn([], 1, "My original question"), 1, {
    status: "complete",
    answer: privateAnswer,
  });
  offlineCoach("practice", data, drills, "es");
  assert.equal(oldTurn[0].answer?.reply, privateAnswer.reply);
});

test("the Spanish focus labels advertised by the offline fallback actually select their catalog focus", () => {
  const data = initialData();
  data.profile.gear = ["markers", "wall", "partner"];
  data.profile.space = "Open space";
  for (const [question, goal] of [
    ["Quiero practicar pases", "Passing"],
    ["Regate", "Dribbling"],
    ["Pie menos hábil", "Weaker foot"],
    ["Control del balón", "Ball control"],
  ] as const) {
    const reply = offlineCoach(question, data, drills, "es");
    assert.ok(reply.drillIds.length > 0, question);
    assert.ok(
      reply.drillIds.every((id) => drills.find((d) => d.id === id)?.skill === goal),
      question,
    );
    assert.ok(!reply.reply.includes("This offline guide"));
  }
  const concern = offlineCoach("Tengo dolor al practicar pases", data, drills, "es");
  assert.deepEqual(concern.drillIds, []);
  assert.match(concern.reply, /^(Para|Detente)/);
});
