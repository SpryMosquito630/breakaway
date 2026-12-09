import type { ExpansionDefinition } from "./types";
export const weakerFootDefinitions: ExpansionDefinition[] = [
  {
    id: "weak-juggle-catch",
    name: ["Weaker-foot lift and catch", "Eleva y atrapa con el pie menos hábil"],
    skill: "Weaker foot",
    gear: [],
    space: "Open space",
    level: "New to training",
    cue: [
      "Low lift, calm ankle, catch to reset.",
      "Eleva bajo, controla el tobillo y atrapa para reiniciar.",
    ],
    steps: [
      [
        "Stand in a clear patch and hold the ball just above your weaker foot. Keep your standing knee relaxed.",
        "Colócate en una zona despejada y sujeta el balón justo encima del pie menos hábil. Mantén flexible la rodilla de apoyo.",
      ],
      [
        "Drop the ball, let it bounce and lift it gently with the weaker foot's laces. Keep the lift below your waist and catch it with your hands.",
        "Suelta el balón, deja un bote y elévalo suavemente con el empeine del pie menos hábil. Mantén la elevación bajo la cintura y atrápalo con las manos.",
      ],
      [
        "Set both feet before the next attempt. Use the catch to restart without rescuing the touch with your stronger foot.",
        "Apoya ambos pies antes del siguiente intento. Usa la atrapada para reiniciar sin salvar el toque con el pie más hábil.",
      ],
    ],
    tip: [
      "A single low accurate lift is useful practice; catching between attempts is part of the task.",
      "Una elevación baja y precisa ya es útil; atrapar entre intentos forma parte del ejercicio.",
    ],
    tasks: [
      [
        "Use one bounce, one gentle weaker-foot lift and a hand catch.",
        "Usa un bote, una elevación suave del pie menos hábil y una atrapada con las manos.",
      ],
      [
        "Lift a low self-drop with the weaker foot before it bounces, then catch.",
        "Eleva una caída baja propia con el pie menos hábil antes del bote y atrapa.",
      ],
      [
        "Link two low weaker-foot lifts with a bounce between them, then catch and reset.",
        "Enlaza dos elevaciones bajas del pie menos hábil con un bote entre ellas y luego atrapa y reinicia.",
      ],
    ],
    work: 30,
    rest: 20,
    counts: [3, 4, 5],
    unit: ["low lifts and catches", "elevaciones bajas y atrapadas"],
    watch: [
      "The weaker laces send the ball upward within comfortable catching reach.",
      "El empeine menos hábil eleva el balón dentro de un alcance cómodo para atraparlo.",
    ],
    mistake: [
      "Kicking high to buy time. Use a smaller lift and restart from a lower drop.",
      "Golpear alto para ganar tiempo. Eleva menos y reinicia con una caída más baja.",
    ],
    source: {
      publisher: "US Youth Soccer",
      title: "Self Training: Ways to help athletes improve performance on their own",
      url: "https://www.usyouthsoccer.org/wp-content/uploads/sites/160/2023/09/Self-Training-Ways-to-help-athletes-improve-performance-on-their-own.pdf",
      principle: "Individual juggling can build confidence with varied foot contacts.",
    },
    distinction:
      "Adds an upward laces contact and hand-reset aerial coordination to a weaker-foot catalog previously limited to ground rolls, cuts and V-pulls.",
    development:
      "All supported ages can start with a low drop and bounce. Progress by contact quality rather than a continuous juggling score; no heading or high kicks.",
  },
  {
    id: "weak-release-support",
    name: ["Weaker-foot release to moving support", "Pase menos hábil al apoyo móvil"],
    skill: "Weaker foot",
    gear: ["partner", "markers"],
    space: "Open space",
    level: "Some experience",
    cue: [
      "See the support, set the weaker side.",
      "Mira el apoyo y prepara el lado menos hábil.",
    ],
    steps: [
      [
        "Mark two wide receiving gates a few steps ahead. You start with the ball centrally; your partner begins between the gates and chooses one to offer support.",
        "Marca dos puertas receptoras anchas unos pasos delante. Empieza con el balón en el centro; el compañero se coloca entre las puertas y elige una para ofrecer apoyo.",
      ],
      [
        "Watch the partner's movement, use the weaker foot to set the ball into the correct passing angle and release a ground pass through their gate with that same foot.",
        "Mira el movimiento del compañero, usa el pie menos hábil para orientar el balón al ángulo correcto y pasa raso por su puerta con ese mismo pie.",
      ],
      [
        "Receive the gentle return with either foot, stop and reset before another weaker-foot release. Swap roles each round and keep both lanes clear.",
        "Recibe la devolución suave con cualquier pie, detén y reinicia antes de otro pase menos hábil. Alterna roles cada ronda y deja ambos carriles libres.",
      ],
    ],
    tip: [
      "The support chooses the lane; this is a directional decision with the weaker foot rather than a faster touch-count challenge.",
      "El apoyo elige el carril; se decide la dirección con el pie menos hábil en vez de buscar más toques rápidos.",
    ],
    tasks: [
      [
        "The partner waits in an announced gate; set and pass with the weaker foot from a still ball.",
        "El compañero espera en una puerta anunciada; prepara y pasa con el pie menos hábil desde balón parado.",
      ],
      [
        "The partner chooses either gate while you control the ball; use the weaker foot for both setup and release.",
        "El compañero elige cualquier puerta mientras controlas; usa el pie menos hábil para preparar y pasar.",
      ],
      [
        "Begin with two close weaker-foot carrying touches; read the support movement and release without the extra sole stop.",
        "Empieza con dos toques cortos de conducción menos hábil; lee el apoyo y pasa sin la parada extra de planta.",
      ],
    ],
    work: 30,
    rest: 20,
    counts: [2, 3, 4],
    unit: ["weaker-foot support passes", "pases menos hábiles al apoyo"],
    watch: [
      "The support movement determines your setup angle, with both setup and delivery on the weaker foot.",
      "El movimiento de apoyo decide el ángulo, preparando y enviando con el pie menos hábil.",
    ],
    mistake: [
      "Switching to the stronger foot when the support changes side. Stop, re-angle the ball and restart on the weaker side.",
      "Cambiar al pie más hábil al moverse el apoyo. Detén, reajusta el ángulo y reinicia con el lado menos hábil.",
    ],
    source: {
      publisher: "FIFA Training Centre",
      title: "Individual actions: Developing central midfielders",
      url: "https://www.fifatrainingcentre.com/en/practice/talent-coach-programme/position-specific-training/individual-actions-developing-central-midfielders.php",
      principle:
        "Orientation and choice of contact surface connect reception with the next pass.",
    },
    distinction:
      "Combines live support recognition with a weaker-foot setup and release; no other new passing routine restricts both carrying and delivery to that foot under a changing target.",
    development:
      "All age bands can use the first stage at short distance. Add the moving target only once the weaker-foot ground pass is comfortable.",
  },
];
