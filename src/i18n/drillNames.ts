import { expansionDrillNames } from "../data/catalog-expansion";
import { focusDrillNames } from "../data/focus-drills";
import { drillContentEs } from "./drillContent.es";
import type { Drill } from "../domain/model";
import type { Locale } from "./catalog";
/** Audited authored IDs only; a renamed/custom/snapshotted name remains verbatim. */
export const drillNames = {
  ...focusDrillNames,
  ...expansionDrillNames,
  sole: { en: "Sole rolls", es: "Rodadas con la planta" },
  inside: { en: "Inside touches", es: "Toques con el interior" },
  gates: { en: "Gate dribble", es: "Regate entre puertas" },
  turn: { en: "Pull-back turns", es: "Giros con arrastre" },
  wall: { en: "Wall pass & receive", es: "Pase y recepción en pared" },
  partner: { en: "Partner passing", es: "Pases en pareja" },
  weak: { en: "Weaker-foot touches", es: "Toques con el pie menos hábil" },
  push: { en: "Push & follow", es: "Empuja y sigue" },
  "toe-taps": { en: "Toe taps", es: "Toques sobre el balón" },
  "v-pull": { en: "V pulls", es: "Arrastres en V" },
  "l-turn": { en: "L turns", es: "Giros en L" },
  "inside-out": { en: "Inside–outside", es: "Interior y exterior" },
  "foundation-stop": { en: "Touch and freeze", es: "Toca y detén" },
  "receive-across": { en: "Receive across the body", es: "Recepción cruzada" },
  "outside-cut": { en: "Outside cuts", es: "Recortes con el exterior" },
  "inside-cut": { en: "Inside cuts", es: "Recortes con el interior" },
  "step-over": { en: "Step-over and exit", es: "Bicicleta y salida" },
  "shield-turn": { en: "Shield and turn", es: "Protege y gira" },
  "weak-roll": { en: "Weaker-foot sole path", es: "Rodadas con el pie menos hábil" },
  "weak-v": { en: "Weaker-foot V pull", es: "Arrastre en V con el pie menos hábil" },
  "weak-cut": { en: "Weaker-foot cuts", es: "Recortes con el pie menos hábil" },
  "pass-brake": { en: "Pass and brake", es: "Pasa y frena" },
  "pass-angle": { en: "Angled pass and collect", es: "Pase diagonal y recogida" },
  "gate-pass": { en: "Pass through a gate", es: "Pase entre marcas" },
  "wall-open": { en: "Wall pass, open out", es: "Pase en pared y apertura" },
  slalom: { en: "Marker slalom", es: "Eslalon entre marcas" },
  "carry-scan": { en: "Carry and scan", es: "Conduce y observa" },
  "partner-first": { en: "Partner first touch", es: "Primer toque en pareja" },
  "keeper-hold": { en: "Keeper soft catch", es: "Recepción suave del portero" },
  "keeper-roll": { en: "Keeper roll distribution", es: "Saque raso del portero" },
} as const;
export function drillName(drill: Pick<Drill, "id" | "name">, locale: Locale = "en") {
  if (!Object.prototype.hasOwnProperty.call(drillNames, drill.id)) return drill.name;
  const authored = drillNames[drill.id as keyof typeof drillNames];
  return drill.name === authored.en
    ? locale === "es"
      ? (drillContentEs[authored.en] ?? authored.es)
      : authored.en
    : drill.name;
}
