import type { PlayerStyle } from "../domain/playerStyles";
import type { Locale } from "./catalog";
const spanish: Record<
  PlayerStyle["id"],
  { role: string; description: string; tags: string[] }
> = {
  "kevin-de-bruyne": {
    role: "CREADOR DE ÉLITE",
    description: "Pases, asistencias, centros y control del ritmo.",
    tags: ["Pases", "Centros", "Ritmo"],
  },
  pedri: {
    role: "MAESTRO BAJO PRESIÓN",
    description: "Primer toque, percepción y pases en espacios reducidos.",
    tags: ["Primer toque", "Visión", "Pases"],
  },
  "sergio-busquets": {
    role: "ORGANIZADOR DESDE ATRÁS",
    description: "Colocación, ritmo e intercepciones.",
    tags: ["Colocación", "Ritmo", "Pases"],
  },
  "declan-rice": {
    role: "ANCLA RECUPERADORA",
    description: "Intercepciones, resistencia y conducciones hacia delante.",
    tags: ["Entradas", "Resistencia", "Conducción"],
  },
  "erling-haaland": {
    role: "REMATADOR EXPLOSIVO",
    description: "Desmarques a la espalda, remates potentes y movimiento en el área.",
    tags: ["Remate", "Movimiento", "Potencia"],
  },
  "harry-kane": {
    role: "NUEVE COMPLETO",
    description: "Definición precisa, juego de espaldas y pases al desmarque.",
    tags: ["Remate", "Asociación", "Pases"],
  },
  "kylian-mbappe": {
    role: "VELOCIDAD DIRECTA",
    description: "Carreras explosivas, uno contra uno y conducción hacia portería.",
    tags: ["Velocidad", "Regate", "Remate"],
  },
  "mohamed-salah": {
    role: "EXTREMO CON GOL",
    description: "Recortes hacia dentro, desmarques diagonales y definición serena.",
    tags: ["Movimiento", "Regate", "Remate"],
  },
  "bukayo-saka": {
    role: "EXTREMO CREATIVO",
    description: "Control cercano, combinaciones y ocasiones desde la banda.",
    tags: ["Control", "Creatividad", "Centros"],
  },
  "virgil-van-dijk": {
    role: "DEFENSA CON MANDO",
    description: "Lectura del peligro, duelos aéreos y distribución tranquila.",
    tags: ["Colocación", "Juego aéreo", "Pases"],
  },
  "william-saliba": {
    role: "CENTRAL SERENO",
    description: "Defensa en el uno contra uno, recuperaciones y salida del balón.",
    tags: ["Entradas", "Recuperación", "Serenidad"],
  },
  "jules-kounde": {
    role: "RECUPERADOR VERSÁTIL",
    description: "Reacciones defensivas rápidas, marcaje cercano y apoyo a la posesión.",
    tags: ["Marcaje", "Agilidad", "Pases"],
  },
  "achraf-hakimi": {
    role: "LATERAL OFENSIVO",
    description: "Desdoblamientos, velocidad para recuperar y creación desde la banda.",
    tags: ["Velocidad", "Desdoblamientos", "Centros"],
  },
  "trent-alexander-arnold": {
    role: "ORGANIZADOR DE BANDA",
    description:
      "Cambios de orientación, centros tempranos y búsqueda de espacios para crear.",
    tags: ["Pases", "Centros", "Visión"],
  },
  "manuel-neuer": {
    role: "PORTERO LÍBERO",
    description:
      "Lectura de pases al espacio, posición adelantada y distribución segura.",
    tags: ["Anticipación", "Distribución", "Colocación"],
  },
  "alisson-becker": {
    role: "ÚLTIMA LÍNEA SERENA",
    description: "Decisiones en el uno contra uno, blocajes fiables y pases tranquilos.",
    tags: ["Blocaje", "Decisiones", "Pases"],
  },
  "thibaut-courtois": {
    role: "ESPECIALISTA EN PARADAS",
    description: "Alcance, paradas por reflejos y dominio del área.",
    tags: ["Reflejos", "Alcance", "Juego aéreo"],
  },
  "andrew-robertson": {
    role: "DESDOBLAMIENTO CONSTANTE",
    description: "Carreras de apoyo, centros tempranos y recuperaciones decididas.",
    tags: ["Resistencia", "Centros", "Desdoblamientos"],
  },
  "theo-hernandez": {
    role: "LATERAL CON RECORRIDO",
    description: "Conducciones potentes, aceleraciones al espacio y apoyo ofensivo.",
    tags: ["Conducción", "Velocidad", "Potencia"],
  },
  "alphonso-davies": {
    role: "RECUPERACIÓN VELOZ",
    description: "Regate explosivo, carreras de recuperación y amplitud por la banda.",
    tags: ["Velocidad", "Regate", "Recuperación"],
  },
  "lionel-messi": {
    role: "CREADOR CON GOL",
    description: "Control cercano, pases disimulados y espacios para definir.",
    tags: ["Control", "Visión", "Remate"],
  },
  "son-heung-min": {
    role: "DESMARQUE AMBIDIESTRO",
    description:
      "Desmarques a la espalda, combinaciones rápidas y remates con ambos pies.",
    tags: ["Movimiento", "Velocidad", "Remate"],
  },
  "joshua-kimmich": {
    role: "ORGANIZADOR COMPLETO",
    description: "Lectura del juego, distribución precisa y cobertura de los compañeros.",
    tags: ["Percepción", "Pases", "Colocación"],
  },
  "david-alaba": {
    role: "DEFENSA CON SALIDA",
    description: "Lectura del juego, avances al mediocampo y pases entre líneas.",
    tags: ["Anticipación", "Pases", "Versatilidad"],
  },
  ederson: {
    role: "PORTERO DISTRIBUIDOR",
    description:
      "Posesión tranquila, pases largos precisos y decisiones rápidas al salir.",
    tags: ["Distribución", "Serenidad", "Decisiones"],
  },
};
const markers: Record<string, string> = {
  ST: "DC",
  LW: "EI",
  RW: "ED",
  AM: "MCO",
  LM: "MI",
  CM: "MC",
  RM: "MD",
  DM: "MCD",
  LB: "LI",
  RB: "LD",
  CB: "DFC",
  GK: "POR",
  RWB: "CAD",
  LWB: "CAI",
};
/** Only fixed football-position abbreviations. Unknown/custom labels stay verbatim. */
export function pitchLabel(value: string, locale: Locale) {
  return locale === "es"
    ? value
        .split(" · ")
        .map((part) => markers[part] ?? part)
        .join(" · ")
    : value;
}
export function presentPlayerStyle(player: PlayerStyle, locale: Locale) {
  return locale === "es"
    ? { ...player, ...spanish[player.id], position: pitchLabel(player.position, locale) }
    : player;
}
