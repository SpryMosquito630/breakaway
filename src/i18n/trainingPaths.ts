import { trainingPaths } from "../domain/training";
import type { Locale } from "./catalog";
const paths = {
  keeper: {
    name: "Portero · Manos y distribución",
    body: "Blocaje suave, pases con ambos pies y observación. Sin lanzarse al suelo ni parar tiros.",
  },
  defender: {
    name: "Defensa · Recibe y pasa",
    body: "Recibe hacia un espacio, observa y realiza un pase controlado.",
  },
  midfielder: {
    name: "Centrocampista · Observa y conecta",
    body: "Primer toque, posición corporal abierta y pases con ambos pies.",
  },
  forward: {
    name: "Delantero · Gira y conduce",
    body: "Control cercano, cambios de dirección y pase después de un giro.",
  },
  "weak-foot": {
    name: "Pie menos hábil · Repetición controlada",
    body: "Empieza despacio con el pie menos cómodo. La precisión va antes que la velocidad.",
  },
} as const;
export function presentTrainingPath(
  path: (typeof trainingPaths)[number],
  locale: Locale,
) {
  if (locale !== "es") return path;
  const canonical = trainingPaths.find((p) => p.id === path.id);
  const spanish = paths[path.id];
  return {
    ...path,
    name: path.name === canonical?.name ? spanish.name : path.name,
    body: path.body === canonical?.body ? spanish.body : path.body,
  };
}
