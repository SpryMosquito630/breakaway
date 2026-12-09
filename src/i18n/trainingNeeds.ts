import { helpAreaLabels, obstacleLabels, type HelpArea } from "../domain/trainingNeeds";
import type { Locale } from "./catalog";

const helpAreasEs: Record<HelpArea, string> = {
  "ball-close": "Mantener el balón cerca",
  "first-touch": "Mi primer toque",
  passing: "Los pases",
  "beating-defender": "Superar a un defensor",
  finishing: "La definición",
  "weaker-foot": "Usar mi pie menos hábil",
  defending: "La defensa",
  quickness: "Ganar rapidez",
  stamina: "Aguantar más durante los partidos",
  "not-sure": "Todavía no lo sé",
};
const obstaclesEs: Record<string, string> = {
  "ball-runs-away": "El balón se me aleja demasiado",
  "look-down": "Tengo que mirar el balón constantemente",
  "lose-under-pressure": "Pierdo el balón cuando alguien se acerca",
  "touch-too-far": "Mi primer toque aleja demasiado el balón",
  "ball-under-feet": "El balón se me queda entre los pies",
  "touch-wrong-direction": "Mi toque me lleva en la dirección equivocada",
  "pass-off-target": "Mis pases no llegan al jugador o al objetivo",
  "pass-wrong-weight": "Mis pases salen demasiado flojos o fuertes",
  "pass-rushed": "Me apresuro al pasar cuando me presionan",
  "move-predictable": "El defensor anticipa mi movimiento",
  "lose-during-move": "Pierdo el control al intentar un regate",
  "cannot-get-past": "Hago un regate, pero no consigo superarlo",
  "shot-off-target": "Mis tiros se van fuera",
  "shot-weak": "Me cuesta golpear bien el balón",
  "shot-rushed": "Me apresuro cuando tengo una ocasión",
  "avoid-weaker-foot": "Evito usar mi pie menos hábil",
  "weak-touch": "Me cuesta controlar el balón con ese pie",
  "weak-pass": "Mis pases con el pie menos hábil no son precisos",
  "beaten-one-on-one": "Me superan en el uno contra uno",
  "commit-too-early": "Intento quitar el balón demasiado pronto",
  "lose-player": "Pierdo de vista al jugador que estoy marcando",
  "slow-first-steps": "Mis primeros pasos se sienten lentos",
  "slow-change-direction": "Me cuesta cambiar de dirección rápidamente",
  "slow-with-ball": "Voy mucho más lento con el balón",
  "tire-early": "Me canso antes de que termine el partido",
  "cannot-repeat-runs": "Me cuesta repetir las carreras",
  "technique-fades": "Mi control y mis pases empeoran cuando me canso",
  "lose-ball": "Pierdo el balón a menudo",
  "rushed-on-ball": "Siento presión cuando recibo el balón",
  "unsure-what-to-practice": "No sé qué practicar primero",
  "not-sure": "Todavía no lo sé",
};

export function helpAreaLabel(id: HelpArea, locale: Locale): string {
  return locale === "es" ? helpAreasEs[id] : helpAreaLabels[id];
}
export function obstacleLabel(id: string, locale: Locale): string {
  return (locale === "es" ? obstaclesEs[id] : obstacleLabels[id]) ?? id;
}

export const needsCopy = {
  en: {
    focusTitle: "What needs work?",
    focusSubtitle: "Choose any that fit.",
    priorityTitle: "Your main focus?",
    prioritySubtitle: "Choose one.",
    unsureStarter: "We’ll start with ball control.",
    locationSubtitle: "Choose one place.",
    equipmentSubtitle: "Select what you have.",
    equipmentHeading: "Your equipment?",
    ballOnly: "Just a ball",
    markers: "Markers or cones",
    wall: "A suitable wall",
    partner: "A partner",
    setupMismatch: (goal: string) =>
      `No ${goal.toLowerCase()} drill fits this setup. Choose another location or equipment you have, or go back and change your priority.`,
    obstaclesTitle: "What usually goes wrong?",
    obstaclesSubtitle: "Choose any that fit.",
  },
  es: {
    focusTitle: "¿Qué quieres mejorar?",
    focusSubtitle: "Elige las opciones que encajen.",
    priorityTitle: "¿Tu objetivo principal?",
    prioritySubtitle: "Elige una.",
    unsureStarter: "Empezaremos con el control del balón.",
    locationSubtitle: "Elige un lugar.",
    equipmentSubtitle: "Elige lo que tienes.",
    equipmentHeading: "¿Tu material?",
    ballOnly: "Solo un balón",
    markers: "Marcadores o conos",
    wall: "Una pared adecuada",
    partner: "Un compañero",
    setupMismatch: (goal: string) =>
      `Ningún ejercicio de ${goal.toLowerCase()} se adapta a esta configuración. Elige otro lugar o material que tengas, o vuelve atrás y cambia tu prioridad.`,
    obstaclesTitle: "¿Qué suele salir mal?",
    obstaclesSubtitle: "Elige las opciones que encajen.",
  },
} as const;
