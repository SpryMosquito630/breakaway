import type { ProgramId } from "../domain/trainingProgram";

type ProgramCopy = {
  name: string;
  description: string;
  weeks: readonly { title: string; goal: string; rule: string }[];
};
export const programContentEs = {
  "midfielder-4-week": {
    name: "Centrocampista",
    description: "Mira, recibe y conecta.",
    weeks: [
      {
        title: "Control antes del pase",
        goal: "Encuentra un primer toque equilibrado y un pase suave con cada pie.",
        rule: "Para y controla después de cada secuencia. Alterna el lado del pase; realiza el trabajo del pie menos hábil con ese pie.",
      },
      {
        title: "Ábrete al siguiente pase",
        goal: "Recibe de lado hacia el espacio y prepara un ángulo de pase controlado.",
        rule: "Antes de cada repetición, elige una salida a la izquierda o a la derecha. Recibe o gira hacia ella, haz una pausa en equilibrio y pasa o vuelve a empezar.",
      },
      {
        title: "Mira, recibe y conecta",
        goal: "Mira antes de recibir y mantén el siguiente toque a un paso de distancia.",
        rule: "Comprueba el espacio libre antes del envío o del primer toque. Di en voz alta el lado elegido y completa el movimiento a ritmo de caminar.",
      },
      {
        title: "Elige y repite",
        goal: "Enlaza la mirada, el primer toque y el pase; después repite la prueba inicial.",
        rule: "Alterna salidas a izquierda y derecha sin un toque extra de preparación cuando te resulte cómodo. Si pierdes equilibrio o precisión, recupera la pausa de la primera semana.",
      },
    ],
  },
  "defender-4-week": {
    name: "Defensa",
    description: "Recibe lejos de la presión y pasa.",
    weeks: [
      {
        title: "Controla y pasa",
        goal: "Para en equilibrio antes de dar un pase suave.",
        rule: "Controla el balón antes de cada pase. Alterna el pie de pase sin aumentar la distancia.",
      },
      {
        title: "Recibe cruzando el cuerpo",
        goal: "Abre el cuerpo hacia un lado libre para recibir.",
        rule: "Elige el lado de recepción antes del envío; mantén el primer toque a un paso de distancia y haz una pausa antes de pasar.",
      },
      {
        title: "Gira hacia el espacio",
        goal: "Protege el balón cerca y encuentra una salida libre.",
        rule: "Elige la salida antes de moverte. Gira a ritmo de caminar, para y comprueba el siguiente pasillo; sin un rival físico.",
      },
      {
        title: "Recibe y conecta",
        goal: "Enlaza el toque de recepción con un pase controlado.",
        rule: "Mira hacia la salida antes del envío. Recibe hacia ella y pasa suavemente; recupera la pausa si se te escapa el primer toque.",
      },
    ],
  },
  "forward-4-week": {
    name: "Delantero",
    description: "Control cercano, giros y cambios de dirección.",
    weeks: [
      {
        title: "Mantén el balón cerca",
        goal: "Haz rodar el balón, páralo y gira manteniéndolo cerca.",
        rule: "Para después de cada movimiento y recupera la postura. Mantén cada toque a un paso de distancia.",
      },
      {
        title: "Cambia de dirección",
        goal: "Usa el interior y el exterior del pie para encontrar una salida.",
        rule: "Elige el lado del giro antes de dar dos toques caminando. Cambia de dirección, para y cambia de pie en la siguiente repetición.",
      },
      {
        title: "Mira y conduce",
        goal: "Encuentra el siguiente pasillo libre antes de conducir hacia él.",
        rule: "Comprueba el siguiente pasillo antes de moverte. Mantén un ritmo de caminar y para antes de volver a elegir si el balón se adelanta.",
      },
      {
        title: "Gira y pasa",
        goal: "Enlaza un giro controlado con un pase corto.",
        rule: "Di una salida libre, gira hacia ella y da un toque de salida controlado. Mantén los pases cortos y recoge el balón caminando.",
      },
    ],
  },
  "goalkeeper-4-week": {
    name: "Portero",
    description: "Blocajes con los pies en el suelo y distribución controlada.",
    weeks: [
      {
        title: "Blocaje en equilibrio",
        goal: "Atrapa lanzamientos suaves que te haces y controla el balón con los pies.",
        rule: "Mantén los pies en el suelo y recupera el equilibrio tras cada blocaje o contacto con el pie. Solo lanzamientos suaves que te haces; sin tiros ni estiradas.",
      },
      {
        title: "Abre el lado del pase",
        goal: "Recibe cruzando el cuerpo antes de pasar.",
        rule: "Comprueba el lado de recepción antes de que se mueva el balón. Haz una pausa tras el blocaje o el toque de recepción y pasa suavemente.",
      },
      {
        title: "Encuentra al receptor",
        goal: "Levanta la mirada antes de un envío rodado o pase suave.",
        rule: "Mira al receptor antes de cada envío. Distribuye por el suelo y vuelve a la posición inicial antes de la siguiente repetición.",
      },
      {
        title: "Bloca y distribuye",
        goal: "Repite un blocaje equilibrado y una distribución deliberada.",
        rule: "Comprueba el pasillo libre antes de cada envío suave. Mantén los pies en el suelo al atrapar y los envíos rodados cortos; recupera la pausa si pierdes el equilibrio.",
      },
    ],
  },
  "weak-foot-4-week": {
    name: "Pie menos hábil",
    description: "Practica con control con el pie que te cuesta más.",
    weeks: [
      {
        title: "Encuentra el contacto",
        goal: "Guía y para el balón con tu pie menos hábil.",
        rule: "Usa el pie menos hábil para el contacto que mueve el balón. Para y camina alrededor para volver a empezar en lugar de cambiar al pie más cómodo.",
      },
      {
        title: "Arrastra y cambia",
        goal: "Usa la suela y el interior del mismo pie.",
        rule: "Mantén cada arrastre o V corto. Para bajo la suela del pie menos hábil antes de recuperar la postura.",
      },
      {
        title: "Elige una dirección",
        goal: "Dirige el balón hacia ambos lados con el pie menos hábil.",
        rule: "Elige una salida libre antes del primer toque con el pie menos hábil. Muévete a ritmo de caminar y para antes de volver a elegir.",
      },
      {
        title: "Prepara y pasa",
        goal: "Enlaza un toque de preparación con el pie menos hábil y un pase corto.",
        rule: "Usa el pie menos hábil para preparar y pasar cuando el ejercicio lo permita. Mantén la misma distancia corta; haz una pausa si pierdes precisión.",
      },
    ],
  },
} as const satisfies Record<ProgramId, ProgramCopy>;
