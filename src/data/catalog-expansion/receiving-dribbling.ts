import type { CatalogSource, ExpansionDefinition } from "./types";
const mastery: CatalogSource = {
  publisher: "FIFA Training Centre",
  title: "Branimir Ujevic: Mastering ball control",
  url: "https://www.fifatrainingcentre.com/en/practice/elite-sessions/in-possession/mastering-ball-control.php",
  principle:
    "Ball manipulation, disguise and recognising space support escaping pressure.",
};
const receiving: CatalogSource = {
  publisher: "FIFA Training Centre",
  title: "Individual actions: Developing central midfielders",
  url: "https://www.fifatrainingcentre.com/en/practice/talent-coach-programme/position-specific-training/individual-actions-developing-central-midfielders.php",
  principle: "Reception should connect body orientation and the next action.",
};
const selfTraining: CatalogSource = {
  publisher: "US Youth Soccer",
  title: "Self Training: Ways to help athletes improve performance on their own",
  url: "https://www.usyouthsoccer.org/wp-content/uploads/sites/160/2023/09/Self-Training-Ways-to-help-athletes-improve-performance-on-their-own.pdf",
  principle: "Individual practice can include aerial control and varied ball paths.",
};
const technicalDevelopment =
  "All supported age bands can begin with the first stage, a low feed and generous space. Select later stages for control and understanding, never age alone. No heading or jumping is required.";
const defaults = {
  space: "Open space" as const,
  level: "Some experience" as const,
  work: 30,
  rest: 20,
  counts: [2, 3, 4] as [number, number, number],
  unit: ["controlled sequences", "secuencias controladas"] as const,
  development: technicalDevelopment,
};
export const receivingDribblingDefinitions: ExpansionDefinition[] = [
  {
    ...defaults,
    id: "receive-drop-cushion",
    name: ["Drop and cushion", "Suelta y amortigua"],
    skill: "Ball control",
    gear: [],
    source: selfTraining,
    distinction:
      "Introduces absorbing a descending ball with the laces rather than receiving a ground roll.",
    cue: ["Meet the drop, lower your foot.", "Acompaña la caída y baja el pie."],
    steps: [
      [
        "Stand in a clear patch with the ball in your hands below waist height. Leave a few steps clear around you.",
        "Colócate en una zona despejada con el balón en las manos por debajo de la cintura. Deja unos pasos libres alrededor.",
      ],
      [
        "Drop the ball above your raised laces. Let your foot move down with the ball so it settles close, rather than kicking it upward.",
        "Suelta el balón sobre el empeine levantado. Baja el pie con el balón para dejarlo cerca, en vez de golpearlo hacia arriba.",
      ],
      [
        "Stop the settled ball with a sole, pick it up and repeat with the other foot. Keep each drop low and stay on the ground.",
        "Detén el balón con una planta, recógelo y repite con el otro pie. Mantén cada caída baja y los pies cerca del suelo.",
      ],
    ],
    tip: [
      "A forgiving touch matters more than keeping the ball off the ground.",
      "Importa más amortiguar el toque que evitar que el balón toque el suelo.",
    ],
    tasks: [
      [
        "Let the drop bounce once before cushioning the descending ball and stopping it.",
        "Deja que el balón bote una vez antes de amortiguar la caída y detenerlo.",
      ],
      [
        "Cushion a low drop before its first bounce, then settle it under a sole.",
        "Amortigua una caída baja antes del primer bote y luego detén el balón con una planta.",
      ],
      [
        "Cushion the drop into a chosen side, take one ground touch away and reset; alternate the receiving foot.",
        "Amortigua la caída hacia un lado elegido, da un toque raso para salir y reinicia; alterna el pie receptor.",
      ],
    ],
    watch: [
      "Your receiving foot lowers with the dropping ball and leaves it close enough to stop.",
      "El pie receptor baja con el balón y lo deja lo bastante cerca para detenerlo.",
    ],
    mistake: [
      "Kicking the drop upward. Start lower and soften the foot as the ball arrives.",
      "Golpear la caída hacia arriba. Empieza más abajo y suaviza el pie al llegar el balón.",
    ],
  },
  {
    ...defaults,
    id: "receive-thigh-settle",
    name: ["Thigh control and settle", "Control de muslo y al suelo"],
    skill: "Ball control",
    gear: [],
    source: selfTraining,
    distinction:
      "Uses the thigh to remove height before a ground action; different contact surface and timing from foot control.",
    cue: ["Lower the thigh as the ball lands.", "Baja el muslo al llegar el balón."],
    steps: [
      [
        "Hold the ball just above one thigh in a clear open area. Stand comfortably on the other leg with a soft knee.",
        "Sujeta el balón justo encima de un muslo en una zona amplia despejada. Apóyate cómodamente en la otra pierna con la rodilla flexible.",
      ],
      [
        "Release onto the middle of the raised thigh and lower that thigh on contact. Let the ball drop in front of you.",
        "Suéltalo sobre la parte central del muslo levantado y baja el muslo al tocarlo. Deja caer el balón delante de ti.",
      ],
      [
        "Allow a bounce, stop the ball with your foot and reset. Alternate thighs; no high toss or jump is needed.",
        "Deja que bote, detén el balón con el pie y reinicia. Alterna los muslos; no hace falta lanzarlo alto ni saltar.",
      ],
    ],
    tip: [
      "Contact the soft middle of the thigh, away from the knee.",
      "Contacta con la parte central del muslo, lejos de la rodilla.",
    ],
    tasks: [
      [
        "Release from just above the thigh, cushion and catch with your hands before trying the ground settle.",
        "Suelta justo encima del muslo, amortigua y atrapa con las manos antes de intentar bajarlo al suelo.",
      ],
      [
        "Cushion with the thigh, allow a bounce and settle with the same-side foot.",
        "Amortigua con el muslo, deja un bote y controla con el pie de ese lado.",
      ],
      [
        "Guide the thigh control slightly across your body, settle with the other foot and dribble out of the landing space.",
        "Orienta el control de muslo un poco al otro lado del cuerpo, controla con el otro pie y sal conduciendo de la zona de caída.",
      ],
    ],
    watch: [
      "The thigh drops after contact and the ball falls in front, ready for a foot touch.",
      "El muslo baja tras el contacto y el balón cae delante, listo para el toque de pie.",
    ],
    mistake: [
      "Lifting the knee into the ball. Start with the thigh already raised and lower it at contact.",
      "Subir la rodilla contra el balón. Empieza con el muslo ya levantado y bájalo al contacto.",
    ],
  },
  {
    ...defaults,
    id: "protect-live-possession",
    name: ["Protect against a shadow", "Protege ante una sombra"],
    skill: "Ball control",
    gear: ["partner", "markers"],
    source: mastery,
    distinction:
      "Adds a real opponent's position to the shielding problem, unlike the existing imaginary-defender turn.",
    cue: [
      "Feel the space, protect the far side.",
      "Percibe el espacio y protege el lado alejado.",
    ],
    steps: [
      [
        "Mark a square about four big steps wide. Start with the ball inside; your partner stands a big step away and agrees to shadow without body contact.",
        "Marca un cuadrado de unos cuatro pasos largos de lado. Empieza con el balón dentro; tu compañero se coloca a un paso largo y acepta seguirte sin contacto corporal.",
      ],
      [
        "Keep the ball beside the foot farthest from your partner. Turn in small steps as they move around you; keep your arms relaxed.",
        "Mantén el balón junto al pie más alejado del compañero. Gira con pasos cortos mientras se mueve alrededor; deja los brazos relajados.",
      ],
      [
        "Use a roll or short carry when the free side changes. Stop at the boundary, then swap the ball and roles after each work round.",
        "Usa una rodada o conducción corta cuando cambie el lado libre. Detente en el límite y cambia el balón y los roles tras cada ronda.",
      ],
    ],
    tip: [
      "Use positioning to protect possession; pushing, holding and tackling are outside this practice.",
      "Protege la posesión con la posición; este ejercicio no incluye empujar, sujetar ni hacer entradas.",
    ],
    tasks: [
      [
        "The partner stays on one side while you protect, stop and reset after each turn.",
        "El compañero permanece en un lado mientras proteges, te detienes y reinicias tras cada giro.",
      ],
      [
        "The shadow walks around either side; adjust the shielding foot while staying inside the square.",
        "La sombra camina por cualquiera de los lados; cambia el pie protector sin salir del cuadrado.",
      ],
      [
        "Allow a gentle foot interception only when the ball is exposed; recover by turning away, then reset if possession changes.",
        "Permite una intercepción suave con el pie solo si el balón queda expuesto; gira para alejarte y reinicia si cambia la posesión.",
      ],
    ],
    watch: [
      "Your body stays between the shadow and the ball without using an extended arm.",
      "Tu cuerpo permanece entre la sombra y el balón sin extender el brazo.",
    ],
    mistake: [
      "Leaning into the partner instead of moving the ball. Create separation with a short touch and turn.",
      "Apoyarte en el compañero en vez de mover el balón. Gana separación con un toque corto y un giro.",
    ],
    diagram: {
      path: "M210 75 Q210 135 155 135 Q105 135 105 80",
      caption: [
        "Shadow changes side → keep ball on far foot → turn into free space.",
        "La sombra cambia de lado → balón en el pie alejado → gira hacia el espacio libre.",
      ],
      equipment: "partner",
    },
  },
  {
    ...defaults,
    id: "receive-moving-gate",
    name: ["Meet the pass on the move", "Acude al pase en movimiento"],
    skill: "Ball control",
    gear: ["partner", "markers"],
    source: receiving,
    distinction:
      "Synchronises an off-ball approach with a pass so the receiver does not wait stationary.",
    cue: [
      "Arrive with the ball, keep travelling.",
      "Llega con el balón y sigue avanzando.",
    ],
    steps: [
      [
        "Set a wide gate with space on both sides. Your partner stands about six steps beyond it; start a few steps to one side of the gate.",
        "Coloca una puerta ancha con espacio a ambos lados. El compañero se sitúa unos seis pasos detrás; empieza unos pasos a un lado de la puerta.",
      ],
      [
        "Move diagonally toward the gate and signal for a gentle pass. Meet the ball with an open body shape and take your first touch through the gate.",
        "Acércate en diagonal a la puerta y pide un pase suave. Recibe con el cuerpo abierto y orienta el primer toque a través de la puerta.",
      ],
      [
        "Turn outside the gate, return the pass and move back to the starting side. Swap serving and receiving roles each round.",
        "Gira fuera de la puerta, devuelve el pase y regresa al lado de inicio. Alterna los roles de pasador y receptor cada ronda.",
      ],
    ],
    tip: [
      "The passer releases when the receiver is ready; an inaccurate feed is a reset.",
      "El pasador suelta cuando el receptor está listo; un pase impreciso se reinicia.",
    ],
    tasks: [
      [
        "Walk into the gate, stop to receive and use a separate touch to go through.",
        "Camina hacia la puerta, detente para recibir y usa otro toque para atravesarla.",
      ],
      [
        "Meet a ground pass while walking and take the receiving touch through the gate without stopping.",
        "Recibe un pase raso caminando y orienta el toque a través de la puerta sin detenerte.",
      ],
      [
        "Make a short movement away before approaching at an easy jog; call for the pass when the gate opens.",
        "Aléjate un poco antes de acercarte al trote suave; pide el pase cuando se abra la puerta.",
      ],
    ],
    watch: [
      "The ball and your approach reach the gate together, with the first touch continuing your route.",
      "El balón y tu llegada coinciden en la puerta, y el primer toque continúa la trayectoria.",
    ],
    mistake: [
      "Waiting in the gate for the pass. Start to the side and agree the release signal before moving.",
      "Esperar dentro de la puerta. Empieza a un lado y acuerda la señal de pase antes de moverte.",
    ],
    diagram: {
      path: "M230 40 L150 105 L110 145",
      footPath: "M60 135 L145 105",
      equipment: "partner",
      caption: [
        "Move from the side → meet the feed → receive through the gate.",
        "Acércate desde un lado → encuentra el pase → recibe a través de la puerta.",
      ],
    },
  },
  {
    ...defaults,
    id: "receive-wall-turn-away",
    name: ["Wall return and escape turn", "Rebote y giro de salida"],
    skill: "Ball control",
    gear: ["wall"],
    source: receiving,
    distinction:
      "Receiving a return then rotating away from its source rehearses a back-to-goal escape, rather than returning every pass to the wall.",
    cue: [
      "Receive side-on, turn into the exit.",
      "Recibe de lado y gira hacia la salida.",
    ],
    steps: [
      [
        "Stand three or four steps from a permitted wall, with several clear steps behind you. Choose a left or right escape lane away from the wall.",
        "Colócate a tres o cuatro pasos de una pared permitida, con varios pasos libres detrás. Elige una salida a izquierda o derecha alejándote de la pared.",
      ],
      [
        "Pass gently to the wall, glance toward the escape lane, then receive with your body side-on. Keep the return on the side of the chosen exit.",
        "Pasa suave a la pared, mira la salida y recibe con el cuerpo de lado. Mantén el rebote en el lado de la salida elegida.",
      ],
      [
        "Turn away from the wall with a close touch, carry into the lane and stop. Return to your starting spot for the next feed.",
        "Gira alejándote de la pared con un toque corto, conduce hacia la salida y detente. Regresa al inicio para el siguiente pase.",
      ],
    ],
    tip: [
      "Check behind before feeding the wall; the escape lane must stay clear.",
      "Comprueba lo que hay detrás antes del pase; la salida debe permanecer despejada.",
    ],
    tasks: [
      [
        "Stop the return first, then make a separate inside turn away from the wall.",
        "Detén primero el rebote y haz después un giro de interior para alejarte de la pared.",
      ],
      [
        "Use the receiving touch to start the turn and a second touch to escape.",
        "Inicia el giro con el toque de recepción y sal con el segundo toque.",
      ],
      [
        "Alternate turning sides after each feed and scan the chosen lane while the ball travels to the wall.",
        "Alterna el lado del giro tras cada pase y mira la salida mientras el balón viaja hacia la pared.",
      ],
    ],
    watch: [
      "Your receiving touch stays on the turning side and the next touch moves away from the wall.",
      "El toque receptor queda en el lado del giro y el siguiente te aleja de la pared.",
    ],
    mistake: [
      "Trapping the return between your feet. Open your stance before contact and guide it beside you.",
      "Atrapar el rebote entre los pies. Abre la postura antes del contacto y oriéntalo a tu lado.",
    ],
    diagram: {
      path: "M120 145 L145 40 L180 105 Q210 140 240 155",
      equipment: "wall",
      caption: [
        "Pass to wall → side-on reception → turn away into the clear lane.",
        "Pase a pared → recepción lateral → giro hacia la salida despejada.",
      ],
    },
  },
  {
    ...defaults,
    id: "receive-bounce-ground",
    name: ["Read the bounce and settle", "Lee el bote y controla"],
    skill: "Ball control",
    gear: ["partner"],
    source: selfTraining,
    distinction:
      "Reads a variable low bounce from another player, unlike a predictable self-drop or ground pass.",
    cue: [
      "Move to the bounce, soften the landing.",
      "Acércate al bote y suaviza la caída.",
    ],
    steps: [
      [
        "Stand four steps apart on level ground. Your partner underarm-tosses a low ball to bounce once in front of you; agree a comfortable height below your waist.",
        "Colóquense a cuatro pasos en suelo plano. El compañero lanza por abajo para que el balón bote una vez delante de ti; acuerden una altura cómoda por debajo de la cintura.",
      ],
      [
        "Adjust your feet to get behind the bounce. As the ball descends, cushion with your inside foot into a clear step of space.",
        "Ajusta los pies para quedar detrás del bote. Al bajar el balón, amortigua con el interior hacia un paso libre de espacio.",
      ],
      [
        "Settle the ball and pass back along the ground. Swap roles after the round; reset any feed that rises too high or goes wide.",
        "Controla el balón y devuélvelo raso. Cambia los roles tras la ronda; reinicia si el envío sube demasiado o se desvía.",
      ],
    ],
    tip: [
      "Follow the ball with small adjusting steps instead of reaching across your body.",
      "Sigue el balón con pasos cortos de ajuste en vez de estirarte cruzando el cuerpo.",
    ],
    tasks: [
      [
        "Use a gentle straight bounce, allow another bounce if needed and stop the ball before passing.",
        "Usa un bote suave y recto, permite otro bote si hace falta y detén el balón antes de pasar.",
      ],
      [
        "Cushion after the first bounce, settle and return along the ground.",
        "Amortigua después del primer bote, controla y devuelve raso.",
      ],
      [
        "The server varies the bounce slightly to either side; move behind it and receive toward the opposite clear side.",
        "El pasador varía un poco el bote a cada lado; colócate detrás y recibe hacia el lado opuesto despejado.",
      ],
    ],
    watch: [
      "You adjust before the ball drops and cushion it toward a reachable ground touch.",
      "Te ajustas antes de que baje el balón y lo amortiguas hacia un toque raso alcanzable.",
    ],
    mistake: [
      "Swinging at a rising bounce. Let it descend, or allow another bounce and reset your feet.",
      "Golpear el bote mientras sube. Deja que baje o permite otro bote y ajusta los pies.",
    ],
  },
  {
    ...defaults,
    id: "dribble-cruyff",
    name: ["Cruyff turn", "Giro de Cruyff"],
    skill: "Dribbling",
    gear: [],
    space: "Small space",
    source: mastery,
    distinction:
      "A fake pass becomes an inside-foot drag behind the standing leg, distinct from a sole pull-back or L-turn.",
    cue: ["Shape to pass, pull behind the leg.", "Amaga el pase y arrastra por detrás."],
    steps: [
      [
        "Leave a clear three-step turning patch. Put the ball slightly ahead and angle your body as if to pass forward.",
        "Deja una zona despejada de tres pasos para girar. Coloca el balón un poco delante y orienta el cuerpo como si fueras a pasar hacia delante.",
      ],
      [
        "Place your standing foot alongside and a little ahead of the ball. Use the inside of the other foot to draw the ball behind that standing leg.",
        "Coloca el pie de apoyo al lado y un poco delante del balón. Con el interior del otro pie, arrastra el balón por detrás de la pierna de apoyo.",
      ],
      [
        "Turn toward the ball, collect with a close touch and stop. Change the turning foot after each attempt.",
        "Gira hacia el balón, recógelo con un toque corto y detente. Cambia el pie de giro tras cada intento.",
      ],
    ],
    tip: [
      "Leave room behind the standing heel; shorten the drag if the ball clips your leg.",
      "Deja espacio detrás del talón de apoyo; acorta el arrastre si el balón toca la pierna.",
    ],
    tasks: [
      [
        "Start still, draw the ball behind the leg and stop before turning your body.",
        "Empieza parado, arrastra detrás de la pierna y detente antes de girar el cuerpo.",
      ],
      [
        "Add a pass-shaped backswing before linking the drag and turn.",
        "Añade un gesto de pase antes de enlazar el arrastre y el giro.",
      ],
      [
        "Approach with two controlled dribbling touches, disguise the pass and turn into the return lane without an extra stop.",
        "Acércate con dos toques controlados, disfraza el pase y gira hacia el carril de vuelta sin otra parada.",
      ],
    ],
    watch: [
      "The inside of the moving foot sends the ball behind the standing leg before you rotate.",
      "El interior del pie móvil lleva el balón detrás de la pierna de apoyo antes de girar.",
    ],
    mistake: [
      "Trying to turn before the ball clears the heel. Pause after the drag until the route is clear.",
      "Girar antes de que el balón pase el talón. Haz una pausa tras el arrastre hasta despejar la trayectoria.",
    ],
    diagram: {
      path: "M150 145 L150 85 Q110 100 95 130 L70 150",
      footPath: "M180 110 L195 70",
      caption: [
        "Fake the forward pass → inside drag behind standing leg → turn back.",
        "Amaga el pase → arrastre de interior detrás del apoyo → gira de vuelta.",
      ],
    },
  },
  {
    ...defaults,
    id: "dribble-body-feint",
    name: ["Body feint and burst", "Amago de cuerpo y salida"],
    skill: "Dribbling",
    gear: ["markers"],
    source: mastery,
    distinction:
      "Moves the upper body without circling the ball, then changes pace beyond an obstacle.",
    cue: ["Show one side, take the other.", "Muestra un lado y sal por el otro."],
    steps: [
      [
        "Place one flat marker ahead in an open lane with several clear steps beyond it. Start with the ball three steps away.",
        "Coloca una marca plana delante en un carril abierto con varios pasos libres detrás. Empieza con el balón a tres pasos.",
      ],
      [
        "Approach with close touches. Dip your shoulder and step to one side without touching the ball, then use the opposite foot's outside to exit the other way.",
        "Acércate con toques cortos. Baja el hombro y pisa hacia un lado sin tocar el balón; luego sal por el otro con el exterior del pie opuesto.",
      ],
      [
        "Take two slightly quicker controlled touches into the clear lane, slow down and stop. Walk back and alternate the feinting side.",
        "Da dos toques controlados algo más rápidos hacia el carril libre, frena y detente. Vuelve caminando y alterna el lado del amago.",
      ],
    ],
    tip: [
      "The marker rehearses a defender's position; only a live opponent gives feedback about whether the feint works.",
      "La marca representa la posición de un defensa; solo un rival real indica si funciona el amago.",
    ],
    tasks: [
      [
        "Start with the ball still beside the marker; practise the shoulder dip and one close exit touch.",
        "Empieza con el balón parado junto a la marca; practica bajar el hombro y dar un toque corto de salida.",
      ],
      [
        "Approach at walking pace, link the feint and exit, then change to an easy jog beyond the marker.",
        "Acércate caminando, enlaza amago y salida y pasa al trote suave tras la marca.",
      ],
      [
        "Choose the exit during your approach, sell the opposite shoulder and leave with two controlled jogging touches.",
        "Elige la salida durante la aproximación, amaga con el hombro contrario y sal con dos toques controlados al trote.",
      ],
    ],
    watch: [
      "Your shoulder moves first while the ball stays still enough for an opposite-side exit.",
      "El hombro se mueve primero y el balón queda lo bastante quieto para salir por el lado opuesto.",
    ],
    mistake: [
      "Moving the ball toward the feint. Rehearse the body movement without a touch before adding the exit.",
      "Mover el balón hacia el amago. Ensaya el gesto de cuerpo sin toque antes de añadir la salida.",
    ],
    diagram: {
      path: "M150 150 L150 95 L225 40",
      footPath: "M150 105 L110 85",
      caption: [
        "Approach → shoulder feint left → ball exits right → controlled change of pace.",
        "Acércate → amaga a izquierda → balón a derecha → cambia el ritmo con control.",
      ],
    },
  },
  {
    ...defaults,
    id: "dribble-double-touch",
    name: ["Double touch across a lane", "Doble toque cruzando un carril"],
    skill: "Dribbling",
    gear: ["markers"],
    source: mastery,
    distinction:
      "Transfers possession across both feet to cross a blocked lane in two contacts.",
    cue: [
      "Across to the other foot, then forward.",
      "Cruza al otro pie y después avanza.",
    ],
    steps: [
      [
        "Place two flat markers a step apart as a short barrier. Leave a clear route around each end and start two steps before it.",
        "Coloca dos marcas planas a un paso como barrera corta. Deja una salida libre a cada extremo y empieza dos pasos antes.",
      ],
      [
        "Approach slowly and use one inside foot to move the ball sideways across your body to the other foot.",
        "Acércate despacio y usa el interior de un pie para mover el balón de lado al otro pie.",
      ],
      [
        "Use that receiving foot's inside to push forward outside the barrier. Follow, stop and repeat in the opposite direction.",
        "Usa el interior del pie receptor para empujar hacia delante por fuera de la barrera. Sigue, detente y repite hacia el lado contrario.",
      ],
    ],
    tip: [
      "Keep the sideways transfer within your normal stance so you can move with the ball.",
      "Mantén el traslado lateral dentro de tu postura normal para poder acompañar el balón.",
    ],
    tasks: [
      [
        "Begin still, transfer sideways, pause and make the forward touch around the barrier.",
        "Empieza parado, traslada de lado, pausa y da el toque hacia delante alrededor de la barrera.",
      ],
      [
        "Link the two touches without the pause after a walking approach.",
        "Enlaza los dos toques sin pausa tras acercarte caminando.",
      ],
      [
        "Approach at an easy jog, slow near the barrier and link the transfer to an exit on either side.",
        "Acércate al trote suave, frena junto a la barrera y enlaza el traslado con una salida a cualquier lado.",
      ],
    ],
    watch: [
      "The first contact crosses your body and the other foot immediately guides the forward exit.",
      "El primer contacto cruza el cuerpo y el otro pie orienta enseguida la salida hacia delante.",
    ],
    mistake: [
      "Taking two sideways touches with the same foot. Reset with the ball between both feet and transfer once.",
      "Dar dos toques laterales con el mismo pie. Reinicia con el balón entre ambos pies y trasládalo una vez.",
    ],
    diagram: {
      path: "M115 150 L115 105 L205 105 L225 40",
      caption: [
        "Approach → inside transfer across body → other inside foot guides forward.",
        "Acércate → traslado de interior cruzado → el otro interior orienta hacia delante.",
      ],
    },
  },
  {
    ...defaults,
    id: "receive-chest-settle",
    name: ["Chest cushion and settle", "Amortigua con el pecho y controla"],
    skill: "Ball control",
    gear: [],
    source: selfTraining,
    distinction:
      "Receives with the torso before transferring to a foot, adding a body surface absent from foot and thigh reception.",
    cue: ["Soft chest, let it fall in front.", "Pecho suave, deja caer delante."],
    steps: [
      [
        "Stand on level ground with several steps clear around you. Hold the ball just in front of your chest with your elbows relaxed.",
        "Colócate en suelo plano con varios pasos libres alrededor. Sujeta el balón justo delante del pecho con los codos relajados.",
      ],
      [
        "Use both hands to give a tiny upward self-toss in front of your chest, below chin height. Let it meet the broad centre of your chest, yielding slightly as it arrives.",
        "Con ambas manos, lanza muy poco hacia arriba delante del pecho, por debajo de la barbilla. Deja que toque la parte central amplia del pecho, cediendo un poco al llegar.",
      ],
      [
        "Let the ball fall in front, allow a bounce and stop it under a foot. Pick up and reset; keep both feet grounded and never use your head.",
        "Deja caer el balón delante, permite un bote y detenlo con un pie. Recoge y reinicia; mantén ambos pies en el suelo y nunca uses la cabeza.",
      ],
    ],
    tip: [
      "Keep the self-toss tiny and comfortable; no jump, hard service or backward lean is needed.",
      "Mantén el lanzamiento muy pequeño y cómodo; no hace falta saltar, recibir fuerte ni inclinarse hacia atrás.",
    ],
    tasks: [
      [
        "Give a tiny self-toss, cushion with the chest and catch in your hands before it falls far.",
        "Lanza muy poco, amortigua con el pecho y atrapa con las manos antes de que caiga mucho.",
      ],
      [
        "Cushion with the chest, allow a bounce and settle with either foot.",
        "Amortigua con el pecho, deja un bote y controla con cualquier pie.",
      ],
      [
        "Cushion the same low self-toss slightly toward one side, settle and carry away with one controlled ground touch.",
        "Amortigua el mismo lanzamiento bajo un poco hacia un lado, controla y sal con un toque raso controlado.",
      ],
    ],
    watch: [
      "The chest absorbs the low self-toss and leaves the falling ball in front for a foot control.",
      "El pecho amortigua el lanzamiento bajo y deja caer el balón delante para el control de pie.",
    ],
    mistake: [
      "Pushing the chest sharply into the ball. Use a smaller toss and yield gently instead.",
      "Empujar bruscamente el pecho contra el balón. Lanza menos y cede suavemente al llegar.",
    ],
  },
  {
    ...defaults,
    id: "dribble-pace-zones",
    counts: [1, 2, 2],
    name: ["Carry, accelerate, brake", "Conduce, acelera y frena"],
    skill: "Dribbling",
    gear: ["markers"],
    source: mastery,
    distinction:
      "Trains a deliberate change in touch length and controlled deceleration, rather than repeated close-control touches at one pace.",
    cue: [
      "Longer into space, shorter before stopping.",
      "Alarga en espacio y acorta para frenar.",
    ],
    steps: [
      [
        "Mark a clear lane about ten steps long, with a middle marker and extra stopping room beyond the end. Check the entire route.",
        "Marca un carril despejado de unos diez pasos, con una marca central y espacio extra para frenar al final. Comprueba todo el recorrido.",
      ],
      [
        "Carry close to the middle marker, then use two slightly longer touches into the open section at an easy jog.",
        "Conduce cerca hasta la marca central y usa dos toques algo más largos hacia el tramo libre al trote suave.",
      ],
      [
        "Shorten your final touches and steps to stop before the end marker. Walk back during recovery; the lane is not a sprint test.",
        "Acorta los toques y pasos finales para detenerte antes de la marca final. Vuelve caminando durante la recuperación; el carril no es una prueba de velocidad.",
      ],
    ],
    tip: [
      "Only enlarge the carrying touch if the ball stays reachable before the braking zone.",
      "Alarga el toque solo si el balón sigue al alcance antes de la zona de frenado.",
    ],
    tasks: [
      [
        "Walk the lane with short touches and practise a gradual stop in its last section.",
        "Recorre el carril caminando con toques cortos y practica una parada gradual en el tramo final.",
      ],
      [
        "Change from walking to an easy jog after the middle marker, then shorten touches to brake.",
        "Pasa de caminar a trotar suave después de la marca central y acorta los toques para frenar.",
      ],
      [
        "Begin at an easy jog, add a brief controlled increase in pace in the clear section and brake with the ball before the end.",
        "Empieza al trote suave, aumenta brevemente el ritmo con control en el tramo libre y frena con el balón antes del final.",
      ],
    ],
    watch: [
      "The ball travels farther per touch in the open section and stays closer as you slow down.",
      "El balón avanza más por toque en el tramo libre y queda más cerca al frenar.",
    ],
    mistake: [
      "Accelerating all the way to the end. Begin braking earlier and shorten the open section.",
      "Acelerar hasta el final. Empieza a frenar antes y acorta el tramo de avance.",
    ],
    diagram: {
      path: "M65 145 L90 130 L120 115 L175 85 L230 55 L245 45 L255 40",
      caption: [
        "Close carry → longer controlled touches into space → shorten touches to brake.",
        "Conducción corta → toques más largos en espacio → acorta para frenar.",
      ],
    },
  },
  {
    ...defaults,
    id: "dribble-mirror-exit",
    name: ["Read the moving blocker", "Lee al bloqueador móvil"],
    skill: "Dribbling",
    gear: ["markers", "partner"],
    source: mastery,
    distinction:
      "Chooses the unblocked exit from live visual information without adding a tackle.",
    cue: [
      "See the blocker, use the open gate.",
      "Mira al bloqueador y usa la puerta libre.",
    ],
    steps: [
      [
        "Set two wide gates several steps apart at the far end of a small open square. The partner starts between the gates and blocks one by stepping into it.",
        "Coloca dos puertas anchas a varios pasos en el extremo de un cuadrado abierto. El compañero empieza entre ellas y bloquea una entrando en ella.",
      ],
      [
        "Dribble from the near side, look up and carry through the open gate. The partner only blocks a gate and never tackles or chases.",
        "Conduce desde el lado cercano, levanta la mirada y atraviesa la puerta libre. El compañero solo bloquea una puerta, sin entradas ni persecuciones.",
      ],
      [
        "Stop beyond the gate, reset both players and swap roles after each round. If the partner has not settled, keep control and wait.",
        "Detente tras la puerta, reinicien ambos y cambien de roles cada ronda. Si el compañero aún no se ha colocado, conserva el control y espera.",
      ],
    ],
    tip: [
      "The blocker stays in the gate after choosing it so both players have a clear route.",
      "El bloqueador permanece en la puerta elegida para que ambos tengan una trayectoria clara.",
    ],
    tasks: [
      [
        "The partner chooses a gate before you start; look up and walk through the other.",
        "El compañero elige una puerta antes de empezar; mira y cruza la otra caminando.",
      ],
      [
        "The partner blocks a gate during your first two dribbling touches; choose the other and exit.",
        "El compañero bloquea una puerta durante tus dos primeros toques; elige la otra y sal.",
      ],
      [
        "Approach at an easy jog; the blocker chooses as you reach the middle, and you change direction while keeping the ball close.",
        "Acércate al trote suave; el bloqueador elige al llegar tú al centro y cambias de dirección sin alejar el balón.",
      ],
    ],
    watch: [
      "You check the partner before directing the ball into the open gate.",
      "Miras al compañero antes de orientar el balón a la puerta libre.",
    ],
    mistake: [
      "Choosing a route before looking. Keep a settling touch available until the blocked gate is clear.",
      "Elegir una ruta antes de mirar. Conserva un toque de ajuste hasta identificar la puerta bloqueada.",
    ],
  },
  {
    ...defaults,
    id: "dribble-two-gate-duel",
    name: ["Two-gate attacking duel", "Duelo de ataque a dos puertas"],
    skill: "Dribbling",
    gear: ["markers", "partner"],
    source: mastery,
    distinction:
      "A live defender can change position and intercept; the attacker must manipulate space rather than follow a preselected move.",
    cue: ["Draw the defender, escape to space.", "Atrae al defensa y sal al espacio."],
    steps: [
      [
        "Mark a square about six big steps wide with two wide exit gates on the far side. Attacker starts with the ball; defender starts centrally two steps inside that side.",
        "Marca un cuadrado de unos seis pasos largos con dos puertas anchas en el lado lejano. El atacante empieza con balón y el defensa se coloca en el centro, dos pasos por dentro de ese lado.",
      ],
      [
        "The attacker tries to carry through either gate while the defender moves to deny it. Begin with shadow defending and no tackling.",
        "El atacante intenta conducir por cualquier puerta mientras el defensa se mueve para impedirlo. Empiecen con defensa de sombra y sin entradas.",
      ],
      [
        "End each attempt after an exit, interception or ball out. Reset the starting positions and swap roles after the work round.",
        "Termina cada intento al salir, interceptar o perder el balón fuera. Reinicia las posiciones y cambia los roles tras la ronda.",
      ],
    ],
    tip: [
      "Keep the duel controlled and upright; stop rather than collide if both routes close.",
      "Mantén el duelo controlado y de pie; detente en vez de chocar si se cierran ambas rutas.",
    ],
    tasks: [
      [
        "The defender protects one gate and stays there; the attacker uses a body feint to leave through the other.",
        "El defensa protege una puerta sin salir de ella; el atacante usa un amago para salir por la otra.",
      ],
      [
        "The defender can move between gates but only shadows; the attacker can pause, feint or change direction.",
        "El defensa puede moverse entre las puertas, pero solo sigue; el atacante puede pausar, amagar o cambiar de dirección.",
      ],
      [
        "Allow controlled foot interceptions without body contact; use the defender's weight shift to choose the exit.",
        "Permite intercepciones controladas con el pie sin contacto corporal; elige la salida según el cambio de apoyo del defensa.",
      ],
    ],
    watch: [
      "You keep the ball reachable while making the defender commit toward one gate.",
      "Mantienes el balón al alcance mientras haces que el defensa se comprometa hacia una puerta.",
    ],
    mistake: [
      "Trying to run straight through a closed gate. Slow down, protect the ball and look for the other exit.",
      "Intentar correr por una puerta cerrada. Frena, protege el balón y busca la otra salida.",
    ],
  },
  {
    ...defaults,
    id: "dribble-retreat-reattack",
    name: ["Retreat to create a new attack", "Retrocede para volver a atacar"],
    skill: "Dribbling",
    gear: ["partner", "markers"],
    source: mastery,
    distinction:
      "Uses a controlled retreat to draw a live shadow forward before attacking newly opened space.",
    cue: ["Keep it, draw them out, go again.", "Conserva, atrae y vuelve a salir."],
    steps: [
      [
        "Set a wide starting gate and an end line six steps ahead. The partner shadows from the middle of the lane, always leaving a big step between you.",
        "Coloca una puerta inicial ancha y una línea final a seis pasos. El compañero sigue desde el centro del carril, dejando siempre un paso largo entre ambos.",
      ],
      [
        "Dribble toward the shadow, then turn away and carry back toward your starting gate. The shadow follows slowly without tackling.",
        "Conduce hacia la sombra, gira para alejarte y lleva el balón hacia la puerta inicial. La sombra sigue despacio sin entradas.",
      ],
      [
        "Look for space on either side, turn to face forward again and carry past the shadow's side toward the end line. Reset if space stays closed.",
        "Busca espacio a cualquier lado, gira para mirar delante y conduce junto al lado libre de la sombra hacia la línea final. Reinicia si no aparece espacio.",
      ],
    ],
    tip: [
      "Keep sight of your retreat route by turning with the ball, rather than running backward.",
      "Mantén visible la ruta de retroceso girando con el balón, en vez de correr de espaldas.",
    ],
    tasks: [
      [
        "The partner stays still; turn away, stop at the starting gate and plan a new route past them.",
        "El compañero permanece quieto; gira para alejarte, detente en la puerta inicial y planea otra ruta para superarlo.",
      ],
      [
        "The shadow follows the retreat slowly; reattack through the side they leave open.",
        "La sombra sigue el retroceso despacio; vuelve a atacar por el lado que deja libre.",
      ],
      [
        "The shadow can change the side they cover as you retreat; rescan, keep the ball protected and choose whether to reattack or reset.",
        "La sombra puede cambiar el lado que cubre mientras retrocedes; vuelve a mirar, protege el balón y decide si atacar de nuevo o reiniciar.",
      ],
    ],
    watch: [
      "The retreat keeps possession and creates a different forward angle before the second attack.",
      "El retroceso conserva la posesión y crea otro ángulo hacia delante antes del segundo ataque.",
    ],
    mistake: [
      "Turning back into the same blocked lane. Look up after the retreat and change the angle before moving forward.",
      "Girar hacia el mismo carril bloqueado. Mira tras retroceder y cambia el ángulo antes de avanzar.",
    ],
  },
];
