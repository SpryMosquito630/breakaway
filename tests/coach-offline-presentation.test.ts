import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import ts from "typescript";
import { offlineCoach } from "../src/coachAi/recommendations";
import { drills } from "../src/data/drills";
import { goals, initialData } from "../src/domain/model";
import { coachOfflinePresentation } from "../src/i18n/coachOfflinePresentation";

test("offline welcome names the supported tasks and identifies the guide in both locales", () => {
  assert.deepEqual(coachOfflinePresentation("Passing", "en"), {
    welcome:
      "Find drills for your focus or check your saved plan with the offline guide.",
    suggestions: ["Find passing drills.", "Check my saved plan."],
    placeholder: "Try “passing” or “my plan”…",
  });
  assert.deepEqual(coachOfflinePresentation("Passing", "es"), {
    welcome:
      "Busca ejercicios para tu objetivo o consulta tu plan guardado con la guía sin conexión.",
    suggestions: ["Busca ejercicios de pases.", "Consulta mi plan guardado."],
    placeholder: "Prueba «pases» o «mi plan»…",
  });
});

test("each authored focus example returns the same supported catalog result in English and Spanish", () => {
  for (const goal of goals) {
    const data = initialData();
    data.profile.goal = goal;
    data.profile.gear = ["markers", "wall", "partner"];
    data.profile.space = "Open space";
    const expected = offlineCoach(
      `Where should I start with ${goal.toLowerCase()}?`,
      data,
      drills,
    );
    for (const locale of ["en", "es"] as const) {
      const copy = coachOfflinePresentation(goal, locale);
      assert.equal(copy.suggestions.length, 2);
      const answer = offlineCoach(copy.suggestions[0], data, drills, locale);
      assert.equal(answer.source, "offline");
      assert.deepEqual(answer.drillIds, expected.drillIds, `${goal} / ${locale}`);
      assert.ok(answer.drillIds.length > 0, `${goal} / ${locale}`);
      assert.ok(
        answer.drillIds.every((id) => drills.find((d) => d.id === id)?.skill === goal),
      );
    }
  }
});

test("saved-plan examples summarize actual saved drills, including the empty-plan state", () => {
  for (const locale of ["en", "es"] as const) {
    const data = initialData();
    data.plan = ["sole", "inside"];
    const question = coachOfflinePresentation(data.profile.goal, locale).suggestions[1];
    assert.deepEqual(
      offlineCoach(question, data, drills, locale),
      offlineCoach("my plan", data, drills, locale),
    );
    const reply = offlineCoach(question, data, drills, locale);
    assert.equal(reply.source, "offline");
    assert.deepEqual(reply.drillIds, []);
    assert.match(
      reply.reply,
      locale === "en"
        ? /Sole rolls, Inside touches/
        : /Rodadas con la planta, Toques con el interior/,
    );
    data.plan = [];
    assert.match(
      offlineCoach(question, data, drills, locale).reply,
      locale === "en"
        ? /Your plan has no available drills/
        : /Tu plan no tiene ejercicios disponibles/,
    );
  }
});

test("the placeholder examples request drills or saved-plan guidance in both locales", () => {
  const data = initialData();
  data.profile.gear = ["wall"];
  for (const locale of ["en", "es"] as const) {
    const placeholder = coachOfflinePresentation(data.profile.goal, locale).placeholder;
    const examples = [...placeholder.matchAll(/[“«]([^”»]+)[”»]/g)].map(
      (match) => match[1],
    );
    assert.equal(examples.length, 2);
    const drillsReply = offlineCoach(examples[0], data, drills, locale);
    assert.ok(drillsReply.drillIds.length > 0);
    assert.ok(
      drillsReply.drillIds.every(
        (id) => drills.find((d) => d.id === id)?.skill === "Passing",
      ),
    );
    assert.deepEqual(
      offlineCoach(examples[1], data, drills, locale),
      offlineCoach("my plan", data, drills, locale),
    );
  }
});

test("selecting an offline suggestion only fills the editable, capped composer", () => {
  const source = ts.createSourceFile(
    "Coach.tsx",
    readFileSync("src/screens/Coach.tsx", "utf8"),
    ts.ScriptTarget.Latest,
    true,
    ts.ScriptKind.TSX,
  );
  let handler: ts.JsxExpression | undefined;
  let composer: ts.JsxSelfClosingElement | undefined;
  const visit = (node: ts.Node) => {
    if (
      ts.isCallExpression(node) &&
      node.expression.getText(source) === "suggestions.map"
    ) {
      const findHandler = (child: ts.Node) => {
        if (
          ts.isJsxAttribute(child) &&
          child.name.getText(source) === "onPress" &&
          child.initializer &&
          ts.isJsxExpression(child.initializer)
        )
          handler = child.initializer;
        ts.forEachChild(child, findHandler);
      };
      ts.forEachChild(node, findHandler);
    }
    if (
      ts.isJsxSelfClosingElement(node) &&
      node.tagName.getText(source) === "TextInput" &&
      node.attributes.properties.some(
        (prop) =>
          ts.isJsxAttribute(prop) &&
          prop.name.getText(source) === "value" &&
          prop.initializer?.getText(source) === "{message}",
      )
    )
      composer = node;
    ts.forEachChild(node, visit);
  };
  visit(source);
  assert.ok(handler?.expression);
  assert.ok(composer);
  for (const locale of ["en", "es"] as const) {
    for (const question of coachOfflinePresentation("Passing", locale).suggestions) {
      let draft = "My unsent draft";
      const haptics: string[] = [];
      const select = new Function(
        "question",
        "editMessage",
        "haptic",
        `return (${handler.expression.getText(source)});`,
      )(
        question,
        (value: string) => {
          draft = value;
        },
        (kind: string) => haptics.push(kind),
      );
      select();
      assert.equal(draft, question);
      assert.deepEqual(haptics, ["selection"]);
    }
  }
  const attribute = (name: string) =>
    composer!.attributes.properties.find(
      (prop) => ts.isJsxAttribute(prop) && prop.name.getText(source) === name,
    ) as ts.JsxAttribute;
  assert.equal(attribute("onChangeText").initializer?.getText(source), "{editMessage}");
  assert.equal(attribute("maxLength").initializer?.getText(source), "{1500}");
  assert.equal(attribute("editable").initializer?.getText(source), "{!paused}");
});
