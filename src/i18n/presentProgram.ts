import {
  programDefinition,
  trainingPrograms,
  type ProgramDefinition,
} from "../domain/trainingProgram";
import type { Locale } from "./catalog";
import { programContentEs } from "./programContent.es";

/** Display only: preserve IDs, curriculum and all unrecognized or edited text. */
export function presentProgram(
  program: ProgramDefinition,
  locale: Locale,
): ProgramDefinition {
  if (locale !== "es") return program;
  const authored = trainingPrograms.find((p) => p.id === program.id);
  if (!authored) return program;
  const spanish = programContentEs[program.id];
  return {
    ...program,
    name: program.name === authored.name ? spanish.name : program.name,
    description:
      program.description === authored.description
        ? spanish.description
        : program.description,
    weeks: program.weeks.map((week, index) => {
      const original = authored.weeks[index],
        translated = spanish.weeks[index];
      if (!original || !translated || week.ids.join("\0") !== original.ids.join("\0"))
        return week;
      return {
        ...week,
        title: week.title === original.title ? translated.title : week.title,
        goal: week.goal === original.goal ? translated.goal : week.goal,
        rule: week.rule === original.rule ? translated.rule : week.rule,
      };
    }),
  };
}
export function programName(id: string | undefined, locale: Locale) {
  return presentProgram(programDefinition(id), locale).name;
}
/** Only an exact domain-authored guidance line can be translated. */
export function presentProgramRuleLine(step: string, locale: Locale) {
  if (locale !== "es") return step;
  for (const program of trainingPrograms) {
    for (const [index, week] of program.weeks.entries()) {
      if (step === `Program week ${index + 1}: ${week.rule}`)
        return `Semana ${index + 1} del programa: ${programContentEs[program.id].weeks[index].rule}`;
    }
  }
  return step;
}
