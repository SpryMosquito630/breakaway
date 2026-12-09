import type { CatalogSource, ExpansionDefinition } from "./types";
const finish: CatalogSource = {
  publisher: "FIFA Training Centre",
  title: "Jonas Urias: Creating chances and finishing",
  url: "https://www.fifatrainingcentre.com/en/practice/elite-sessions/in-possession/creating-chances-and-finishing.php",
  principle:
    "Different services and finishing techniques create distinct scoring problems.",
};
const movement: CatalogSource = {
  publisher: "FIFA Training Centre",
  title: "Finishing: Offering to receive and score",
  url: "https://www.fifatrainingcentre.com/en/practice/talent-coach-programme/create-and-finish/finishing-offering-to-receive-and-score.php",
  principle:
    "Time movement and orient the first touch to create a usable shooting angle.",
};
const feint: CatalogSource = {
  publisher: "FIFA Training Centre",
  title: "Finishing exercise: Feinting and finishing",
  url: "https://www.fifatrainingcentre.com/en/practice/talent-coach-programme/create-and-finish/11finishing-exercise-feinting-and-finishing.php",
  principle:
    "Deception and turning can create room to finish from different starting orientations.",
};
const attack: CatalogSource = {
  publisher: "FIFA Training Centre",
  title: "Finishing: From 1v1 to 3v3",
  url: "https://www.fifatrainingcentre.com/en/practice/talent-coach-programme/create-and-finish/finishing-from-1v1-to-3v3.php",
  principle:
    "A first touch or combination should create space for the next shooting action.",
};
const defaults = {
  skill: "Finishing" as const,
  space: "Open space" as const,
  level: "Some experience" as const,
  work: 30,
  rest: 20,
  counts: [1, 2, 3] as [number, number, number],
  unit: ["controlled finishes", "remates controlados"] as const,
  development:
    "All age bands use a short low-power finish and the first-stage feed. Later stages require dependable reception and a prepared shooting area. No heading, diving, jumping or maximum-power shots are required.",
};
const shootingTip = [
  "Aim through ground markers into clear empty runout; a safe goal or backstop is optional. Keep everyone behind the ball and collect after it stops. Use placement before power.",
  "Apunta entre marcas rasas hacia una salida libre; la portería o el fondo seguro son opcionales. Deja a todos detrás del balón y recoge cuando se pare. Busca colocación antes que potencia.",
] as const;
export const finishingDefinitions: ExpansionDefinition[] = [
  {
    ...defaults,
    id: "finish-low-laces",
    name: ["Low laces finish", "Remate raso de empeine"],
    gear: ["markers"],
    source: finish,
    distinction:
      "Introduces laces contact through the centre of the ball rather than the existing inside-foot placed finish.",
    cue: [
      "Toe down, firm ankle, strike the middle.",
      "Punta abajo, tobillo firme, golpea el centro.",
    ],
    steps: [
      [
        "Set a wide ground target with markers and clear empty runout behind it; a safe goal or backstop is optional. Begin a few steps away with a still ball and a clear collection area beyond the target.",
        "Coloca un objetivo raso ancho con marcas y salida libre detrás; la portería o el fondo seguro son opcionales. Empieza a unos pasos con balón parado y zona libre detrás para recoger.",
      ],
      [
        "Approach at a slight angle and plant beside the ball. Point the striking toe down, firm the ankle and contact the ball's middle with the laces.",
        "Acércate con un ángulo suave y planta el apoyo junto al balón. Baja la punta del pie de golpeo, afirma el tobillo y contacta el centro con el empeine.",
      ],
      [
        "Use a short smooth swing to send the ball low through the target. Hold your balance, then walk to collect and reset.",
        "Usa un gesto corto y fluido para enviar raso por el objetivo. Mantén el equilibrio y camina para recoger y reiniciar.",
      ],
    ],
    tip: shootingTip,
    tasks: [
      [
        "Start beside a still ball and make a very short laces strike from close range.",
        "Empieza junto al balón parado y golpea muy corto de empeine desde cerca.",
      ],
      [
        "Add a short angled approach and keep the laces finish low at the same target.",
        "Añade una aproximación corta en ángulo y mantén raso el remate de empeine al mismo objetivo.",
      ],
      [
        "Take a controlled forward setup touch and strike the moving ball low without adding power.",
        "Da un toque controlado de preparación hacia delante y golpea raso el balón en movimiento sin añadir potencia.",
      ],
    ],
    watch: [
      "Your laces contact the ball's middle and the shot stays low through the target.",
      "El empeine contacta con el centro del balón y el tiro pasa raso por el objetivo.",
    ],
    mistake: [
      "Getting under the ball and lifting the shot. Shorten the swing and plant beside its centre.",
      "Golpear por debajo y elevar el tiro. Acorta el gesto y coloca el apoyo junto al centro.",
    ],
    diagram: {
      path: "M160 145 L160 40",
      equipment: "gate",
      caption: [
        "Short angled approach → laces through the middle → low target finish.",
        "Aproximación corta en ángulo → empeine al centro → remate raso al objetivo.",
      ],
    },
  },
  {
    ...defaults,
    id: "finish-first-time-ground",
    name: ["First-time ground finish", "Remate raso al primer toque"],
    gear: ["partner", "markers"],
    source: finish,
    distinction:
      "Redirects an incoming service straight into a finish without the controlling touch used by existing finishing drills.",
    cue: [
      "Set as it travels, guide the first touch at goal.",
      "Colócate mientras viaja y remata al primer toque.",
    ],
    steps: [
      [
        "Set a wide ground target with markers and clear empty runout; a safe goal or backstop is optional. The partner serves from beside and slightly behind you, outside your shooting swing and target lane.",
        "Coloca un objetivo raso ancho con marcas y salida libre; la portería o el fondo seguro son opcionales. El compañero envía desde un lado y un poco detrás, fuera del gesto de golpeo y del carril de tiro.",
      ],
      [
        "Ask for a gentle ground pass across your path. Adjust your steps as it travels and guide it toward the target with a short inside-foot finish.",
        "Pide un pase raso suave que cruce tu trayectoria. Ajusta los pasos mientras viaja y oriéntalo al objetivo con un remate corto de interior.",
      ],
      [
        "Let a poor service pass without swinging, then reset. Collect once the ball stops and alternate server and finisher each round.",
        "Deja pasar un envío malo sin golpear y reinicia. Recoge al detenerse el balón y alterna pasador y rematador cada ronda.",
      ],
    ],
    tip: shootingTip,
    tasks: [
      [
        "Control the service first and place the next touch at goal to establish your contact position.",
        "Controla primero el envío y coloca el siguiente toque a portería para fijar la posición de contacto.",
      ],
      [
        "Use a predictable slow ground feed and finish first time from a prepared stance.",
        "Usa un envío raso lento y previsible y remata al primer toque desde una postura preparada.",
      ],
      [
        "Start a step farther back and move onto the service, finishing first time without increasing shot power.",
        "Empieza un paso más atrás y entra al envío, rematando al primer toque sin aumentar la potencia.",
      ],
    ],
    watch: [
      "Your first contact redirects the service toward the goal rather than stopping it underneath you.",
      "El primer contacto desvía el envío hacia la portería en vez de detenerlo debajo de ti.",
    ],
    mistake: [
      "Taking a long backswing at a moving feed. Prepare earlier and use the pace already on the ball.",
      "Armar mucho la pierna ante el envío. Prepárate antes y aprovecha la velocidad que ya lleva el balón.",
    ],
  },
  {
    ...defaults,
    id: "finish-arrive-cutback",
    name: ["Arrive late for the cutback", "Llega desde atrás al pase raso"],
    gear: ["partner", "markers"],
    source: movement,
    distinction:
      "Times a delayed arrival to meet a backward diagonal delivery; the main problem is run timing rather than stationary first-time striking.",
    cue: ["Hold, arrive, meet the cutback.", "Espera, llega y encuentra el pase atrás."],
    steps: [
      [
        "Set a wide ground target with markers and clear empty runout; a safe goal or backstop is optional. Mark a receiving spot a few steps in front. The server starts wide and closer to goal, outside the shot lane.",
        "Coloca un objetivo raso ancho con marcas y salida libre; la portería o el fondo seguro son opcionales. Marca una recepción unos pasos delante. El pasador empieza por fuera y más cerca de portería, fuera del carril de tiro.",
      ],
      [
        "Start a few steps behind the receiving spot. As the server shapes a backward ground pass, move forward to meet it instead of waiting beside the goal.",
        "Empieza unos pasos detrás de la recepción. Cuando el pasador prepara el envío raso hacia atrás, avanza a encontrarlo en vez de esperar junto a portería.",
      ],
      [
        "Use the inside of your foot to finish low from the receiving spot, with a control touch if needed. Reset and exchange roles after the round.",
        "Usa el interior para rematar raso desde la recepción, con un toque de control si hace falta. Reinicia e intercambia roles tras la ronda.",
      ],
    ],
    tip: shootingTip,
    tasks: [
      [
        "Walk to the receiving spot, wait for the pass, control and finish.",
        "Camina al punto receptor, espera el pase, controla y remata.",
      ],
      [
        "Jog in as the backward service leaves the passer and finish after one setup touch.",
        "Llega al trote al salir el envío hacia atrás y remata tras un toque de preparación.",
      ],
      [
        "Delay the run until the server looks up, then meet the cutback first time if the feed is in stride.",
        "Retrasa la carrera hasta que mire el pasador y encuentra el pase al primer toque si llega al paso.",
      ],
    ],
    watch: [
      "You arrive from behind the receiving spot with room to face the goal when the cutback reaches you.",
      "Llegas desde detrás del punto receptor con espacio para mirar a portería al recibir el pase atrás.",
    ],
    mistake: [
      "Arriving too early and standing over the target spot. Start farther back and move on the server's preparation.",
      "Llegar demasiado pronto y quedarte sobre la recepción. Empieza más atrás y sal cuando prepare el pasador.",
    ],
  },
  {
    ...defaults,
    id: "finish-back-goal-turn",
    name: ["Back-to-goal turn and finish", "De espaldas, gira y remata"],
    gear: ["partner", "markers"],
    source: feint,
    distinction:
      "Receives with the goal behind the player, requiring a check and turn before a shot rather than a forward-facing setup.",
    cue: [
      "Check the goal, receive beside, turn.",
      "Mira la portería, recibe al lado y gira.",
    ],
    steps: [
      [
        "Set two wide shooting gates with clear empty runout behind them; a safe goal or backstop is optional. Start between them facing a partner who is several steps farther from goal.",
        "Coloca dos puertas anchas de tiro con salida libre detrás; la portería o el fondo seguro son opcionales. Empieza entre ellas mirando a un compañero situado varios pasos más lejos de portería.",
      ],
      [
        "Check the turning side behind you before asking for a ground pass. Receive beside your body and turn toward the chosen gate with the ball close.",
        "Comprueba detrás el lado de giro antes de pedir un pase raso. Recibe junto al cuerpo y gira hacia la puerta elegida con el balón cerca.",
      ],
      [
        "Take a balanced setup touch if needed and finish low through the gate. The server stays behind the original receiving line; swap after the round.",
        "Da un toque equilibrado de preparación si hace falta y remata raso por la puerta. El pasador queda detrás de la línea receptora inicial; cambien tras la ronda.",
      ],
    ],
    tip: shootingTip,
    tasks: [
      [
        "Receive and stop the pass, look behind, then make a separate turn and placed finish.",
        "Recibe y detén el pase, mira detrás y haz por separado el giro y el remate colocado.",
      ],
      [
        "Check before receiving, guide the first touch into the turn and finish after one further touch.",
        "Mira antes de recibir, orienta el primer toque hacia el giro y remata tras otro toque.",
      ],
      [
        "The server names the open turning side before the feed; check it, turn into that space and finish while keeping the pass controlled.",
        "El pasador dice el lado libre antes del envío; compruébalo, gira a ese espacio y remata controlando el pase.",
      ],
    ],
    watch: [
      "The first touch leaves space beside your body to turn toward the goal.",
      "El primer toque deja espacio junto al cuerpo para girar hacia portería.",
    ],
    mistake: [
      "Turning into a ball trapped between your feet. Receive beside the hip before rotating.",
      "Girar con el balón atrapado entre los pies. Recibe al lado de la cadera antes de girar.",
    ],
  },
  {
    ...defaults,
    id: "finish-combination-run",
    name: ["Combine, run and finish", "Combina, corre y remata"],
    gear: ["partner", "markers"],
    source: attack,
    distinction:
      "The shooter begins as the passer and attacks the return lane after a combination; existing wall finishing has a stationary rebound reception.",
    cue: [
      "Release, run beyond, finish the return.",
      "Pasa, supera la línea y remata la devolución.",
    ],
    steps: [
      [
        "Set a wide ground target with clear empty runout and a flat marker several steps before it; a safe goal or backstop is optional. The partner stands to the side of the marker, outside the shot lane.",
        "Coloca un objetivo raso ancho con salida libre y una marca plana varios pasos antes; la portería o el fondo seguro son opcionales. El compañero se pone al lado de la marca, fuera del carril de tiro.",
      ],
      [
        "Pass to the partner and make a diagonal run around the marker into the shooting lane. The partner plays a gentle return ahead of your run.",
        "Pasa al compañero y corre en diagonal alrededor de la marca al carril de tiro. Este devuelve suave por delante de tu carrera.",
      ],
      [
        "Meet the return with a positive setup touch, then finish low. Reset the ball and positions before swapping jobs.",
        "Recibe la devolución con un toque de preparación hacia delante y remata raso. Reinicia balón y posiciones antes de cambiar los roles.",
      ],
    ],
    tip: shootingTip,
    tasks: [
      [
        "Pass, walk into the shooting lane and stop before the partner sends the return.",
        "Pasa, camina al carril de tiro y detente antes de la devolución del compañero.",
      ],
      [
        "Jog around the marker and receive the return in stride before a two-touch finish.",
        "Trota alrededor de la marca y recibe en movimiento antes de rematar en dos toques.",
      ],
      [
        "Use a first-time layoff from the partner when your pass is accurate, meeting it on the move for a controlled finish.",
        "Usa una dejada al primer toque del compañero si el pase es preciso y recíbela en movimiento para rematar con control.",
      ],
    ],
    watch: [
      "Your run begins after the pass and meets the return beyond the marker.",
      "La carrera empieza tras el pase y encuentra la devolución detrás de la marca.",
    ],
    mistake: [
      "Running ahead before completing the pass. Direct the pass to the partner first, then move around the marker.",
      "Salir antes de completar el pase. Dirige primero al compañero y después rodea la marca.",
    ],
  },
  {
    ...defaults,
    id: "finish-carry-cut-in",
    name: ["Carry wide, cut in, finish", "Conduce por fuera, recorta y remata"],
    gear: ["markers"],
    source: attack,
    distinction:
      "Creates a shooting angle from a wide carry by cutting inside a reference defender.",
    cue: [
      "Cut into the shooting lane, settle, strike.",
      "Recorta al carril de tiro, ajusta y golpea.",
    ],
    steps: [
      [
        "Set a wide ground target with clear empty runout. Place a flat marker several steps to one side of the shooting lane, leaving room around it.",
        "Coloca un objetivo raso ancho con salida libre. Pon una marca plana varios pasos a un lado del carril de tiro, dejando espacio alrededor.",
      ],
      [
        "Carry toward the marker from the wide side. Use an inside cut to take the ball across into the clear central shooting lane.",
        "Conduce hacia la marca desde fuera. Usa un recorte de interior para llevar el balón al carril central despejado.",
      ],
      [
        "Set your feet and finish low without chasing the cut. Walk to collect and mirror the route from the other side.",
        "Coloca los pies y remata raso sin perseguir el recorte. Camina para recoger y repite la ruta desde el otro lado.",
      ],
    ],
    tip: shootingTip,
    tasks: [
      [
        "Start beside the marker, make one small inside cut, stop and finish from balance.",
        "Empieza junto a la marca, recorta corto de interior, detente y remata equilibrado.",
      ],
      [
        "Carry at walking pace into the cut and finish after a separate setup touch.",
        "Conduce caminando hasta el recorte y remata tras un toque de preparación separado.",
      ],
      [
        "Approach at an easy jog, cut into a shooting touch and finish before adding another dribbling touch.",
        "Acércate al trote suave, recorta hacia un toque de tiro y remata antes de añadir otro toque de conducción.",
      ],
    ],
    watch: [
      "The cut creates a clear line to the target and leaves the ball within a balanced striking step.",
      "El recorte abre una línea al objetivo y deja el balón a un paso equilibrado de golpeo.",
    ],
    mistake: [
      "Cutting too far across and losing the shot. Reduce the cut so your standing foot can set beside the ball.",
      "Recortar demasiado lejos y perder el tiro. Acorta el recorte para colocar el apoyo junto al balón.",
    ],
  },
  {
    ...defaults,
    id: "finish-shot-feint",
    name: ["Shot feint and new angle", "Amaga el tiro y cambia el ángulo"],
    gear: ["markers"],
    source: feint,
    distinction:
      "Interrupts a shooting action with a disguised lateral touch before the actual finish, rather than adding a dribbling cut on approach.",
    cue: [
      "Show the shot, shift the ball, finish.",
      "Muestra el tiro, mueve el balón y remata.",
    ],
    steps: [
      [
        "Set a clear marked ground target with empty runout and a flat marker representing a shot blocker a few steps before it. Start behind the marker with space on both sides.",
        "Coloca un objetivo raso marcado con salida libre y una marca plana como bloqueador unos pasos antes. Empieza detrás de la marca con espacio a ambos lados.",
      ],
      [
        "Prepare your body as if to shoot, but shorten the swing and use a controlled sideways touch to move outside the marker's line.",
        "Prepara el cuerpo como para tirar, pero acorta el gesto y usa un toque lateral controlado para salir de la línea de la marca.",
      ],
      [
        "Set your standing foot beside the new ball position and place a low finish through the target. Alternate the side used to create the angle.",
        "Coloca el apoyo junto a la nueva posición del balón y remata raso al objetivo. Alterna el lado para crear el ángulo.",
      ],
    ],
    tip: shootingTip,
    tasks: [
      [
        "Rehearse a small shot-shaped swing from a still ball, stop, then move the ball sideways and finish.",
        "Ensaya un gesto corto de tiro con balón parado, pausa y luego muévelo de lado y remata.",
      ],
      [
        "Blend the shortened shooting swing into the sideways touch before a separate finish.",
        "Enlaza el gesto de tiro acortado con el toque lateral antes del remate separado.",
      ],
      [
        "Carry into the shot feint, shift outside the marker and finish from the new angle without a full stop.",
        "Conduce hasta el amago, desplázate fuera de la marca y remata desde el nuevo ángulo sin detenerte del todo.",
      ],
    ],
    watch: [
      "Your first shooting shape becomes a controlled sideways touch, followed by a balanced second striking action.",
      "El primer gesto de tiro se convierte en un toque lateral controlado, seguido de un segundo golpeo equilibrado.",
    ],
    mistake: [
      "Swinging at full force before trying to stop. Start with a small disguised motion and keep the ball close.",
      "Armar con toda la fuerza antes de frenar. Empieza con un gesto pequeño y disimulado y conserva el balón cerca.",
    ],
  },
  {
    ...defaults,
    id: "finish-low-bounce",
    name: ["Low-bounce finish", "Remate tras bote bajo"],
    gear: ["markers"],
    source: finish,
    distinction:
      "Judges a low bounce and times the strike after ground contact, unlike all existing ground-ball finishes.",
    counts: [1, 2, 2],
    cue: [
      "Wait for the low bounce, keep the swing short.",
      "Espera el bote bajo y acorta el gesto.",
    ],
    steps: [
      [
        "Set a wide ground target with markers and clear empty runout; a safe goal or backstop is optional. Start close with a ball held below knee height and room to let a poor drop pass.",
        "Coloca un objetivo raso ancho con marcas y salida libre; la portería o el fondo seguro son opcionales. Empieza cerca con el balón por debajo de la rodilla y espacio para dejar pasar una caída mala.",
      ],
      [
        "Drop the ball slightly ahead, let it bounce once and use a short laces action as it rises just above the ground. Keep the intended finish low.",
        "Suelta el balón un poco delante, deja un bote y usa un gesto corto de empeine cuando suba un poco del suelo. Busca un remate raso.",
      ],
      [
        "Let an awkward bounce settle instead of stretching or swinging high. Collect after the ball stops and reset each attempt.",
        "Deja que un bote incómodo se asiente en vez de estirarte o golpear alto. Recoge al detenerse el balón y reinicia cada intento.",
      ],
    ],
    tip: [
      "Use a low self-drop only. This is timing practice, with no high volleys or acrobatic movement.",
      "Usa solo una caída propia baja. Se practica el momento, sin voleas altas ni acrobacias.",
    ],
    tasks: [
      [
        "Let the drop settle fully, then strike a stationary low finish from the same stance.",
        "Deja que la caída se asiente del todo y remata raso con el balón parado desde la misma postura.",
      ],
      [
        "Use a low drop and strike after its first bounce with a short smooth action.",
        "Usa una caída baja y golpea tras el primer bote con un gesto corto y fluido.",
      ],
      [
        "Drop slightly to either side, adjust one step and finish after the low bounce; abandon a feed outside your comfortable reach.",
        "Suelta un poco a cualquier lado, ajusta un paso y remata tras el bote bajo; deja pasar un envío fuera de tu alcance cómodo.",
      ],
    ],
    watch: [
      "The contact happens just after the low bounce and your striking foot stays near the ground.",
      "El contacto ocurre justo después del bote bajo y el pie de golpeo queda cerca del suelo.",
    ],
    mistake: [
      "Chasing a rising ball with a high swing. Lower the drop and wait for a low comfortable contact.",
      "Perseguir un balón que sube con un gesto alto. Baja la caída y espera un contacto bajo y cómodo.",
    ],
  },
  {
    ...defaults,
    id: "finish-called-target",
    name: ["Read the target before finishing", "Lee el objetivo antes de rematar"],
    gear: ["partner", "markers"],
    source: attack,
    distinction:
      "A changing external cue determines target selection after the feed, adding perception to finishing accuracy.",
    cue: [
      "Look, select the open target, finish.",
      "Mira, elige el objetivo libre y remata.",
    ],
    steps: [
      [
        "Set two wide ground-target gates with clear empty runout; a safe goal or backstop is optional. The server stands beside and behind the ball line, with both targets visible to the shooter.",
        "Coloca dos puertas anchas como objetivos rasos con salida libre; la portería o el fondo seguro son opcionales. El pasador se sitúa al lado y detrás de la línea del balón, con ambos objetivos visibles para quien tira.",
      ],
      [
        "The server calls the open target, left or right from your viewpoint, then sends a gentle ground pass. Look at that target while preparing your receiving touch.",
        "El pasador dice el objetivo libre, izquierda o derecha desde tu punto de vista, y envía un pase raso suave. Mira ese objetivo al preparar el toque receptor.",
      ],
      [
        "Receive into a shooting stance and place the ball through the named target. Stop and ask again if the call is unclear; swap roles each round.",
        "Recibe en postura de tiro y coloca el balón por el objetivo indicado. Detente y pregunta si el aviso no está claro; cambia los roles cada ronda.",
      ],
    ],
    tip: shootingTip,
    tasks: [
      [
        "Name the target before the feed, receive, stop and place the shot.",
        "Di el objetivo antes del envío, recibe, detén y coloca el tiro.",
      ],
      [
        "The call comes as the pass leaves the server; use a first touch that opens the named target.",
        "El aviso llega al salir el pase; usa un primer toque que abra el objetivo indicado.",
      ],
      [
        "The server points toward the open target before passing instead of naming it, so you must see the signal and then receive and finish.",
        "El pasador señala el objetivo libre antes de pasar en vez de nombrarlo, para que veas la señal y luego recibas y remates.",
      ],
    ],
    watch: [
      "You register the cue before shaping the receiving touch toward the selected target.",
      "Registras la señal antes de orientar el toque receptor hacia el objetivo elegido.",
    ],
    mistake: [
      "Shooting at a preselected gate regardless of the call. Hold the ball, confirm the target and reset.",
      "Tirar a una puerta elegida sin seguir el aviso. Conserva el balón, confirma el objetivo y reinicia.",
    ],
  },
  {
    ...defaults,
    id: "finish-diagonal-arrival",
    name: ["Diagonal run beyond the marker", "Llegada diagonal tras la marca"],
    gear: ["partner", "markers"],
    source: movement,
    distinction:
      "Starts outside the shooting lane and times a diagonal run behind a reference defender to receive a through pass in stride.",
    cue: [
      "Start outside, arrive beyond, touch toward goal.",
      "Empieza fuera, llega detrás y toca a portería.",
    ],
    steps: [
      [
        "Set a clear marked ground target with empty runout and put a flat marker several steps in front as a reference defender. The server starts centrally behind the marker; the runner begins wide on its other side.",
        "Coloca un objetivo raso marcado con salida libre y una marca plana varios pasos delante como defensa de referencia. El pasador empieza centrado detrás de la marca y el corredor abierto al otro lado.",
      ],
      [
        "Move diagonally around the marker toward the goal as the server sends a gentle ground pass beyond it. Agree the running side before the attempt.",
        "Muévete en diagonal alrededor de la marca hacia portería mientras el pasador envía un pase raso suave detrás. Acuerden el lado de carrera antes del intento.",
      ],
      [
        "Receive forward into a balanced shot and finish low, keeping the first touch reachable. Reset and mirror the pattern from the other side.",
        "Recibe hacia delante para un tiro equilibrado y remata raso, dejando el primer toque al alcance. Reinicia y repite desde el otro lado.",
      ],
    ],
    tip: shootingTip,
    tasks: [
      [
        "Walk around the marker, stop in the receiving space, then receive and finish.",
        "Rodea la marca caminando, detente en el espacio receptor y luego recibe y remata.",
      ],
      [
        "Begin the diagonal run as the server sets the ball and receive on the move before finishing.",
        "Empieza la carrera diagonal al preparar el balón el pasador y recibe en movimiento antes de rematar.",
      ],
      [
        "Check away from the marker first, then change direction to meet the through pass; keep the first touch directed toward the target.",
        "Aléjate primero de la marca y cambia de dirección para encontrar el pase al espacio; dirige el primer toque al objetivo.",
      ],
    ],
    watch: [
      "You meet the pass beyond the reference marker and your first touch continues toward the goal.",
      "Encuentras el pase tras la marca de referencia y el primer toque sigue hacia portería.",
    ],
    mistake: [
      "Running too early and waiting beyond the marker. Coordinate the start with the server's setup touch.",
      "Salir demasiado pronto y esperar detrás de la marca. Coordina la salida con el toque de preparación del pasador.",
    ],
  },
];
