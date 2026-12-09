import type { Copy, ExpansionDefinition } from "./types";

const c = (en: string, es: string): Copy => [en, es];
const defending = {
  publisher: "FIFA Training Centre",
  title: "Building the foundations of collective defending",
  url: "https://www.fifatrainingcentre.com/en/practice/talent-coach-programme/zonal-defending/zonal-defending-1.php",
};
const transition = {
  publisher: "FIFA Training Centre",
  title: "Regaining possession high up the pitch",
  url: "https://www.fifatrainingcentre.com/en/practice/elite-sessions/transition-to-defending/regaining-possession-high-up-the-pitch.php",
};
const movement = {
  publisher: "The Football Association",
  title: "How to support physical development",
  url: "https://www.thefa.com/bootroom/resources/coaching/how-to-support-physical-development",
};
const capacity = {
  publisher: "The Football Association",
  title: "Youth Development Phase and the physical corner",
  url: "https://www.thefa.com/bootroom/resources/coaching/youth-development-phase-and-the-physical-corner",
};
const handling = {
  publisher: "FIFA Training Centre",
  title: "Fundamentals I: Learning to catch",
  url: "https://www.fifatrainingcentre.com/en/environment/fifa-goalkeeper-training/goalkeeping-fundamentals/learning-to-catch.php",
};
const buildUp = {
  publisher: "FIFA Training Centre",
  title: "Goalkeeper's build-up: supporting, receiving and passing",
  url: "https://www.fifatrainingcentre.com/en/practice/elite-sessions/goalkeeper/goalkeepersbuildup.php",
};
const keeperTransition = {
  publisher: "FIFA Training Centre",
  title: "Managing defensive-offensive-defensive transitions",
  url: "https://www.fifatrainingcentre.com/en/environment/fifa-goalkeeper-training/sessions/managing-defensive-offensive-defensive-transitions.php",
};

// Original pair/solo adaptations; the linked coaching principles do not endorse these routines.
// Short work periods are optional ceilings, not youth fitness tests or a prescribed conditioning load.
export const supportDefinitions: ExpansionDefinition[] = [
  {
    id: "defend-screen-gate",
    name: c("Screen the central pass", "Cierra el pase central"),
    skill: "Defending",
    gear: ["markers", "partner"],
    space: "Open space",
    level: "New to training",
    recommendedPositions: ["Defender", "Midfielder"],
    cue: c(
      "Keep the ball and central gate in one line.",
      "Mantén el balón y la puerta central en una línea.",
    ),
    steps: [
      c(
        "Mark a 2 m gate behind you and a 6 m-wide line 4 m ahead. A partner starts with the ball on that line; leave clear space behind the gate.",
        "Marca una puerta de 2 m detrás de ti y una línea de 6 m de ancho a 4 m delante. Un compañero empieza con balón en esa línea; deja espacio libre detrás de la puerta.",
      ),
      c(
        "Your partner carries sideways along their line. Move laterally between the ball and gate, keeping a few steps away from the ball.",
        "Tu compañero conduce de lado por su línea. Muévete lateralmente entre el balón y la puerta, dejando unos pasos hasta el balón.",
      ),
      c(
        "They may send a gentle ground pass at the gate. Block its route with your feet, then stop the ball; do not tackle the carrier.",
        "Puede pasar suave y raso hacia la puerta. Cierra la trayectoria con los pies y detén el balón; no entres al conductor.",
      ),
      c(
        "Return the ball and reset on the central line. Swap roles after the work period; stop play if either player leaves the clear area.",
        "Devuelve el balón y vuelve a la línea central. Cambiad de rol al acabar el trabajo; parad si alguien sale de la zona despejada.",
      ),
    ],
    tip: c(
      "Watch the carrier's touch while checking where the gate is; do not chase their feet.",
      "Observa el toque del conductor y comprueba dónde está la puerta; no persigas sus pies.",
    ),
    tasks: [
      c(
        "The partner stops the ball before each pass. Find the screening line at a walk with a wide gate.",
        "El compañero para el balón antes de pasar. Busca la línea de cierre caminando, con una puerta ancha.",
      ),
      c(
        "The partner may pass during a slow dribble. Adjust with short side steps and block only the ground pass.",
        "El compañero puede pasar mientras conduce despacio. Ajusta con pasos laterales cortos y bloquea solo el pase raso.",
      ),
      c(
        "Allow a dribble feint before the pass. Hold the central route until the real ball movement tells you to shift.",
        "Permite un amago de conducción antes del pase. Mantén cerrada la ruta central hasta que el movimiento real del balón indique que debes desplazarte.",
      ),
    ],
    work: 25,
    rest: 25,
    counts: [2, 3, 4],
    unit: c("screen-and-reset sequences", "secuencias de cierre y reinicio"),
    watch: c(
      "At the moment of the pass, your body is between the ball and gate.",
      "En el momento del pase, tu cuerpo queda entre el balón y la puerta.",
    ),
    mistake: c(
      "Following the partner too far sideways and exposing the middle. Re-find the ball-to-gate line.",
      "Seguir demasiado al compañero hacia un lado y abrir el centro. Recupera la línea entre balón y puerta.",
    ),
    source: {
      ...defending,
      principle:
        "Protect useful space and restrict the ball carrier's options before trying to win possession.",
    },
    distinction:
      "A live carrier changes the passing angle; success is central lane denial, not rehearsed jockeying or a tackle.",
    development:
      "Beginner uses a stationary pass and walking; later stages add a slow live release without contact.",
  },
  {
    id: "defend-read-intercept",
    name: c("Read the pass, step across", "Lee el pase y cruza la línea"),
    skill: "Defending",
    gear: ["markers", "partner"],
    space: "Open space",
    level: "Some experience",
    recommendedPositions: ["Defender", "Midfielder"],
    cue: c(
      "Read the passing foot, then meet the ball.",
      "Lee el pie de pase y después ve al balón.",
    ),
    steps: [
      c(
        "Make two 2 m gates, 3 m apart, with clear runout behind. The passer stands 5 m in front; you start halfway between the gates, one step in front of them.",
        "Haz dos puertas de 2 m, separadas 3 m, con espacio libre detrás. El pasador se coloca 5 m delante; tú empiezas entre las puertas, un paso por delante de ellas.",
      ),
      c(
        "Face the passer with soft knees. Watch their approach and passing foot without choosing a gate early.",
        "Mira al pasador con las rodillas flexibles. Observa su aproximación y pie de pase sin elegir puerta antes de tiempo.",
      ),
      c(
        "They pass gently toward either gate. Step diagonally across the ball's path and cushion it with your foot before it reaches the gate.",
        "Pasa suavemente hacia cualquiera de las puertas. Da pasos diagonales para cruzar la trayectoria y amortigua con el pie antes de que el balón llegue a la puerta.",
      ),
      c(
        "Pass back from balance and return to the middle. If the pass is beyond reach, let it go and collect after it stops.",
        "Devuelve el pase en equilibrio y vuelve al centro. Si el balón queda fuera de tu alcance, déjalo pasar y recógelo cuando se pare.",
      ),
    ],
    tip: c(
      "This is interception practice, so the passer stays away from the receiving area.",
      "Es una práctica de interceptación; el pasador permanece fuera de la zona de recepción.",
    ),
    tasks: [
      c(
        "The passer names the gate before a slow pass. Walk across the route and stop the ball fully.",
        "El pasador nombra la puerta antes de pasar despacio. Cruza la ruta caminando y detén el balón por completo.",
      ),
      c(
        "Remove the spoken cue. Read the approach and use a controlled jog for the first two steps if needed.",
        "Quita el aviso verbal. Lee la aproximación y usa un trote controlado en los dos primeros pasos si hace falta.",
      ),
      c(
        "The passer can look at one gate and pass to the other. React to contact with the ball and take your interception into open space.",
        "El pasador puede mirar a una puerta y pasar a la otra. Reacciona al contacto con el balón y orienta la interceptación hacia espacio libre.",
      ),
    ],
    work: 25,
    rest: 25,
    counts: [2, 3, 4],
    unit: c("interceptions", "interceptaciones"),
    watch: c(
      "Your first movement follows the ball's actual route and your touch keeps it within a step.",
      "Tu primer movimiento sigue la ruta real del balón y el toque lo deja a un paso.",
    ),
    mistake: c(
      "Guessing from the passer's eyes alone. Wait for the passing action and shorten the starting gap if needed.",
      "Adivinar solo por la mirada del pasador. Espera al golpeo y acorta la separación inicial si hace falta.",
    ),
    source: {
      ...defending,
      principle:
        "Anticipate the pass and recognise an interception opportunity while protecting the central route.",
    },
    distinction:
      "Interception timing from a changing ground-pass trajectory rather than blocking a carrier or a fixed footwork pattern.",
    development:
      "Announced slow passes provide the under-13 entry point; deceptive gaze increases information demand rather than speed.",
  },
  {
    id: "defend-recover-inside",
    name: c("Recover to the inside line", "Recupera la línea interior"),
    skill: "Defending",
    gear: ["markers", "partner"],
    space: "Open space",
    level: "Some experience",
    recommendedPositions: ["Defender", "Midfielder", "Forward"],
    cue: c(
      "Recover toward the danger, then face the ball.",
      "Recupera hacia el peligro y después mira al balón.",
    ),
    steps: [
      c(
        "Mark a 10 x 6 m lane and a 2 m central gate at its far end. A partner starts with the ball near one side; start 2 m behind and 2 m inside them.",
        "Marca un carril de 10 x 6 m y una puerta central de 2 m al fondo. Un compañero empieza con balón cerca de un lateral; tú, 2 m detrás y 2 m hacia el centro.",
      ),
      c(
        "The partner carries slowly toward the end. Move diagonally toward the line between the ball and central gate, rather than chasing directly behind.",
        "El compañero conduce despacio hacia el fondo. Muévete en diagonal hacia la línea entre balón y puerta central, en vez de perseguirlo por detrás.",
      ),
      c(
        "Once goal-side, turn to face them and track their next touch. Keep at least an arm's length apart; neither player tackles or shoots.",
        "Cuando quedes entre atacante y puerta, gira para mirarlo y sigue su siguiente toque. Dejad al menos un brazo de distancia; no hay entradas ni tiros.",
      ),
      c(
        "End the repetition at the gate or when you have held the inside line for two touches. Walk back together and swap starting sides.",
        "Termina al llegar a la puerta o tras mantener la línea interior durante dos toques. Volved caminando juntos y cambiad el lado de salida.",
      ),
    ],
    tip: c(
      "The carrier must slow down if the defender cannot regain position comfortably.",
      "El conductor debe bajar el ritmo si el defensor no puede recuperar la posición con comodidad.",
    ),
    tasks: [
      c(
        "Start level with the partner and walk. Find the inside line before they reach halfway.",
        "Empieza a la altura del compañero y caminad. Busca la línea interior antes de que llegue a la mitad.",
      ),
      c(
        "Use the 2 m head start and a controlled jog to recover, then shorten your steps as you turn to face the ball.",
        "Da los 2 m de ventaja y recupera a trote controlado; acorta los pasos al girarte hacia el balón.",
      ),
      c(
        "The carrier chooses a shallow inside or outside route. Readjust your recovery angle while keeping the central gate protected.",
        "El conductor elige una ruta ligeramente interior o exterior. Ajusta el ángulo de recuperación manteniendo protegida la puerta central.",
      ),
    ],
    work: 25,
    rest: 30,
    counts: [1, 2, 3],
    unit: c("recovery runs", "recuperaciones de posición"),
    watch: c(
      "You regain a position between ball and gate without crossing the carrier's feet.",
      "Recuperas una posición entre balón y puerta sin cruzarte con los pies del conductor.",
    ),
    mistake: c(
      "Running straight at the ball from behind. Aim diagonally toward the inside space first.",
      "Correr directamente hacia el balón desde atrás. Dirígete primero en diagonal al espacio interior.",
    ),
    source: {
      ...defending,
      principle:
        "Recovery positioning should restrict the inside route before a defender commits to the ball.",
    },
    distinction:
      "A recovery from an initial positional disadvantage, with an angle choice and a transition into a facing stance.",
    development:
      "Level walking start removes the chase for beginners; no maximal sprint or physical interception is required.",
  },
  {
    id: "defend-curve-screen",
    name: c("Curve the press, hide the pass", "Presiona en curva y tapa el pase"),
    skill: "Defending",
    gear: ["markers", "partner"],
    space: "Open space",
    level: "Some experience",
    recommendedPositions: ["Forward", "Midfielder"],
    cue: c(
      "Approach so your body closes the inside pass.",
      "Acércate de modo que tu cuerpo cierre el pase interior.",
    ),
    steps: [
      c(
        "Mark a 2 m inside passing gate 4 m behind a partner with the ball, and an outside escape gate 3 m to their side. Start 5 m diagonally in front of them.",
        "Marca una puerta interior de pase de 2 m a 4 m detrás de un compañero con balón, y otra de salida exterior a 3 m de su lado. Empieza 5 m en diagonal delante de él.",
      ),
      c(
        "Approach on a gentle curve, putting your body across the route to the inside gate. Slow down before you are two steps from the ball.",
        "Acércate por una curva suave, colocando tu cuerpo en la ruta a la puerta interior. Frena antes de quedar a dos pasos del balón.",
      ),
      c(
        "The partner chooses a gentle inside pass or a slow carry toward the outside gate. Screen the pass and follow the carry without tackling.",
        "El compañero elige un pase interior suave o conducir despacio hacia la puerta exterior. Tapa el pase y acompaña la conducción sin entrar.",
      ),
      c(
        "Stop after their choice, discuss which route stayed open and reset. Swap sides so the curve changes direction.",
        "Parad tras su elección, comentad qué ruta quedó abierta y reiniciad. Cambiad de lado para invertir la curva.",
      ),
    ],
    tip: c(
      "Leave space between bodies. The aim is to influence the available pass, not to arrive as fast as possible.",
      "Deja espacio entre los cuerpos. El objetivo es influir en el pase disponible, sin llegar a máxima velocidad.",
    ),
    tasks: [
      c(
        "The partner holds the ball still. Walk the curve and pause to check that your body hides the inside gate.",
        "El compañero mantiene el balón parado. Camina la curva y pausa para comprobar que tu cuerpo tapa la puerta interior.",
      ),
      c(
        "The partner chooses pass or carry after your approach. Start at a controlled jog, then brake into short steps.",
        "El compañero elige pase o conducción tras tu aproximación. Empieza a trote controlado y frena con pasos cortos.",
      ),
      c(
        "Allow the partner one sideways setup touch before choosing. Adjust the curve to the new ball position without opening the inside route.",
        "Permite al compañero un toque lateral de preparación antes de elegir. Ajusta la curva a la nueva posición sin abrir la ruta interior.",
      ),
    ],
    work: 25,
    rest: 25,
    counts: [2, 3, 4],
    unit: c("curved presses", "presiones en curva"),
    watch: c(
      "The passer sees your body between the ball and inside gate when you finish the approach.",
      "Al terminar la aproximación, el pasador ve tu cuerpo entre balón y puerta interior.",
    ),
    mistake: c(
      "Approaching in a straight line and leaving the pass behind you. Begin wider and curve across its route.",
      "Acercarte en línea recta y dejar el pase a tu espalda. Empieza más abierto y curva sobre su trayectoria.",
    ),
    source: {
      ...transition,
      principle:
        "A pressing player can use their cover shadow to reduce the opponent's passing options.",
    },
    distinction:
      "First-line pressing geometry and cover shadow with a real pass/carry choice; not a generic close-down-and-stop.",
    development:
      "Walking stationary-ball rehearsal precedes a limited two-choice partner problem at controlled pace.",
  },
  {
    id: "defend-deny-turn",
    name: c("Deny the receiver's turn", "Impide el giro del receptor"),
    skill: "Defending",
    gear: ["markers", "partner"],
    space: "Open space",
    level: "Some experience",
    recommendedPositions: ["Defender", "Midfielder"],
    cue: c(
      "See ball and hips; leave a safe gap.",
      "Mira balón y cadera; deja una distancia segura.",
    ),
    steps: [
      c(
        "Mark two 2 m turning gates 4 m apart. A partner with the ball faces away from the gates, 3 m in front of them. Stand between the partner and gates, at least 1 m behind them.",
        "Marca dos puertas de giro de 2 m separadas 4 m. Un compañero con balón mira en dirección opuesta a las puertas, a 3 m de ellas. Colócate entre él y las puertas, al menos 1 m detrás.",
      ),
      c(
        "The partner takes a small sideways touch while keeping their back toward you. Move to see the ball over one side without touching or holding them.",
        "El compañero da un toque lateral pequeño manteniéndote la espalda. Muévete para ver el balón por un lado sin tocarlo ni sujetarlo.",
      ),
      c(
        "They try a slow turn toward either gate. Adjust your feet to stay between the turning ball and that gate; end before bodies meet.",
        "Intenta girar despacio hacia cualquiera de las puertas. Ajusta los pies para seguir entre el balón que gira y esa puerta; terminad antes de que los cuerpos se junten.",
      ),
      c(
        "Reset after the turn attempt and change roles after the work period. There are no tackles from behind or shoulder challenges.",
        "Reinicia tras el intento de giro y cambiad de rol después del trabajo. No hay entradas por detrás ni cargas de hombro.",
      ),
    ],
    tip: c(
      "Call 'stop' as soon as the gap closes. This rehearses denying space, not body contact.",
      "Di «alto» en cuanto se cierre la distancia. Practica negar espacio sin contacto corporal.",
    ),
    tasks: [
      c(
        "The partner announces the turning side. Walk with them and stop well before either gate.",
        "El compañero anuncia el lado del giro. Acompáñalo caminando y para bastante antes de cualquier puerta.",
      ),
      c(
        "The partner chooses the side silently after one sideways touch. Read the ball and hips together.",
        "El compañero elige lado sin avisar después de un toque lateral. Lee a la vez balón y cadera.",
      ),
      c(
        "Allow a false shoulder turn before the real touch. Hold your gap and respond to where the ball travels.",
        "Permite un amago de hombro antes del toque real. Conserva la distancia y responde a la trayectoria del balón.",
      ),
    ],
    work: 20,
    rest: 25,
    counts: [2, 3, 4],
    unit: c("turn-denial sequences", "secuencias para impedir el giro"),
    watch: c(
      "You can see the ball and remain between it and the chosen gate throughout the turn.",
      "Ves el balón y permaneces entre él y la puerta elegida durante todo el giro.",
    ),
    mistake: c(
      "Standing so close you cannot adjust safely. Open the gap before the next attempt.",
      "Colocarte tan cerca que no puedes ajustar con seguridad. Amplía la distancia antes del siguiente intento.",
    ),
    source: {
      ...defending,
      principle:
        "Defending a back-to-goal receiver requires preventing a turn and recognising the movement of the ball.",
    },
    distinction:
      "Defender starts behind a back-to-goal receiver; reads turn direction rather than facing an approaching dribbler.",
    development:
      "Announced walking turns and a noncontact gap are the entry stage; shoulder disguise changes the reading problem only.",
  },
  {
    id: "defend-intercept-release",
    name: c("Win it and find the outlet", "Recupera y encuentra la salida"),
    skill: "Defending",
    gear: ["markers", "partner"],
    space: "Open space",
    level: "Some experience",
    recommendedPositions: ["Defender", "Midfielder"],
    cue: c(
      "Secure the regain; send the next ball away from danger.",
      "Asegura la recuperación y aleja el siguiente pase del peligro.",
    ),
    steps: [
      c(
        "Mark a 2 m danger gate 3 m behind you and two 2 m outlet gates 4 m diagonally ahead. A partner stands 5 m diagonally ahead to one side with the ball; leave all lanes clear.",
        "Marca una puerta de peligro de 2 m a 3 m detrás y dos salidas de 2 m a 4 m en diagonal delante. Un compañero con balón se coloca 5 m en diagonal delante, a un lado; deja todos los carriles libres.",
      ),
      c(
        "The partner rolls a gentle ground pass across your front toward the danger gate. Step across to intercept with your foot.",
        "El compañero pasa suave y raso cruzando por delante de ti hacia la puerta de peligro. Cruza para interceptar con el pie.",
      ),
      c(
        "Control away from the danger gate, look up and pass through an outlet gate. Your partner stays clear until your pass has stopped.",
        "Controla alejándote de la puerta de peligro, levanta la vista y pasa por una salida. Tu compañero espera fuera hasta que el pase se pare.",
      ),
      c(
        "Collect together, reset the feed and change the feeding side after each attempt. Keep the outlet pass placed and low.",
        "Recoged juntos, preparad el siguiente pase y cambiad el lado del envío tras cada intento. Mantén la salida colocada y rasa.",
      ),
    ],
    tip: c(
      "Use enough touches to gain control; an interception is only useful if the next action keeps possession.",
      "Usa los toques necesarios para controlar; interceptar es útil si la siguiente acción conserva la posesión.",
    ),
    tasks: [
      c(
        "Choose the outlet in advance. Stop the interception fully, look and make the pass.",
        "Elige la salida de antemano. Detén por completo la interceptación, mira y pasa.",
      ),
      c(
        "Take the first touch toward either outlet and pass without stopping the ball dead.",
        "Orienta el primer toque hacia una salida y pasa sin dejar el balón totalmente parado.",
      ),
      c(
        "After feeding, the partner points to one blocked outlet. Scan after the interception and release through the other gate.",
        "Tras pasar, el compañero señala una salida bloqueada. Mira después de interceptar y juega por la otra puerta.",
      ),
    ],
    work: 30,
    rest: 25,
    counts: [2, 3, 4],
    unit: c("regain-and-release sequences", "secuencias de recuperación y salida"),
    watch: c(
      "The interception stays in front of you and the next pass travels away from the danger gate.",
      "La interceptación queda delante y el siguiente pase se aleja de la puerta de peligro.",
    ),
    mistake: c(
      "Swinging the interception straight back toward danger. Cushion first, then choose the outlet.",
      "Golpear la interceptación de vuelta al peligro. Amortigua primero y después elige salida.",
    ),
    source: {
      ...transition,
      principle:
        "After a regain, secure possession and prepare the next attacking action.",
    },
    distinction:
      "Combines an interception with an outward first touch and a post-regain outlet choice, not just counting won passes.",
    development:
      "Preselected outlet and stopped ball make the starting version manageable; later cue arrives after the regain.",
  },
  {
    id: "defend-press-or-drop",
    name: c("Read the touch: press or drop", "Lee el toque: presiona o repliega"),
    skill: "Defending",
    gear: ["markers", "partner"],
    space: "Open space",
    level: "Some experience",
    recommendedPositions: ["Forward", "Midfielder", "Defender"],
    cue: c(
      "Loose touch: approach. Close control: protect the middle.",
      "Toque largo: acércate. Balón controlado: protege el centro.",
    ),
    steps: [
      c(
        "Mark a 2 m gate behind the defender in a clear 8 x 6 m box. A partner starts with the ball 4 m in front of you; agree a stop word and leave space around both players.",
        "Marca una puerta de 2 m detrás del defensor en una zona despejada de 8 x 6 m. Un compañero empieza con balón 4 m delante; acordad una palabra para parar y dejad espacio alrededor de ambos.",
      ),
      c(
        "The partner chooses a short touch held under control or a longer touch about 1.5 m forward. Watch the ball's separation from their feet.",
        "El compañero elige un toque corto con control o uno más largo, de unos 1,5 m hacia delante. Observa cuánto se separa el balón de sus pies.",
      ),
      c(
        "On a long touch, approach the free ball and stop beside it as the partner freezes. On a short touch, take two steps back toward the gate and hold your screen.",
        "Ante un toque largo, acércate al balón libre y para junto a él mientras el compañero se queda quieto. Ante uno corto, retrocede dos pasos hacia la puerta y mantén el cierre.",
      ),
      c(
        "Name your choice, reset and swap after the interval. This is a decision rehearsal: never race the partner into a tackle.",
        "Nombra tu elección, reinicia y cambiad tras el intervalo. Es un ensayo de decisiones: nunca compitas con el compañero en una entrada.",
      ),
    ],
    tip: c(
      "Only approach when the loose ball is comfortably reachable; otherwise keep protecting the gate.",
      "Acércate solo si puedes llegar cómodamente al balón libre; si no, sigue protegiendo la puerta.",
    ),
    tasks: [
      c(
        "The partner announces 'close' or 'loose' before the touch. Walk the correct response and explain why.",
        "El compañero anuncia «cerca» o «largo» antes del toque. Responde caminando y explica por qué.",
      ),
      c(
        "Remove the announcement. Read the actual touch and move at a controlled jog only toward a clearly free ball.",
        "Quita el aviso. Lee el toque real y trota con control solo hacia un balón claramente libre.",
      ),
      c(
        "Add an uncertain medium touch. Choose to screen whenever reaching it would require a race; the partner still freezes on your approach.",
        "Añade un toque intermedio dudoso. Elige cerrar si llegar exigiría una carrera; el compañero sigue parándose cuando te acercas.",
      ),
    ],
    work: 20,
    rest: 30,
    counts: [2, 3, 4],
    unit: c("press-or-drop decisions", "decisiones de presión o repliegue"),
    watch: c(
      "Your movement matches the actual touch and you finish without a contested ball.",
      "Tu movimiento corresponde al toque real y terminas sin disputar el balón.",
    ),
    mistake: c(
      "Pressing every touch automatically. Use the close-control touch as a clear cue to protect space.",
      "Presionar cada toque automáticamente. Usa el toque controlado como señal clara para proteger espacio.",
    ),
    source: {
      ...defending,
      principle:
        "Recognise when pressure can win the ball and when delaying better protects space.",
    },
    distinction:
      "Explicit conditional press-versus-retreat decision from touch quality, including a deliberately uncertain option.",
    development:
      "Verbal rehearsal and a freezing feeder remove the contested tackle; later difficulty comes from uncertainty, not contact.",
  },
  {
    id: "quick-mirror-line",
    name: c("Mirror the moving attacker", "Imita al atacante en movimiento"),
    skill: "Quickness",
    gear: ["markers", "partner"],
    space: "Open space",
    level: "New to training",
    recommendedPositions: ["Defender", "Midfielder", "Goalkeeper"],
    cue: c(
      "Watch the hips; push, step and rebalance.",
      "Mira la cadera; impulsa, da el paso y recupera el equilibrio.",
    ),
    steps: [
      c(
        "Mark two parallel 4 m lines, 2 m apart, on level ground. Face a partner on the opposite line; keep the ball outside this footwork area.",
        "Marca dos líneas paralelas de 4 m, separadas 2 m, en suelo llano. Mira a un compañero en la otra línea; deja el balón fuera de esta zona de pasos.",
      ),
      c(
        "Your partner leads with two or three side steps along their line. Mirror their direction on yours, keeping your chest facing them.",
        "Tu compañero guía con dos o tres pasos laterales por su línea. Imita su dirección en la tuya, manteniendo el pecho hacia él.",
      ),
      c(
        "When they stop or reverse, shorten your steps and change direction from balance. Stay inside your line's ends without crossing into their space.",
        "Cuando pare o invierta el sentido, acorta los pasos y cambia de dirección en equilibrio. No salgas de los extremos de tu línea ni invadas su espacio.",
      ),
      c(
        "Reset in the middle after a short exchange. Swap the leader during the rest; neither player needs to sprint.",
        "Vuelve al centro tras un intercambio corto. Cambiad de guía durante el descanso; no hace falta esprintar.",
      ),
    ],
    tip: c(
      "The leader should make movements the follower can read; reduce speed when balance goes.",
      "El guía debe hacer movimientos que el otro pueda leer; baja el ritmo si se pierde el equilibrio.",
    ),
    tasks: [
      c(
        "Lead at walking pace, pausing after each sideways movement so the follower can set both feet.",
        "Guía caminando y pausa después de cada desplazamiento lateral para que el otro apoye ambos pies.",
      ),
      c(
        "Use light, quick side steps and one unannounced reversal per exchange, staying in the same lane.",
        "Usa pasos laterales ligeros y rápidos con un cambio de sentido sin aviso por intercambio, dentro del mismo carril.",
      ),
      c(
        "The leader may pause as a feint before continuing or reversing. Follow the hips instead of reacting to every shoulder twitch.",
        "El guía puede pausar como amago antes de seguir o invertir el sentido. Sigue la cadera en lugar de reaccionar a cada movimiento de hombro.",
      ),
    ],
    work: 15,
    rest: 30,
    counts: [2, 3, 4],
    unit: c("mirror exchanges", "intercambios de imitación"),
    watch: c(
      "You finish each change balanced and facing the leader, with your feet underneath you.",
      "Terminas cada cambio en equilibrio, mirando al guía y con los pies bajo el cuerpo.",
    ),
    mistake: c(
      "Crossing the feet to catch up and losing balance. Use a shorter line and slower leader.",
      "Cruzar los pies para alcanzar al guía y perder el equilibrio. Acorta la línea y reduce el ritmo del guía.",
    ),
    source: {
      ...movement,
      principle:
        "Varied changes of direction and speed develop movement skills when adapted to the individual child.",
    },
    distinction:
      "Reactive lateral movement against a live leader, not pre-counted quick steps or a fixed stop signal.",
    development:
      "Walking with a set between movements supports beginners; later stages add one reversal and then a readable feint.",
  },
  {
    id: "quick-three-gate-react",
    name: c("See the gate, change the route", "Ve la puerta y cambia de ruta"),
    skill: "Quickness",
    gear: ["markers", "partner"],
    space: "Open space",
    level: "New to training",
    cue: c(
      "See first. Turn your whole body into the new route.",
      "Mira primero. Gira todo el cuerpo hacia la nueva ruta.",
    ),
    steps: [
      c(
        "Set a central start marker and three 1 m gates 3 m ahead in a fan, with 2 m between gates and clear runout. A partner stands beyond the gates facing you; put the ball aside.",
        "Coloca una marca central de salida y tres puertas de 1 m a 3 m delante en abanico, separadas 2 m y con espacio libre detrás. Un compañero se coloca más allá, mirándote; aparta el balón.",
      ),
      c(
        "Start balanced at the marker. Your partner points clearly to one gate; look at it before moving.",
        "Empieza en equilibrio en la marca. Tu compañero señala claramente una puerta; mírala antes de moverte.",
      ),
      c(
        "Turn your feet and hips toward the chosen gate, move through at a comfortable pace and slow down in the clear runout.",
        "Gira pies y cadera hacia la puerta elegida, crúzala a un ritmo cómodo y frena en el espacio libre detrás.",
      ),
      c(
        "Walk around the outside to reset so the next route stays clear. Take one cue at a time and swap roles after the work period.",
        "Vuelve caminando por fuera para dejar libre la siguiente ruta. Responde a una señal cada vez y cambiad de rol tras el trabajo.",
      ),
    ],
    tip: c(
      "Large, clear points keep this about seeing and moving; do not shout several conflicting commands.",
      "Señala con claridad para practicar mirar y moverse; no grites varias órdenes contradictorias.",
    ),
    tasks: [
      c(
        "The partner points before you set off. Walk through the gate and practise turning the hips toward it.",
        "El compañero señala antes de que salgas. Camina por la puerta y practica orientar la cadera hacia ella.",
      ),
      c(
        "The point arrives as you take one easy forward step. Turn into a controlled jog toward the selected gate.",
        "La señal llega al dar un paso suave hacia delante. Gira y trota con control hacia la puerta elegida.",
      ),
      c(
        "Begin toward the middle gate; before you are halfway, the partner can point to a side gate once. Brake, turn and take the revised route.",
        "Empieza hacia la puerta central; antes de la mitad, el compañero puede señalar una puerta lateral una vez. Frena, gira y toma la nueva ruta.",
      ),
    ],
    work: 15,
    rest: 30,
    counts: [1, 2, 3],
    unit: c("gate reactions", "reacciones a la puerta"),
    watch: c(
      "Your feet face the new route before you build pace, and you have space to slow down.",
      "Los pies apuntan a la nueva ruta antes de acelerar y tienes espacio para frenar.",
    ),
    mistake: c(
      "Twisting over a planted foot after a late cue. Give the cue earlier and use extra small turning steps.",
      "Torcer sobre un pie clavado tras una señal tardía. Da la señal antes y usa más pasos pequeños para girar.",
    ),
    source: {
      ...movement,
      principle:
        "Simple games can practise football changes of direction and speed with clear rules.",
    },
    distinction:
      "Visual route selection across a forward fan, progressing to a single mid-route revision rather than lateral mirroring.",
    development:
      "An early cue and walk are the entry stage; later route changes happen before halfway so braking remains manageable.",
  },
  {
    id: "quick-brake-return",
    name: c("Brake, turn and get moving", "Frena, gira y vuelve a moverte"),
    skill: "Quickness",
    gear: ["markers"],
    space: "Open space",
    level: "New to training",
    cue: c(
      "Short steps before the turn; leave with balance.",
      "Pasos cortos antes del giro; sal en equilibrio.",
    ),
    steps: [
      c(
        "Mark a 6 m approach lane with a 2 m braking zone at its far end and a separate return lane alongside it. Leave turning space beyond; keep the ball outside both lanes.",
        "Marca un carril de aproximación de 6 m con una zona de frenado de 2 m al fondo y un carril de vuelta separado al lado. Deja espacio para girar detrás; aparta el balón de ambos carriles.",
      ),
      c(
        "Move forward at an easy pace. On entering the braking zone, reduce your stride over several steps rather than stopping on one foot.",
        "Avanza a ritmo suave. Al entrar en la zona de frenado, acorta la zancada durante varios pasos en vez de parar sobre un solo pie.",
      ),
      c(
        "Turn in several small steps into the return lane, then take three smooth forward steps away. Keep the turn comfortable and upright.",
        "Gira con varios pasos pequeños hacia el carril de vuelta y después da tres pasos suaves hacia delante. Mantén un giro cómodo y el cuerpo erguido.",
      ),
      c(
        "Walk the remaining return lane and reset. Alternate the turning direction by swapping the approach and return lanes.",
        "Camina el resto del carril de vuelta y reinicia. Alterna el sentido del giro intercambiando carril de ida y de vuelta.",
      ),
    ],
    tip: c(
      "The braking zone is a place to slow down, not a finish line to beat.",
      "La zona de frenado sirve para reducir la velocidad, sin competir por llegar primero.",
    ),
    tasks: [
      c(
        "Walk the approach, pause after slowing and make a wide turn into the return lane.",
        "Camina la aproximación, pausa después de frenar y haz un giro amplio al carril de vuelta.",
      ),
      c(
        "Use a controlled jog into the braking zone, link the small-step turn and jog out for three steps.",
        "Llega a trote controlado a la zona de frenado, enlaza el giro con pasos pequeños y sal trotando tres pasos.",
      ),
      c(
        "Vary the approach between easy and slightly livelier jogging each repetition; keep the same long braking zone and smooth exit.",
        "Alterna entre trote suave y un poco más vivo en cada repetición; conserva la zona larga de frenado y una salida fluida.",
      ),
    ],
    work: 20,
    rest: 30,
    counts: [1, 2, 3],
    unit: c("brake-and-return sequences", "secuencias de frenado y vuelta"),
    watch: c(
      "Several shortening steps reduce your speed before you change direction.",
      "Varios pasos cada vez más cortos reducen la velocidad antes de cambiar de dirección.",
    ),
    mistake: c(
      "Trying to pivot at full approach speed. Begin slowing earlier and widen the turn.",
      "Intentar pivotar con toda la velocidad de llegada. Empieza a frenar antes y amplía el giro.",
    ),
    source: {
      ...capacity,
      principle:
        "Football movement includes shifting balance and multidirectional actions; load must fit each player's development.",
    },
    distinction:
      "Teaches planned deceleration into a turn and reacceleration, using separate approach and return lanes.",
    development:
      "No timed sprint or sharp planted pivot; progression changes approach rhythm within a fixed generous braking zone.",
  },
  {
    id: "quick-return-read",
    name: c("Pass, read and move to the return", "Pasa, lee y ve a la devolución"),
    skill: "Quickness",
    gear: ["markers", "partner"],
    space: "Open space",
    level: "Some experience",
    recommendedPositions: ["Midfielder", "Forward", "Defender"],
    cue: c(
      "Stay ready after passing; move when the return leaves.",
      "Sigue preparado tras pasar; muévete al salir la devolución.",
    ),
    steps: [
      c(
        "Face a partner 5 m away. Mark two 2 m receiving gates, one 2 m left and one 2 m right of your start. Leave space behind them for a soft return.",
        "Mira a un compañero a 5 m. Marca dos puertas de recepción de 2 m, una 2 m a la izquierda y otra 2 m a la derecha de tu salida. Deja espacio detrás para una devolución suave.",
      ),
      c(
        "Pass gently to the partner and recover a balanced ready stance instead of watching from a straight-legged position.",
        "Pasa suave al compañero y recupera una postura preparada y equilibrada, evitando quedarte mirando con las piernas rígidas.",
      ),
      c(
        "The partner returns toward either receiving gate. Read the release, move across behind its route and cushion the ball into your path.",
        "El compañero devuelve hacia cualquiera de las puertas. Lee la salida del pase, desplázate para quedar detrás de su trayectoria y amortigua el balón hacia tu recorrido.",
      ),
      c(
        "Carry back to the start and repeat only when the partner is ready. Let an overhit return go; collect it after it stops.",
        "Conduce de vuelta a la salida y repite solo cuando el compañero esté listo. Deja pasar una devolución demasiado fuerte y recógela al pararse.",
      ),
    ],
    tip: c(
      "The partner should make every return reachable with a few comfortable steps.",
      "El compañero debe enviar devoluciones alcanzables con unos pocos pasos cómodos.",
    ),
    tasks: [
      c(
        "The partner names the side before returning. Walk to meet the ball and stop before passing again.",
        "El compañero nombra el lado antes de devolver. Ve caminando al balón y para antes de pasar de nuevo.",
      ),
      c(
        "Keep the side unannounced. Take the first two steps promptly at a controlled jog and receive in balance.",
        "No anuncies el lado. Da pronto los dos primeros pasos a trote controlado y recibe en equilibrio.",
      ),
      c(
        "The partner may take a setup touch before returning to either gate. Keep adjusting your feet without committing to a side early.",
        "El compañero puede dar un toque de preparación antes de devolver a cualquier puerta. Sigue ajustando los pies sin elegir lado antes de tiempo.",
      ),
    ],
    work: 20,
    rest: 25,
    counts: [2, 3, 4],
    unit: c("reactive returns", "devoluciones con reacción"),
    watch: c(
      "You move after the actual return and reach it without stretching or stabbing at the ball.",
      "Te mueves tras la devolución real y llegas sin estirarte ni pinchar el balón.",
    ),
    mistake: c(
      "Drifting toward a gate before the pass is made. Reset centrally and soften the return.",
      "Desplazarte hacia una puerta antes del pase. Vuelve al centro y suaviza la devolución.",
    ),
    source: {
      ...movement,
      principle:
        "Combine ball contacts with changes of direction so movement remains connected to a football task.",
    },
    distinction:
      "A pass initiates a live two-lane return requiring an immediate movement response; not a fixed passing circuit.",
    development:
      "Announced reachable feeds precede silent choice and variable preparation time; no chasing overhit balls.",
  },
  {
    id: "quick-break-follow",
    name: c("Read the break, follow the route", "Lee la salida y sigue la ruta"),
    skill: "Quickness",
    gear: ["markers", "partner"],
    space: "Open space",
    level: "Some experience",
    recommendedPositions: ["Forward", "Defender", "Midfielder"],
    cue: c(
      "Wait for the hips to leave, then move.",
      "Espera a que salga la cadera y después muévete.",
    ),
    steps: [
      c(
        "Mark two parallel 6 m lanes, 2 m apart, each with an end gate. Start beside a partner at the near ends, facing forward; put the ball outside the lanes.",
        "Marca dos carriles paralelos de 6 m, separados 2 m y con una puerta al fondo de cada uno. Empieza junto a un compañero en los extremos cercanos, mirando al frente; aparta el balón.",
      ),
      c(
        "The leader takes small steps on the spot, then chooses when to move forward in their own lane. Watch their hips in your side vision.",
        "El guía da pasos pequeños en el sitio y elige cuándo avanzar por su propio carril. Observa su cadera con la visión lateral.",
      ),
      c(
        "When their body moves forward, follow in your lane at a controlled jog. Leave a little delay; do not race, tag or cross between lanes.",
        "Cuando su cuerpo avance, síguelo por tu carril a trote controlado. Deja un pequeño retraso; no compitáis, toquéis ni crucéis entre carriles.",
      ),
      c(
        "Both slow before the far gates, walk back outside and swap the leader. One short break is one repetition.",
        "Ambos frenáis antes de las puertas del fondo, volvéis caminando por fuera y cambiáis de guía. Una salida corta cuenta como una repetición.",
      ),
    ],
    tip: c(
      "Make the break smooth enough that the follower can respond without a hard sprint.",
      "Haz una salida lo bastante suave para que el otro responda sin un esprint fuerte.",
    ),
    tasks: [
      c(
        "The leader says 'go' and walks forward. Follow while staying in your own lane.",
        "El guía dice «ya» y avanza caminando. Síguelo sin salir de tu carril.",
      ),
      c(
        "Remove the word. The leader begins an easy jog whenever ready; respond to the forward movement.",
        "Quita la palabra. El guía empieza a trotar suavemente cuando quiera; responde al movimiento hacia delante.",
      ),
      c(
        "The leader can lean forward and settle once before really leaving. Wait for the hips to travel, then follow at the same easy pace.",
        "El guía puede inclinarse hacia delante y volver a asentarse una vez antes de salir de verdad. Espera a que la cadera se desplace y sigue al mismo ritmo suave.",
      ),
    ],
    work: 15,
    rest: 30,
    counts: [1, 2, 3],
    unit: c("movement reads", "lecturas de salida"),
    watch: c(
      "You react to real forward travel while keeping your lane and slowing space.",
      "Reaccionas al avance real manteniendo tu carril y espacio de frenado.",
    ),
    mistake: c(
      "Jumping forward on every lean. Keep small ready steps and wait for the body to travel.",
      "Salir de golpe ante cada inclinación. Mantén pasos cortos de preparación y espera al desplazamiento del cuerpo.",
    ),
    source: {
      ...movement,
      principle:
        "Simple follow-and-chase games can explore changes of speed and direction at a suitable challenge level.",
    },
    distinction:
      "Perceiving an opponent's genuine forward break versus a false start, using separated lanes rather than lateral mirroring.",
    development:
      "Spoken walking cue becomes a smooth unannounced jog and one optional feint; no contact chase or sprint contest.",
  },
  {
    id: "stamina-wall-triangle",
    name: c("Keep the passing triangle moving", "Mantén en marcha el triángulo de pases"),
    skill: "Stamina",
    gear: ["markers", "wall"],
    space: "Open space",
    level: "New to training",
    recommendedPositions: ["Midfielder", "Defender", "Goalkeeper"],
    cue: c(
      "Pass softly, move steadily, keep the next angle open.",
      "Pasa suave, muévete con constancia y abre el siguiente ángulo.",
    ),
    steps: [
      c(
        "Use a permitted sturdy wall with a clear rebound area. Mark two spots 3 m from the wall and 2 m apart, plus a rear reset spot 2 m behind them, making a triangle.",
        "Usa una pared resistente y permitida con zona de rebote despejada. Marca dos puntos a 3 m de la pared y separados 2 m, más otro de reinicio 2 m detrás, formando un triángulo.",
      ),
      c(
        "From a front spot, pass gently to the wall so the return arrives toward the other front spot. Move there and cushion the return.",
        "Desde un punto delantero, pasa suave a la pared para que el rebote llegue hacia el otro punto delantero. Desplázate allí y amortigua la devolución.",
      ),
      c(
        "Carry around the rear reset spot to the first front spot, then repeat. Keep a steady easy rhythm with room for each touch.",
        "Conduce rodeando el punto trasero de reinicio hasta el primer punto delantero y repite. Mantén un ritmo suave y constante con espacio para cada toque.",
      ),
      c(
        "Continue only for the work period, then stop the ball and walk during rest. Reverse the triangle direction in the next period.",
        "Continúa solo durante el tiempo de trabajo; después para el balón y camina al descansar. Invierte el sentido del triángulo en el siguiente período.",
      ),
    ],
    tip: c(
      "You should be able to speak a full sentence. Slow the route if the pass becomes rushed.",
      "Debes poder decir una frase completa. Baja el ritmo del recorrido si empiezas a precipitar el pase.",
    ),
    tasks: [
      c(
        "Walk between spots and stop the rebound before carrying around the rear marker.",
        "Camina entre los puntos y detén el rebote antes de conducir alrededor de la marca trasera.",
      ),
      c(
        "Use a light jog between receiving spots, then carry around the rear marker without a dead stop.",
        "Trota suavemente entre los puntos de recepción y después conduce alrededor de la marca trasera sin parar por completo.",
      ),
      c(
        "Vary which front spot starts each sequence while keeping the same easy breathing and full walking rest.",
        "Varía el punto delantero de salida de cada secuencia manteniendo respiración cómoda y todo el descanso caminando.",
      ),
    ],
    work: 35,
    rest: 30,
    counts: [2, 3, 4],
    unit: c("passing triangle circuits", "circuitos de triángulo de pases"),
    watch: c(
      "Your passing weight stays gentle near the end of the interval and you can still speak comfortably.",
      "El pase sigue siendo suave al final del intervalo y aún puedes hablar con comodidad.",
    ),
    mistake: c(
      "Chasing a hard rebound to keep the circuit going. Stop, soften the pass and restart the route.",
      "Perseguir un rebote fuerte para seguir el circuito. Para, suaviza el pase y reinicia el recorrido.",
    ),
    source: {
      ...capacity,
      principle:
        "Combine football movement and technical actions while accounting for different physical development and total activity.",
    },
    distinction:
      "A sustained pass-receive-carry triangle links repeated changes of support angle with an easy continuous rhythm.",
    development:
      "Walking technical circuit for beginners; jogging is optional and work time never needs to be extended to progress.",
  },
  {
    id: "stamina-figure-eight",
    name: c("Flow around the figure eight", "Fluye por el ocho"),
    skill: "Stamina",
    gear: ["markers"],
    space: "Open space",
    level: "New to training",
    cue: c(
      "Round turns and a rhythm you can sustain.",
      "Curvas amplias y un ritmo que puedas mantener.",
    ),
    steps: [
      c(
        "Set two markers 5 m apart with at least 2 m of clear turning space around each. Begin at the midpoint with the ball on level ground.",
        "Coloca dos marcas separadas 5 m con al menos 2 m libres para girar alrededor de cada una. Empieza en el punto medio con balón sobre suelo llano.",
      ),
      c(
        "Carry around the first marker in a broad curve, cross the midpoint and curve around the second the opposite way to form a figure eight.",
        "Conduce rodeando la primera marca con una curva amplia, cruza el centro y rodea la segunda en sentido contrario para formar un ocho.",
      ),
      c(
        "Continue with small touches through the middle and a little more space between touches on the open curves. Keep your head lifting to check the route.",
        "Continúa con toques cortos por el centro y algo más de espacio entre toques en las curvas abiertas. Levanta la cabeza para comprobar el recorrido.",
      ),
      c(
        "At the work signal, stop under control and walk without the ball during rest. Resume from the midpoint in the other starting direction.",
        "Al terminar el trabajo, para con control y camina sin balón al descansar. Reinicia desde el centro empezando en el otro sentido.",
      ),
    ],
    tip: c(
      "Keep conversation possible throughout. Wider curves are better than forcing tight tired turns.",
      "Mantén un ritmo que permita conversar. Es mejor ampliar las curvas que forzar giros cerrados con cansancio.",
    ),
    tasks: [
      c(
        "Walk the whole eight with a pause at the midpoint if needed; keep the curves wide.",
        "Camina todo el ocho con pausa en el centro si hace falta; mantén las curvas amplias.",
      ),
      c(
        "Use an easy continuous jog on the outer curves and slow through the crossover, without adding work time.",
        "Trota suave y de forma continua en las curvas exteriores y baja el ritmo en el cruce, sin añadir tiempo de trabajo.",
      ),
      c(
        "Make one outer loop at a slightly livelier pace, then one at an easy pace. Preserve control and the full rest interval.",
        "Haz una curva exterior a ritmo algo más vivo y otra a ritmo suave. Conserva el control y todo el intervalo de descanso.",
      ),
    ],
    work: 35,
    rest: 30,
    counts: [1, 2, 3],
    unit: c("complete figure eights", "ochos completos"),
    watch: c(
      "Both turning directions remain smooth and the ball stays within a comfortable next step.",
      "Los giros en ambos sentidos siguen siendo fluidos y el balón queda al alcance del siguiente paso cómodo.",
    ),
    mistake: c(
      "Cutting tightly around the markers as you tire. Open the turns and return to a walk.",
      "Cerrar demasiado los giros al cansarte. Amplía las curvas y vuelve a caminar.",
    ),
    source: {
      ...capacity,
      principle:
        "Football fitness involves turning and shifting balance, with activity adapted to each player's current capacity.",
    },
    distinction:
      "Continuous alternating broad turns and changing touch spacing, unlike a straight carry-and-return interval.",
    development:
      "Short optional walking bouts suit initial coordination; later stages vary rhythm within the same modest time ceiling.",
  },
  {
    id: "stamina-support-arc",
    name: c("Keep offering the next pass", "Sigue ofreciendo el siguiente pase"),
    skill: "Stamina",
    gear: ["markers", "partner"],
    space: "Open space",
    level: "Some experience",
    recommendedPositions: ["Midfielder", "Forward", "Defender"],
    cue: c(
      "Pass back, move to a fresh angle and show again.",
      "Devuelve, cambia de ángulo y vuelve a ofrecerte.",
    ),
    steps: [
      c(
        "A partner stands at a central marker. Set three receiving markers on a shallow arc 4 m in front of them, each about 3 m apart, with clear passing lanes.",
        "Un compañero se coloca en una marca central. Pon tres marcas de recepción en un arco poco profundo a 4 m delante, separadas unos 3 m y con carriles de pase libres.",
      ),
      c(
        "Show at one arc marker, receive a gentle pass and return it to the partner. Check that they control the return before you move.",
        "Ofrécete en una marca del arco, recibe un pase suave y devuélvelo al compañero. Comprueba que controla la devolución antes de moverte.",
      ),
      c(
        "Move along the arc to a different marker, turn to face the partner and show again. Keep circulating between markers at an easy rhythm.",
        "Muévete por el arco hasta otra marca, gira para mirar al compañero y vuelve a ofrecerte. Sigue circulando entre marcas a ritmo suave.",
      ),
      c(
        "Stop at the work signal and walk during rest, then swap roles. The feeder waits for a clear receiving stance before each pass.",
        "Para al terminar el trabajo y camina durante el descanso; después cambiad de rol. El pasador espera una postura clara de recepción antes de cada envío.",
      ),
    ],
    tip: c(
      "The movement creates a new passing angle; it should not become a race to collect difficult passes.",
      "El movimiento crea un ángulo nuevo de pase; evita convertirlo en una carrera por alcanzar pases difíciles.",
    ),
    tasks: [
      c(
        "Walk between neighbouring markers and take two touches for each return, pausing to face the partner.",
        "Camina entre marcas vecinas y usa dos toques para devolver, con pausa para mirar al compañero.",
      ),
      c(
        "Jog easily to the next marker after every return and receive without a long pause, keeping your breathing comfortable.",
        "Trota suave hasta la siguiente marca tras devolver y recibe sin una pausa larga, manteniendo respiración cómoda.",
      ),
      c(
        "Choose a different free marker each time, sometimes crossing the middle to the far one. Keep accurate two-touch returns and the same work duration.",
        "Elige una marca libre distinta cada vez, cruzando a veces por el centro hasta la lejana. Mantén devoluciones precisas a dos toques y el mismo tiempo de trabajo.",
      ),
    ],
    work: 35,
    rest: 30,
    counts: [2, 3, 4],
    unit: c("support-and-return sequences", "secuencias de apoyo y devolución"),
    watch: c(
      "You keep showing at a new angle and the last return is as controlled as the first.",
      "Sigues ofreciéndote en un ángulo nuevo y la última devolución tiene tanto control como la primera.",
    ),
    mistake: c(
      "Leaving before your partner controls the return. Wait for control, then move into the next supporting position.",
      "Salir antes de que el compañero controle la devolución. Espera al control y después cambia al siguiente apoyo.",
    ),
    source: {
      ...capacity,
      principle:
        "Physical development should stay connected to the varied movements and decisions that occur in football.",
    },
    distinction:
      "Sustained off-ball support movement around one feeder; the recurring task is re-offering after release, not solo ball carrying.",
    development:
      "Neighbouring walking supports and two touches precede optional easy jogging and varied marker choice; rest remains intact.",
  },
  {
    id: "stamina-movement-loop",
    name: c("Move through the four corners", "Muévete por las cuatro esquinas"),
    skill: "Stamina",
    gear: ["markers"],
    space: "Open space",
    level: "New to training",
    cue: c(
      "Keep a comfortable rhythm through different movements.",
      "Mantén un ritmo cómodo en movimientos distintos.",
    ),
    steps: [
      c(
        "Mark a 6 x 4 m rectangle on clear, level ground with room outside each corner. Put the ball outside the loop and choose a clockwise direction.",
        "Marca un rectángulo de 6 x 4 m en suelo llano y despejado con espacio fuera de cada esquina. Deja el balón fuera del circuito y elige el sentido horario.",
      ),
      c(
        "Travel the first long side forward at an easy pace, then round the corner with small steps and side-step the short side.",
        "Recorre el primer lado largo hacia delante a ritmo suave, rodea la esquina con pasos pequeños y haz pasos laterales por el lado corto.",
      ),
      c(
        "Travel the next long side forward, then walk the final short side to complete the loop. Face the direction of travel before each forward section.",
        "Recorre el siguiente lado largo hacia delante y camina el último lado corto para cerrar el circuito. Orienta el cuerpo hacia el recorrido antes de cada tramo hacia delante.",
      ),
      c(
        "Keep the loop going only while you can talk comfortably, then walk during rest. Reverse direction in the next interval to balance the side steps.",
        "Sigue el circuito solo mientras puedas hablar con comodidad y después camina al descansar. Invierte el sentido en el siguiente intervalo para equilibrar los pasos laterales.",
      ),
    ],
    tip: c(
      "Shorter loops or fewer laps are fine. Keep the side steps light rather than crouching deeply.",
      "Puedes acortar el circuito o hacer menos vueltas. Mantén pasos laterales ligeros en lugar de agacharte mucho.",
    ),
    tasks: [
      c(
        "Walk every forward section and side-step slowly. Pause at corners whenever you need to reset your balance.",
        "Camina todos los tramos hacia delante y haz pasos laterales lentos. Pausa en las esquinas cuando necesites recuperar el equilibrio.",
      ),
      c(
        "Jog the forward sections easily, use smooth corner turns and keep the final side as a walking recovery.",
        "Trota suave en los tramos hacia delante, gira con fluidez en las esquinas y conserva el último lado como recuperación caminando.",
      ),
      c(
        "Use a slightly livelier jog on the first long side and an easy jog on the second. Keep side steps controlled and preserve the walking side.",
        "Trota un poco más vivo en el primer lado largo y suave en el segundo. Mantén controlados los pasos laterales y conserva el lado caminando.",
      ),
    ],
    work: 35,
    rest: 30,
    counts: [1, 2, 2],
    unit: c("movement loops", "vueltas de movimiento"),
    watch: c(
      "You change movement at each corner smoothly and can still say a full sentence.",
      "Cambias de movimiento con fluidez en cada esquina y aún puedes decir una frase completa.",
    ),
    mistake: c(
      "Speeding up to finish an extra lap as balance fades. Slow down immediately; the interval is not a distance test.",
      "Acelerar para completar otra vuelta cuando pierdes equilibrio. Baja el ritmo enseguida; el intervalo no es una prueba de distancia.",
    ),
    source: {
      ...movement,
      principle:
        "For children, prioritise varied movement experiences and adjust the challenge rather than focusing on endurance scores.",
    },
    distinction:
      "Ball-free varied-movement loop with built-in walking recovery; unlike touch intervals or straight out-and-back carrying.",
    development:
      "Under-13 entry focuses on coordination and enjoyment with walking; later rhythm changes are optional, never a fitness benchmark.",
  },
  {
    id: "keeper-lateral-set-catch",
    name: c("Move into line and catch", "Entra en la línea y atrapa"),
    skill: "Ball control",
    gear: ["markers", "partner"],
    space: "Open space",
    level: "New to training",
    recommendedPositions: ["Goalkeeper"],
    cue: c(
      "Move first, set your feet, soften the catch.",
      "Muévete primero, apoya los pies y amortigua la atrapada.",
    ),
    steps: [
      c(
        "Mark a 3 m keeper line on level ground. Face a partner 3 m in front holding the ball; agree gentle two-hand underarm serves between waist and chest height only.",
        "Marca una línea de portero de 3 m sobre suelo llano. Mira a un compañero a 3 m delante con balón; acordad envíos suaves con ambas manos desde abajo, solo entre cintura y pecho.",
      ),
      c(
        "The partner shifts one step sideways while holding the ball. Take short lateral steps along your line to face their new position.",
        "El compañero da un paso lateral sujetando el balón. Da pasos laterales cortos por tu línea para mirar hacia su nueva posición.",
      ),
      c(
        "Set with soft knees and hands in front, then say 'ready'. The partner serves toward your chest; catch with both hands and bring the ball gently toward your body.",
        "Apóyate con rodillas flexibles y manos delante; di «listo». El compañero envía hacia tu pecho; atrapa con ambas manos y acerca el balón suavemente al cuerpo.",
      ),
      c(
        "Return with a gentle underarm toss and reset. Keep both feet grounded; let any wide or high serve go and collect it after it stops.",
        "Devuelve con un lanzamiento suave desde abajo y reinicia. Mantén los pies en el suelo; deja pasar cualquier envío abierto o alto y recógelo al pararse.",
      ),
    ],
    tip: c(
      "Serve only after the keeper is set. No shots, jumps or dives are part of this routine.",
      "Envía solo cuando el portero esté colocado. Este ejercicio no incluye tiros, saltos ni estiradas.",
    ),
    tasks: [
      c(
        "The partner announces the sideways step. Move at a walk, pause in balance and then receive a central gentle serve.",
        "El compañero anuncia el paso lateral. Desplázate caminando, pausa en equilibrio y recibe un envío central suave.",
      ),
      c(
        "The partner chooses the side silently. Use quick small side steps, settle and call before the serve.",
        "El compañero elige lado sin avisar. Usa pasos laterales pequeños y ágiles, colócate y avisa antes del envío.",
      ),
      c(
        "The partner may change direction once before stopping. Follow, set at the final angle and receive the same gentle chest-height ball.",
        "El compañero puede cambiar de dirección una vez antes de pararse. Síguelo, colócate en el ángulo final y recibe el mismo balón suave al pecho.",
      ),
    ],
    work: 25,
    rest: 25,
    counts: [2, 3, 4],
    unit: c("move-set-catch sequences", "secuencias de movimiento, apoyo y atrapada"),
    watch: c(
      "Your chest faces the server and your feet are settled before the ball arrives.",
      "Tu pecho mira al lanzador y los pies están apoyados antes de que llegue el balón.",
    ),
    mistake: c(
      "Catching while still drifting sideways. Ask the partner to wait for your call and shorten the movement.",
      "Atrapar mientras aún te desplazas de lado. Pide al compañero que espere tu aviso y acorta el movimiento.",
    ),
    source: {
      ...handling,
      principle:
        "Coordinate lateral footwork and body orientation with balanced, two-handed catching in front of the body.",
    },
    distinction:
      "A live server's lateral relocation requires keeper alignment before a grounded catch, beyond a static self-toss.",
    development:
      "Announced one-step movement and readiness call precede a silent side choice and one direction change; serve stays gentle.",
  },
  {
    id: "keeper-one-bounce-track",
    name: c("Read one bounce and gather", "Lee un bote y recoge"),
    skill: "Ball control",
    gear: ["partner"],
    space: "Open space",
    level: "New to training",
    recommendedPositions: ["Goalkeeper"],
    cue: c(
      "Watch the bounce; bring both hands behind the ball.",
      "Observa el bote y coloca ambas manos detrás del balón.",
    ),
    steps: [
      c(
        "Use an even, predictable surface with a partner 3 m away and a clear area behind you. The partner uses a gentle two-hand bounce feed that rises no higher than your waist.",
        "Usa una superficie uniforme y predecible, con un compañero a 3 m y espacio libre detrás. El compañero envía suavemente con ambas manos para dar un bote que no suba por encima de tu cintura.",
      ),
      c(
        "Face the partner in a balanced stance. Follow the ball down to the bounce rather than lifting your eyes early.",
        "Mira al compañero en postura equilibrada. Sigue el balón hasta el bote en vez de levantar la mirada antes de tiempo.",
      ),
      c(
        "Adjust with small steps to put your body behind its path, bend comfortably and gather the rising ball with both hands in front of you.",
        "Ajusta con pasos cortos para poner el cuerpo detrás de la trayectoria, flexiona con comodidad y recoge el balón que sube con ambas manos delante.",
      ),
      c(
        "Secure it toward your body, return gently and reset. Let an uneven or unreachable bounce pass; keep your feet grounded and never drop into a dive.",
        "Asegúralo hacia el cuerpo, devuelve suave y reinicia. Deja pasar un bote irregular o inalcanzable; mantén los pies en el suelo y no te lances.",
      ),
    ],
    tip: c(
      "If the surface creates unpredictable bounces, switch to a different routine.",
      "Si la superficie produce botes impredecibles, cambia de ejercicio.",
    ),
    tasks: [
      c(
        "The partner feeds centrally to the same bounce spot every time. Pause and set before each ball.",
        "El compañero envía al centro y al mismo punto de bote cada vez. Pausa y colócate antes de cada balón.",
      ),
      c(
        "Allow the bounce spot to move a small step left or right. Move your feet behind it before gathering.",
        "Permite que el bote se desplace un paso pequeño a izquierda o derecha. Pon los pies detrás antes de recoger.",
      ),
      c(
        "The partner alternates a slightly shorter or longer bounce while keeping it below waist height and within one step. Read the bounce before choosing your adjustment.",
        "El compañero alterna un bote algo más corto o largo sin superar la cintura ni alejarlo más de un paso. Lee el bote antes de elegir el ajuste.",
      ),
    ],
    work: 25,
    rest: 25,
    counts: [2, 3, 4],
    unit: c("bounce gathers", "recogidas tras bote"),
    watch: c(
      "You see the bounce, get behind its route and finish with the ball secure without leaving the ground.",
      "Ves el bote, te colocas detrás de su ruta y acabas con el balón seguro sin despegarte del suelo.",
    ),
    mistake: c(
      "Reaching with the hands while the feet stay out of line. Reduce the feed variation and move the body behind the ball first.",
      "Estirar las manos dejando los pies fuera de la línea. Reduce la variación del envío y coloca primero el cuerpo detrás del balón.",
    ),
    source: {
      ...handling,
      principle:
        "Track the arriving ball and coordinate posture, footwork and soft hand contact for secure handling.",
    },
    distinction:
      "Reads a deliberately low single bounce and adjusts depth, distinct from direct chest serves or self-toss catches.",
    development:
      "Fixed central bounce is the entry point; later changes stay within a step on a predictable surface, with no diving or shots.",
  },
  {
    id: "keeper-ground-collect",
    name: c(
      "Get behind a gentle ground roll",
      "Colócate detrás de un balón rodado suave",
    ),
    skill: "Ball control",
    gear: ["markers", "partner"],
    space: "Open space",
    level: "New to training",
    recommendedPositions: ["Goalkeeper"],
    cue: c(
      "Feet into line; hands down and body behind.",
      "Pies en la línea, manos abajo y cuerpo detrás.",
    ),
    steps: [
      c(
        "Mark a 2 m collection gate on level ground. A partner stands 4 m ahead and hand-rolls the ball gently toward it; this is a handling feed, not a kicked back-pass.",
        "Marca una puerta de recogida de 2 m en suelo llano. Un compañero se coloca 4 m delante y hace rodar el balón suavemente con la mano hacia ella; es un envío para manos, sin pase atrás con el pie.",
      ),
      c(
        "Start in the gate, follow the roll and use small steps to put your body behind the approaching ball.",
        "Empieza en la puerta, sigue el balón rodado y usa pasos cortos para colocar el cuerpo detrás del balón que llega.",
      ),
      c(
        "Bend your knees comfortably, lower open hands in front and scoop the slow ball toward your body. Stay on your feet without dropping onto a knee.",
        "Flexiona las rodillas con comodidad, baja las manos abiertas delante y recoge el balón lento hacia el cuerpo. Sigue de pie sin dejarte caer sobre una rodilla.",
      ),
      c(
        "Stand tall once it is secure, roll back and reset. If the roll is too wide or fast, let it pass and retrieve it after it stops.",
        "Enderézate cuando esté seguro, devuelve rodando y reinicia. Si llega demasiado abierto o rápido, déjalo pasar y recógelo al detenerse.",
      ),
    ],
    tip: c(
      "Use a very slow roll so collecting while standing is comfortable. This is not a save at an attacker's feet.",
      "Usa un balón muy lento para recogerlo cómodamente de pie. No es una parada a los pies de un atacante.",
    ),
    tasks: [
      c(
        "Use a central hand roll that nearly stops at your feet. Set first, bend and collect with both hands.",
        "Usa un envío central con la mano que casi se pare a tus pies. Colócate primero, flexiona y recoge con ambas manos.",
      ),
      c(
        "The partner rolls within one small side step. Move into line before lowering the hands to gather.",
        "El compañero hace rodar el balón a un paso lateral pequeño como máximo. Entra en la línea antes de bajar las manos para recoger.",
      ),
      c(
        "Start one step behind the gate. Read the same slow roll, step forward into line and collect in balance; the feeder stays still.",
        "Empieza un paso detrás de la puerta. Lee el mismo balón lento, avanza hasta la línea y recoge en equilibrio; el lanzador permanece quieto.",
      ),
    ],
    work: 25,
    rest: 25,
    counts: [2, 3, 4],
    unit: c("ground collections", "recogidas de balón raso"),
    watch: c(
      "Your body is behind the ball and both hands secure it before you stand up.",
      "Tu cuerpo queda detrás del balón y ambas manos lo aseguran antes de enderezarte.",
    ),
    mistake: c(
      "Bending from the waist and snatching between stiff legs. Slow the roll and soften the knees before lowering the hands.",
      "Doblar solo la cintura y recoger entre piernas rígidas. Suaviza el envío y flexiona las rodillas antes de bajar las manos.",
    ),
    source: {
      publisher: "The Football Association",
      title:
        "FA Level 1 and 2 in Coaching Goalkeepers: Technical Manual — scoop and set position",
      url: "https://www.thefa.com/-/media/cfa/sheffieldfa/files/l1-and-l2-coaching-gk-technical-manual.ashx?la=en",
      principle:
        "Move into the ball's line and use a balanced body position with hands in front for low-ball collection.",
    },
    distinction:
      "Grounded moving-ball collection from a hand roll, not picking up a stationary foot pass or catching above the ground.",
    development:
      "Near-stopped central ball precedes one-step lateral or forward adjustments; no kneeling impact, dive or attacker challenge.",
  },
  {
    id: "keeper-support-angle",
    name: c("Offer the back-pass angle", "Ofrece el ángulo de pase atrás"),
    skill: "Passing",
    gear: ["markers", "partner"],
    space: "Open space",
    level: "New to training",
    recommendedPositions: ["Goalkeeper"],
    cue: c(
      "Move out of the blocked line before asking for the pass.",
      "Sal de la línea bloqueada antes de pedir el pase.",
    ),
    steps: [
      c(
        "Place one marker as an imaginary blocker. A partner with the ball starts 3 m ahead of it; you start 3 m behind it, with 2 m of free space on both sides.",
        "Coloca una marca como bloqueador imaginario. Un compañero con balón empieza 3 m delante; tú, 3 m detrás, con 2 m libres a cada lado.",
      ),
      c(
        "The partner carries one step left or right. Move sideways and slightly backward until there is a clear diagonal lane around the blocker, then call for the ball.",
        "El compañero conduce un paso a izquierda o derecha. Desplázate de lado y un poco atrás hasta abrir un carril diagonal alrededor del bloqueador y pide el balón.",
      ),
      c(
        "Receive the gentle ground back-pass with your foot in an open stance. Keep your hands off the ball and return a low pass down the clear lane.",
        "Recibe el pase atrás raso y suave con el pie y el cuerpo abierto. No uses las manos y devuelve raso por el carril libre.",
      ),
      c(
        "Recover behind the blocker and offer again after the partner changes their position. Both players wait for a clear route before passing.",
        "Vuelve detrás del bloqueador y ofrécete otra vez cuando el compañero cambie su posición. Ambos esperan a tener una ruta libre antes de pasar.",
      ),
    ],
    tip: c(
      "The marker represents a blocked lane, not something to kick the ball over. Find a wide enough passing angle.",
      "La marca representa un carril bloqueado, sin tener que pasar por encima. Busca un ángulo de pase suficientemente abierto.",
    ),
    tasks: [
      c(
        "The partner stops after their carry. Walk to an open angle, receive, stop and return in two touches.",
        "El compañero para tras conducir. Camina a un ángulo libre, recibe, detén y devuelve a dos toques.",
      ),
      c(
        "Move to support while the partner carries slowly, then use an opening first touch before the return.",
        "Muévete para apoyar mientras el compañero conduce despacio y usa un primer toque orientado antes de devolver.",
      ),
      c(
        "The partner may reverse their carrying direction once. Reposition before calling, then receive and return through the newly open lane.",
        "El compañero puede invertir una vez el sentido de conducción. Recolócate antes de pedir, recibe y devuelve por el nuevo carril libre.",
      ),
    ],
    work: 30,
    rest: 25,
    counts: [2, 3, 4],
    unit: c("support-angle passes", "pases desde ángulo de apoyo"),
    watch: c(
      "A clear diagonal lane exists before you call, and the return avoids the blocker.",
      "Hay un carril diagonal libre antes de pedir y la devolución evita el bloqueador.",
    ),
    mistake: c(
      "Calling while hidden directly behind the marker. Move far enough sideways for the passer to see the lane.",
      "Pedir escondido justo detrás de la marca. Desplázate lo suficiente de lado para que el pasador vea el carril.",
    ),
    source: {
      ...buildUp,
      principle:
        "Goalkeepers should adjust their supporting position to offer team-mates a useful passing option.",
    },
    distinction:
      "Goalkeeper creates a safe back-pass lane around an obstruction before receiving; the skill starts off the ball.",
    development:
      "Static partner and walking support are the entry point; later an actual carrying reversal changes the support angle.",
  },
  {
    id: "keeper-backpass-exit",
    name: c("Back-pass under a closing lane", "Pase atrás con un carril que se cierra"),
    skill: "Passing",
    gear: ["markers", "partner"],
    space: "Open space",
    level: "Some experience",
    recommendedPositions: ["Goalkeeper"],
    cue: c(
      "See the approach; first touch into the free exit.",
      "Mira la aproximación; primer toque hacia la salida libre.",
    ),
    steps: [
      c(
        "Mark a 4 m keeper line and two 2 m exit gates 4 m diagonally ahead. A partner starts 6 m ahead with the ball; agree that any closing approach stops at least 2 m away.",
        "Marca una línea de portero de 4 m y dos puertas de salida de 2 m a 4 m en diagonal delante. Un compañero empieza 6 m delante con balón; acordad que cualquier aproximación se detenga al menos a 2 m.",
      ),
      c(
        "The partner sends a gentle ground back-pass, then walks toward one side of the receiving lane as a passive presser. Read their actual route before your first touch.",
        "El compañero envía un pase atrás raso y suave y después camina hacia un lado del carril de recepción como presión pasiva. Lee su ruta real antes del primer toque.",
      ),
      c(
        "Receive with your foot and guide the ball toward the opposite free exit. Take another touch if needed, then play a low placed pass through that gate.",
        "Recibe con el pie y orienta el balón hacia la salida libre opuesta. Da otro toque si hace falta y después pasa raso y colocado por esa puerta.",
      ),
      c(
        "The partner freezes at the agreed distance until your pass stops. Collect and reset; never use your hands or invite a tackle.",
        "El compañero se queda quieto a la distancia acordada hasta que tu pase se pare. Recoged y reiniciad; no uses las manos ni provoques una entrada.",
      ),
    ],
    tip: c(
      "The closing player only blocks a route. If they reach the safety gap early, stop and restart more slowly.",
      "Quien se acerca solo bloquea una ruta. Si alcanza pronto la distancia de seguridad, parad y reiniciad más despacio.",
    ),
    tasks: [
      c(
        "The partner points to a closed side and stays still after passing. Stop the ball, look and pass through the other gate.",
        "El compañero señala un lado cerrado y permanece quieto tras pasar. Detén el balón, mira y pasa por la otra puerta.",
      ),
      c(
        "Allow the passive walk-in after the pass. Take your first touch away from its path and use as many touches as control needs.",
        "Permite la aproximación pasiva caminando tras el pase. Orienta el primer toque lejos de su ruta y usa los toques que necesites para controlar.",
      ),
      c(
        "The partner can approach centrally instead; choose either genuinely open gate and release after a short controlled carry, with the same 2 m stop gap.",
        "El compañero también puede acercarse por el centro; elige cualquier puerta realmente libre y pasa tras una conducción corta y controlada, con la misma parada a 2 m.",
      ),
    ],
    work: 30,
    rest: 30,
    counts: [2, 3, 4],
    unit: c("back-pass exits", "salidas tras pase atrás"),
    watch: c(
      "Your first touch moves away from the closing route while staying clear of the keeper line behind you.",
      "Tu primer toque se aleja de la ruta que se cierra y no te lleva hacia la línea de portero a tu espalda.",
    ),
    mistake: c(
      "Controlling straight under your feet and waiting for the lane to close. Look during the incoming pass and open a side exit.",
      "Controlar justo bajo los pies y esperar a que se cierre el carril. Mira mientras llega el pase y abre una salida lateral.",
    ),
    source: {
      ...buildUp,
      principle:
        "Keeper receiving and passing decisions should account for available space and the opponent's pressure.",
    },
    distinction:
      "Keeper back-pass first touch solves an approaching route block, with safe release choices rather than fixed receiving mechanics.",
    development:
      "Static pointed block precedes passive walking pressure with a strict 2 m freeze; no tackles or one-touch demand.",
  },
  {
    id: "keeper-throw-reset",
    name: c("Catch, send and reset", "Atrapa, envía y recolócate"),
    skill: "Passing",
    gear: ["markers", "partner"],
    space: "Open space",
    level: "Some experience",
    recommendedPositions: ["Goalkeeper"],
    cue: c(
      "Secure the catch, see the receiver, recover your stance.",
      "Asegura la atrapada, mira al receptor y recupera la postura.",
    ),
    steps: [
      c(
        "Mark a 3 m keeper line and two receiver spots 4 m diagonally ahead. A partner starts centrally with the ball; agree gentle hand serves and short two-hand chest passes only.",
        "Marca una línea de portero de 3 m y dos puntos de recepción a 4 m en diagonal delante. Un compañero empieza en el centro con balón; acordad envíos suaves con la mano y pases cortos de pecho con ambas manos.",
      ),
      c(
        "Receive a gentle underarm serve at chest height with both feet grounded. Secure the ball, then look up as the partner walks to one receiver spot.",
        "Recibe un envío suave desde abajo a la altura del pecho con ambos pies en el suelo. Asegura el balón y después levanta la vista mientras el compañero camina hasta un punto receptor.",
      ),
      c(
        "Turn your shoulders toward them and send a gentle two-hand chest pass for a comfortable catch. Follow through toward their hands without throwing hard.",
        "Orienta los hombros hacia él y envía un pase suave de pecho con ambas manos para una atrapada cómoda. Acompaña hacia sus manos sin lanzar fuerte.",
      ),
      c(
        "As the partner secures the ball, move along your keeper line to face their new angle, settle and call 'ready' for the next gentle serve.",
        "Cuando el compañero asegure el balón, muévete por tu línea para mirar al nuevo ángulo, colócate y di «listo» para el siguiente envío suave.",
      ),
    ],
    tip: c(
      "Do not release until the receiver is looking and ready. The returning serve waits until you have reset; no shots or dives.",
      "No envíes hasta que el receptor mire y esté listo. La devolución espera a que te recoloques; sin tiros ni estiradas.",
    ),
    tasks: [
      c(
        "Use one receiver spot and pause after each catch and chest pass; practise recovering your set stance before the next serve.",
        "Usa un punto receptor y pausa tras cada atrapada y pase de pecho; practica recuperar la postura antes del siguiente envío.",
      ),
      c(
        "The partner chooses either spot after serving. Look, orient the throw, then reposition toward that angle without an extra reminder.",
        "El compañero elige cualquier punto después de enviar. Mira, orienta el pase y después recolócate hacia ese ángulo sin otro aviso.",
      ),
      c(
        "The partner can change the chosen spot once before you release. Keep holding until the destination is clear, pass gently and reset at the final angle.",
        "El compañero puede cambiar de punto una vez antes de tu pase. Sigue sujetando hasta que el destino esté claro, envía suave y recolócate en el ángulo final.",
      ),
    ],
    work: 30,
    rest: 25,
    counts: [2, 3, 4],
    unit: c("catch-send-reset cycles", "ciclos de atrapada, envío y recolocación"),
    watch: c(
      "The receiver catches without reaching and you are facing their angle in a set stance before the next serve.",
      "El receptor atrapa sin estirarse y tú miras a su ángulo en postura preparada antes del siguiente envío.",
    ),
    mistake: c(
      "Watching your throw and forgetting to recover. Follow the receiver's new position and reset before calling.",
      "Quedarte mirando tu pase y olvidar recolocarte. Sigue la nueva posición del receptor y colócate antes de avisar.",
    ),
    source: {
      ...keeperTransition,
      principle:
        "After handling and distributing, goalkeepers must readjust their position and body orientation for the next defensive action.",
    },
    distinction:
      "A hand distribution and immediate angle reset link handling, an actual moving outlet and the next grounded service; not the existing roll-only routine.",
    development:
      "One fixed destination and pauses precede a live outlet choice; chest passes remain short and soft with no long throw or shot.",
  },
];
