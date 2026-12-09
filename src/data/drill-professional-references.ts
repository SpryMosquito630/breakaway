import { validYoutubeDemo, type YoutubeDrillDemo } from "../domain/drillVideo";
import {
  additionalProfessionalMatches,
  additionalProfessionalSources,
} from "./professional-reference-expansion";

/** Existing creator videos, reviewed as core actions only. No source media is bundled. */
export const professionalReferenceSources = {
  ...additionalProfessionalSources,
  ObncYq18lMw: {
    videoId: "ObncYq18lMw",
    title:
      "50 Ball Mastery Exercises To Improve Foot Skills and Fast Feet | Ball Control Drills For Footballers",
    creator: "7mlc",
    channelId: "UC9xRcqG8V6yNi6Hum92EoGg",
    creatorPage: "https://www.youtube.com/channel/UC9xRcqG8V6yNi6Hum92EoGg",
    page: "https://www.youtube.com/watch?v=ObncYq18lMw",
    durationSeconds: 816,
    public: true,
    embeddable: true,
    madeForKids: false,
    providerReview: {
      method: "youtube-data-api-v3",
      checkedAt: "2026-12-02T16:09:36.328Z",
      expiresAt: "2027-01-01T16:09:36.328Z",
    },
    rights: {
      delivery: "official-player-only",
      offlineRedistribution: "not-cleared",
      licenseGrant: "none-verified",
    },
  },
  LHBtCXuA4zI: {
    videoId: "LHBtCXuA4zI",
    title:
      "5 First Touches Every Player Should Master | Improve Your First Touch With These Exercises",
    creator: "7mlc",
    channelId: "UC9xRcqG8V6yNi6Hum92EoGg",
    creatorPage: "https://www.youtube.com/channel/UC9xRcqG8V6yNi6Hum92EoGg",
    page: "https://www.youtube.com/watch?v=LHBtCXuA4zI",
    durationSeconds: 632,
    public: true,
    embeddable: true,
    madeForKids: false,
    providerReview: {
      method: "youtube-data-api-v3",
      checkedAt: "2026-12-02T16:09:36.328Z",
      expiresAt: "2027-01-01T16:09:36.328Z",
    },
    rights: {
      delivery: "official-player-only",
      offlineRedistribution: "not-cleared",
      licenseGrant: "none-verified",
    },
  },
} as const;

export type ProfessionalDrillReference = YoutubeDrillDemo & {
  scope: "core-action";
  source: (typeof professionalReferenceSources)[keyof typeof professionalReferenceSources];
  match: {
    sourceAction: string;
    footAndDirection: string;
    setupDifferences: readonly string[];
    evidenceTimestamps: readonly number[];
    evidenceFile: string;
    fullRoutineVerified: false;
    allStagesVerified: false;
  };
};

type Match = {
  drillIds: readonly string[];
  sourceId: keyof typeof professionalReferenceSources;
  startSeconds: number;
  endSeconds: number;
  action: string;
  footAndDirection: string;
  description: string;
  limit: string;
  es: { description: string; limit: string };
  setupDifferences: readonly string[];
  review: {
    evidence: string;
    evidenceTimestamps: readonly number[];
    evidenceFile: string;
  };
};

const matches: readonly Match[] = [
  ...additionalProfessionalMatches,
  {
    drillIds: ["sole"],
    sourceId: "ObncYq18lMw",
    startSeconds: 52,
    endSeconds: 58,
    action: "3. Sole Rolls",
    footAndDirection:
      "Soles alternate lateral rolls; opposite foot receives each returning ball.",
    description:
      "Alternating soles roll the ball across the body and stop its sideways path.",
    limit: "Technique example; use your drill\u2019s gentle pace and pauses.",
    es: {
      description:
        "Las plantas alternan rodados por delante del cuerpo y detienen el recorrido lateral.",
      limit: "Ejemplo t\u00e9cnico; sigue el ritmo suave y las pausas de tu ejercicio.",
    },
    setupDifferences: [
      "Faster continuous repetitions; app sets pauses, counts and stages.",
    ],
    review: {
      evidence:
        "2026-12-03 framing review: chronological 2fps complete source frames 52–58s, displayed at 320px width. Original close camera keeps both feet and ball large and readable throughout. Alternating soles roll the ball laterally across the body; the opposite sole arrests and returns it. No crop, zoom or mask applied to the official player.",
      evidenceTimestamps: [52, 55.0, 57.5],
      evidenceFile:
        "work/consistent-video-sources/framing-2026-12-03/sole/phone-sheet.jpg",
    },
  },
  {
    drillIds: ["toe-taps"],
    sourceId: "ObncYq18lMw",
    startSeconds: 29,
    endSeconds: 34,
    action: "1. Toe Taps",
    footAndDirection:
      "Anatomical feet alternate top-of-ball contacts; ball remains in place.",
    description:
      "Alternating soles tap the top of a stationary ball, with small balanced support-leg hops.",
    limit: "Technique example; slow down and reset whenever the ball moves.",
    es: {
      description:
        "Las plantas alternan toques sobre un bal\u00f3n parado, con peque\u00f1os saltos equilibrados.",
      limit:
        "Ejemplo t\u00e9cnico; baja el ritmo y vuelve a colocarte si se mueve el bal\u00f3n.",
    },
    setupDifferences: [
      "Source cadence faster than beginner app stages; selected original close camera shows foot contacts.",
    ],
    review: {
      evidence:
        "2026-12-03 framing review: chronological 2fps complete source frames 29–34s, displayed at 320px width. Original close camera keeps both feet and ball large and readable throughout. Alternating feet tap the top of the stationary ball; both contact and support feet remain clearly visible. No crop, zoom or mask applied to the official player.",
      evidenceTimestamps: [29, 31.5, 33.5],
      evidenceFile:
        "work/consistent-video-sources/framing-2026-12-03/toe-taps/phone-sheet.jpg",
    },
  },
  {
    drillIds: ["inside"],
    sourceId: "ObncYq18lMw",
    startSeconds: 93.5,
    endSeconds: 99,
    action: "6. Croquetas",
    footAndDirection:
      "Inside surfaces of opposite feet transfer the ball across the stance.",
    description:
      "Inside-foot contacts transfer the ball between the two feet while the player takes small lateral steps.",
    limit: "The example moves sideways; keep your own touches close between your feet.",
    es: {
      description:
        "Los interiores de ambos pies trasladan el bal\u00f3n entre los pies con peque\u00f1os pasos laterales.",
      limit:
        "El ejemplo se desplaza de lado; mant\u00e9n tus toques cerca y entre los pies.",
    },
    setupDifferences: [
      "Source is a lateral croqueta sequence, not the entire stationary app practice.",
    ],
    review: {
      evidence:
        "2026-12-03 framing review: chronological 2fps complete source frames 93.5–99s, displayed at 320px width. Original close camera keeps both feet and ball large and readable throughout. Opposite inside surfaces transfer the ball across the stance with small lateral steps. No crop, zoom or mask applied to the official player.",
      evidenceTimestamps: [93.5, 96.25, 98.5],
      evidenceFile:
        "work/consistent-video-sources/framing-2026-12-03/inside/phone-sheet.jpg",
    },
  },
  {
    drillIds: ["dribble-double-touch"],
    sourceId: "ObncYq18lMw",
    startSeconds: 93.5,
    endSeconds: 99,
    action: "6. Croquetas",
    footAndDirection:
      "One inside foot sends across the stance; the other inside foot receives and redirects.",
    description:
      "A pair of inside-foot contacts moves the ball sideways across the player before resetting the other way.",
    limit: "Copy the two inside contacts; use your lane and reset as written.",
    es: {
      description:
        "Dos contactos interiores trasladan el bal\u00f3n de lado antes de volver hacia el otro lado.",
      limit:
        "Copia los dos contactos interiores; usa tu carril y vuelve a colocarte seg\u00fan los pasos.",
    },
    setupDifferences: [
      "Source has no marked lane or live opponent; no app decision stage or burst distance is verified.",
    ],
    review: {
      evidence:
        "2026-12-03 framing review: chronological 2fps complete source frames 93.5–99s, displayed at 320px width. Original close camera keeps both feet and ball large and readable throughout. Paired opposite inside-foot contacts transfer and redirect the ball sideways across the stance. No crop, zoom or mask applied to the official player.",
      evidenceTimestamps: [93.5, 96.25, 98.5],
      evidenceFile:
        "work/consistent-video-sources/framing-2026-12-03/inside/phone-sheet.jpg",
    },
  },
  {
    drillIds: ["inside-out"],
    sourceId: "ObncYq18lMw",
    startSeconds: 139.5,
    endSeconds: 146.5,
    action: "9. Inside Outsides",
    footAndDirection:
      "The same foot alternates inside and outside lateral contacts, then changes feet.",
    description:
      "The inside and outside of the same foot move the ball sideways before the other foot repeats.",
    limit:
      "The example changes feet sooner; follow your four-touch and sole-stop sequence.",
    es: {
      description:
        "El interior y el exterior del mismo pie mueven el bal\u00f3n de lado antes de repetir con el otro.",
      limit:
        "El ejemplo cambia antes de pie; sigue tu secuencia de cuatro toques y parada con la planta.",
    },
    setupDifferences: [
      "Source switches feet without prescribed four-touch count and sole-stop reset.",
    ],
    review: {
      evidence:
        "2026-12-03 framing review: chronological 2fps complete source frames 139.5–146.5s, displayed at 320px width. Original close camera keeps both feet and ball large and readable throughout. The inside and outside of one foot move the ball laterally, then the other foot repeats. No crop, zoom or mask applied to the official player.",
      evidenceTimestamps: [139.5, 143.0, 146.0],
      evidenceFile:
        "work/consistent-video-sources/framing-2026-12-03/inside-out/phone-sheet.jpg",
    },
  },
  {
    drillIds: ["weak"],
    sourceId: "ObncYq18lMw",
    startSeconds: 139.5,
    endSeconds: 146.5,
    action: "9. Inside Outsides",
    footAndDirection:
      "Each anatomical foot demonstrates inside/outside; demonstrator dominance is unknown.",
    description: "The same-foot inside/outside contact pair is visible on both sides.",
    limit:
      "Use your own weaker foot; the example switches feet without your travel and reset.",
    es: {
      description:
        "Se ve la pareja de contactos interior y exterior del mismo pie en ambos lados.",
      limit:
        "Usa tu pie menos h\u00e1bil; el ejemplo cambia de pie sin tu desplazamiento y recolocaci\u00f3n.",
    },
    setupDifferences: [
      "Source foot dominance is unknown; source switches feet and omits app travel and sole-stop reset.",
    ],
    review: {
      evidence:
        "2026-12-03 framing review: chronological 2fps complete source frames 139.5–146.5s, displayed at 320px width. Original close camera keeps both feet and ball large and readable throughout. The inside/outside pair uses the same anatomical foot before changing sides; foot dominance is not inferred. No crop, zoom or mask applied to the official player.",
      evidenceTimestamps: [139.5, 143.0, 146.0],
      evidenceFile:
        "work/consistent-video-sources/framing-2026-12-03/inside-out/phone-sheet.jpg",
    },
  },
  {
    drillIds: ["outside-cut"],
    sourceId: "ObncYq18lMw",
    startSeconds: 108,
    endSeconds: 114,
    action: "7. Outside Cuts",
    footAndDirection:
      "Outside edge cuts the ball across the travel direction; body turns and follows.",
    description:
      "The outside of a foot cuts the ball into a new direction and the player turns to follow it.",
    limit:
      "The example repeats quickly; use two gentle approach touches and alternate feet.",
    es: {
      description:
        "El exterior de un pie recorta el bal\u00f3n hacia una nueva direcci\u00f3n y el jugador gira para seguirlo.",
      limit:
        "El ejemplo repite deprisa; usa dos toques suaves de entrada y alterna los pies.",
    },
    setupDifferences: [
      "Source cycles cuts quickly without exact app two-touch approach or walking pace.",
    ],
    review: {
      evidence:
        "2026-12-03 framing review: chronological 2fps complete source frames 108–114s, displayed at 320px width. Original close camera keeps both feet and ball large and readable throughout. Outside surface redirects the ball across the previous travel direction; support steps follow the cut. No crop, zoom or mask applied to the official player.",
      evidenceTimestamps: [108, 111.0, 113.5],
      evidenceFile:
        "work/consistent-video-sources/framing-2026-12-03/outside-cut/phone-sheet.jpg",
    },
  },
  {
    drillIds: ["v-pull"],
    sourceId: "ObncYq18lMw",
    startSeconds: 156.5,
    endSeconds: 164.5,
    action: "10. SL V Cuts",
    footAndDirection:
      "Sole pulls back; inside of that same anatomical foot pushes diagonally out.",
    description:
      "One foot pulls the ball back with its sole and pushes it diagonally away with its inside.",
    limit: "One-foot example; alternate feet after each V as written.",
    es: {
      description:
        "Un pie arrastra el bal\u00f3n con la planta y lo empuja en diagonal con el interior del mismo pie.",
      limit:
        "Ejemplo con un pie; alterna los pies despu\u00e9s de cada V seg\u00fan los pasos.",
    },
    setupDifferences: ["Source repeats one foot rather than alternating each V."],
    review: {
      evidence:
        "2026-12-03 framing review: chronological 2fps complete source frames 156.5–164.5s, displayed at 320px width. Original close camera keeps both feet and ball large and readable throughout. The same foot pulls back with the sole and pushes diagonally away with its inside. No crop, zoom or mask applied to the official player.",
      evidenceTimestamps: [156.5, 160.5, 164.0],
      evidenceFile:
        "work/consistent-video-sources/framing-2026-12-03/v-pull/phone-sheet.jpg",
    },
  },
  {
    drillIds: ["weak-v"],
    sourceId: "ObncYq18lMw",
    startSeconds: 156.5,
    endSeconds: 164.5,
    action: "10. SL V Cuts",
    footAndDirection:
      "Same-foot sole pull and inside diagonal exit; actor foot dominance unknown.",
    description:
      "A same-foot sole pullback and inside diagonal push repeat in a compact V shape.",
    limit: "Choose your own weaker foot and walk around to reset as written.",
    es: {
      description:
        "Se repiten un arrastre con la planta y un empuje interior diagonal del mismo pie formando una V corta.",
      limit:
        "Elige tu pie menos h\u00e1bil y camina para volver a colocarte seg\u00fan los pasos.",
    },
    setupDifferences: [
      "Actor dominance unknown; source omits learner walk-around reset and prescribed sole stop.",
    ],
    review: {
      evidence:
        "2026-12-03 framing review: chronological 2fps complete source frames 156.5–164.5s, displayed at 320px width. Original close camera keeps both feet and ball large and readable throughout. Same-foot sole pullback and inside diagonal push form the compact V; foot dominance is not inferred. No crop, zoom or mask applied to the official player.",
      evidenceTimestamps: [156.5, 160.5, 164.0],
      evidenceFile:
        "work/consistent-video-sources/framing-2026-12-03/v-pull/phone-sheet.jpg",
    },
  },
  {
    drillIds: ["l-turn"],
    sourceId: "ObncYq18lMw",
    startSeconds: 247,
    endSeconds: 253.5,
    action: "16. L Drags",
    footAndDirection: "Sole pulls back; same foot taps sideways behind the standing leg.",
    description:
      "A sole pullback is followed by the same foot\u2019s sideways touch behind the supporting leg.",
    limit: "Copy the L touch, then turn and collect the ball as written.",
    es: {
      description:
        "Tras un arrastre con la planta, el mismo pie toca de lado por detr\u00e1s de la pierna de apoyo.",
      limit:
        "Copia el toque en L y despu\u00e9s gira y recoge el bal\u00f3n seg\u00fan los pasos.",
    },
    setupDifferences: [
      "Source repeats compact L touches with little body rotation; app turn/collection follows the demonstrated touch.",
    ],
    review: {
      evidence:
        "2026-12-03 framing review: chronological 2fps complete source frames 247–253.5s, displayed at 320px width. Original close camera keeps both feet and ball large and readable throughout. Sole pullback followed by a same-foot sideways touch behind the planted support leg. No crop, zoom or mask applied to the official player.",
      evidenceTimestamps: [247, 250.25, 253.0],
      evidenceFile:
        "work/consistent-video-sources/framing-2026-12-03/l-turn/phone-sheet.jpg",
    },
  },
  {
    drillIds: ["dribble-cruyff"],
    sourceId: "ObncYq18lMw",
    startSeconds: 546,
    endSeconds: 551.5,
    action: "36. Cruyffs",
    footAndDirection:
      "Inside foot hooks ball behind planted support leg; body pivots into exit.",
    description:
      "The inside of the foot hooks the ball behind the standing leg before the body turns and follows.",
    limit:
      "Technique example; use your drill\u2019s slower approach and controlled exit.",
    es: {
      description:
        "El interior del pie engancha el bal\u00f3n por detr\u00e1s de la pierna de apoyo antes de girar y seguirlo.",
      limit:
        "Ejemplo t\u00e9cnico; usa la entrada m\u00e1s lenta y la salida controlada de tu ejercicio.",
    },
    setupDifferences: [
      "Source is rapid repeated turns without authored decision or distance stages.",
    ],
    review: {
      evidence:
        "Focused chronological 2fps source frames 546\u2013551.5s: The inside of the foot hooks the ball behind the standing leg before the body turns and follows. Wide full-body action and individual contacts reviewed; source action 36. Cruyffs.",
      evidenceTimestamps: [546, 548.75, 551.0],
      evidenceFile:
        "work/consistent-video-sources/ball-mastery-mapping/cruyff-final-sheet.jpg",
    },
  },
  {
    drillIds: ["receive-across"],
    sourceId: "LHBtCXuA4zI",
    startSeconds: 72,
    endSeconds: 80,
    action:
      "Inside-foot cushioning of incoming ground ball across body into opposite-side space.",
    footAndDirection:
      "Both anatomical feet demonstrated in mirrored directions; far/back-foot receive. Demonstrator dominance not inferred.",
    description:
      "Inside-foot cushioning of incoming ground ball across body into opposite-side space.",
    limit:
      "Uses a wall feed and extra movement; copy the soft across-body touch after your self-roll.",
    es: {
      description:
        "Usa pase de pared y movimiento extra; copia el control suave cruzado tras tu propia rodada.",
      limit:
        "Usa pase de pared y movimiento extra; copia el control suave cruzado tras tu propia rodada.",
    },
    setupDifferences: [
      "Source feeds from wall, not a self-roll.",
      "Source has four cones and checking/backpedalling.",
    ],
    review: {
      evidence:
        "72s: After near-wall bounce pass, ball returns toward player backpedalling to rear cones.; 73.5s: Player opens stance and receives across body with inside of the far foot.; 74.5s: Ball reaches other side within his next step; opposite leg sets up pass.; 75s: Opposite-foot inside pass sent back toward wall.; 76.5s: Return received on mirrored side; player prepares across-body directional touch.; 78s: Player follows with forward checking movement after return pass.",
      evidenceTimestamps: [72, 73.5, 74.5, 75, 76.5, 78],
      evidenceFile:
        "work/consistent-video-sources/firsttouch-mapping/frames/first-explained/frame_007.jpg",
    },
  },
  {
    drillIds: ["wall-open"],
    sourceId: "LHBtCXuA4zI",
    startSeconds: 72,
    endSeconds: 80,
    action:
      "Receive wall return across body on far foot, return with other foot; reverse direction next cycle.",
    footAndDirection:
      "Inside of far/back foot receives; opposite inside foot passes. Both sides visible; no weaker-foot claim.",
    description:
      "Receive wall return across body on far foot, return with other foot; reverse direction next cycle.",
    limit:
      "Adds cones and extra wall movement; practise only your receive-across and opposite-foot return.",
    es: {
      description:
        "A\u00f1ade conos y movimiento extra; practica tu control cruzado y devoluci\u00f3n con el otro pie.",
      limit:
        "A\u00f1ade conos y movimiento extra; practica tu control cruzado y devoluci\u00f3n con el otro pie.",
    },
    setupDifferences: [
      "Adds four cones, near-wall one-touch bounce, checking toward wall and backpedalling.",
      "Faster and firmer than beginner written version.",
    ],
    review: {
      evidence:
        "72s: After near-wall bounce pass, ball returns toward player backpedalling to rear cones.; 73.5s: Player opens stance and receives across body with inside of the far foot.; 74.5s: Ball reaches other side within his next step; opposite leg sets up pass.; 75s: Opposite-foot inside pass sent back toward wall.; 76.5s: Return received on mirrored side; player prepares across-body directional touch.; 78s: Player follows with forward checking movement after return pass.",
      evidenceTimestamps: [72, 73.5, 74.5, 75, 76.5, 78],
      evidenceFile:
        "work/consistent-video-sources/firsttouch-mapping/frames/first-explained/frame_007.jpg",
    },
  },
  {
    drillIds: ["wall"],
    sourceId: "LHBtCXuA4zI",
    startSeconds: 100,
    endSeconds: 108,
    action:
      "Inside-foot wall pass, controlled directional receiving touch, next grounded inside pass.",
    footAndDirection:
      "Both feet used across repeating receive/pass cycles; first touch stays within a stride. No dominance inferred.",
    description:
      "Inside-foot wall pass, controlled directional receiving touch, next grounded inside pass.",
    limit:
      "Adds cones and one-touch rebounds; use your written cushion-then-pass rhythm.",
    es: {
      description:
        "A\u00f1ade conos y rebotes a un toque; sigue el ritmo escrito de controlar y pasar.",
      limit:
        "A\u00f1ade conos y rebotes a un toque; sigue el ritmo escrito de controlar y pasar.",
    },
    setupDifferences: [
      "Adds cones and forward/backward checking.",
      "Some intervening rebounds are one-touch, not all returns are two-touch.",
    ],
    review: {
      evidence:
        "100s: Wall visible at left; ball travels from wall lane toward player.; 101.5s: Soft directional reception near rear cones.; 102s: Ground pass travels back toward wall; player checks toward it.; 103s: Wall rebound returns along ground while player retreats.; 104.5s: Return controlled across into short setup space.; 105s: Opposite foot plays next inside-foot wall pass.",
      evidenceTimestamps: [100, 101.5, 102, 103, 104.5, 105],
      evidenceFile:
        "work/consistent-video-sources/firsttouch-mapping/frames/first-final/frame_001.jpg",
    },
  },
  {
    drillIds: ["receive-wall-turn-away"],
    sourceId: "LHBtCXuA4zI",
    startSeconds: 390,
    endSeconds: 400,
    action:
      "Back-foot wall reception begins 180-degree turn away from wall; next action passes toward opposite rebounder.",
    footAndDirection:
      "Turns shown in both directions between wall and opposing rebounder; inside-back-foot reception, no dominance inferred.",
    description:
      "Back-foot wall reception begins 180-degree turn away from wall; next action passes toward opposite rebounder.",
    limit:
      "Shows the receiving turn; your drill continues with a carry and stop instead of another pass.",
    es: {
      description:
        "Muestra el giro al recibir; tu ejercicio sigue con conducci\u00f3n y parada en vez de otro pase.",
      limit:
        "Muestra el giro al recibir; tu ejercicio sigue con conducci\u00f3n y parada en vez de otro pase.",
    },
    setupDifferences: [
      "Source immediately passes to opposite rebounder; no carry into escape lane and stop.",
      "Repeated wall/rebounder exchange, not single wall-feed and reset.",
    ],
    review: {
      evidence:
        "390.5s: Feed reaches left wall and returns.; 391s: Ground return approaches side-on receiver.; 391.5s: Back-foot touch carries ball away from wall while body opens into turn.; 392.5s: Body now faces rebounder opposite wall; prepares pass away from wall.; 393s: Ball sent to opposite rebounder, establishing this is pass release, not carry-stop.",
      evidenceTimestamps: [390.5, 391, 391.5, 392.5, 393],
      evidenceFile:
        "work/consistent-video-sources/firsttouch-mapping/frames/fourth-final/frame_002.jpg",
    },
  },
];

export const professionalDrillReferences: Readonly<
  Record<string, ProfessionalDrillReference>
> = Object.fromEntries(
  matches.flatMap((match) => {
    const source = professionalReferenceSources[match.sourceId];
    const demo: ProfessionalDrillReference = {
      kind: "youtube",
      videoId: source.videoId,
      startSeconds: match.startSeconds,
      endSeconds: match.endSeconds,
      title: source.title,
      credit:
        source.creator === "7mlc" ? "7MLC · Michael Lewis Cunningham" : source.creator,
      page: source.page,
      cue: match.description,
      description: match.description,
      limit: match.limit,
      viewerCopy: { es: { cue: match.es.description, ...match.es } },
      madeForKids: source.madeForKids,
      providerReview: source.providerReview,
      review: {
        status: "core",
        embeddable: source.embeddable,
        verifiedOn: "2026-12-02",
        evidence: match.review.evidence,
      },
      scope: "core-action",
      source,
      match: {
        sourceAction: match.action,
        footAndDirection: match.footAndDirection,
        setupDifferences: match.setupDifferences,
        evidenceTimestamps: match.review.evidenceTimestamps,
        evidenceFile: match.review.evidenceFile,
        fullRoutineVerified: false,
        allStagesVerified: false,
      },
    };
    return match.drillIds.map((id) => [id, demo]);
  }),
);

export function getProfessionalDrillReference(
  id: string,
): ProfessionalDrillReference | undefined {
  if (!Object.hasOwn(professionalDrillReferences, id)) return undefined;
  const demo = professionalDrillReferences[id];
  return demo && validYoutubeDemo(demo) ? demo : undefined;
}
