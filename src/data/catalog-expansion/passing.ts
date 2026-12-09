import type { CatalogSource, ExpansionDefinition } from "./types";
const passing: CatalogSource = {
  publisher: "FIFA Training Centre",
  title: "Individual actions: Developing central midfielders",
  url: "https://www.fifatrainingcentre.com/en/practice/talent-coach-programme/position-specific-training/individual-actions-developing-central-midfielders.php",
  principle:
    "Support movement, reception direction and passing connect to the next action.",
};
const circuit: CatalogSource = {
  publisher: "FIFA Training Centre",
  title: "Passing circuit: Receiving between the lines",
  url: "https://www.fifatrainingcentre.com/en/practice/talent-coach-programme/build-and-progress/passing-circuit-receiving-between-the-lines.php",
  principle: "Scanning and open body shape prepare a player to progress possession.",
};
const self: CatalogSource = {
  publisher: "US Youth Soccer",
  title: "Self Training: Ways to help athletes improve performance on their own",
  url: "https://www.usyouthsoccer.org/wp-content/uploads/sites/160/2023/09/Self-Training-Ways-to-help-athletes-improve-performance-on-their-own.pdf",
  principle: "Repeated target and wall practice supports independent technical learning.",
};
const crossing: CatalogSource = {
  publisher: "FIFA Training Centre",
  title: "Jonas Urias: Creating chances and finishing",
  url: "https://www.fifatrainingcentre.com/en/practice/elite-sessions/in-possession/creating-chances-and-finishing.php",
  principle: "Delivery and movement should create a usable finishing opportunity.",
};
const defaults = {
  skill: "Passing" as const,
  space: "Open space" as const,
  level: "Some experience" as const,
  work: 30,
  rest: 20,
  counts: [2, 3, 4] as [number, number, number],
  unit: ["accurate passing sequences", "secuencias de pase precisas"] as const,
  development:
    "All supported age bands start with a short stationary feed. Add movement and later visual choices only when the first stage is comfortable; distances follow the player's control, not age targets.",
};
export const passingDefinitions: ExpansionDefinition[] = [
  {
    ...defaults,
    id: "pass-wall-one-touch",
    name: ["One-touch wall rhythm", "Ritmo de pared a un toque"],
    gear: ["wall"],
    space: "Small space",
    source: self,
    distinction:
      "Redirects a moving return without a controlling touch, requiring early foot preparation.",
    cue: ["Set early, redirect the return.", "Prepárate pronto y devuelve el rebote."],
    steps: [
      [
        "Stand three steps from a safe permitted wall with a clear return lane. Feed it a gentle inside-foot pass.",
        "Colócate a tres pasos de una pared segura y permitida con un carril de rebote despejado. Envía un pase suave de interior.",
      ],
      [
        "Adjust your standing foot before the return arrives. Use a short inside-foot action to pass the moving ball back without stopping it.",
        "Ajusta el pie de apoyo antes de que llegue el rebote. Usa un gesto corto de interior para devolver el balón en movimiento sin detenerlo.",
      ],
      [
        "Link a short sequence, then stop the return and reset your stance. Use both feet rather than chasing an awkward rebound.",
        "Enlaza una secuencia corta, detén el rebote y vuelve a colocarte. Usa ambos pies en vez de perseguir un rebote incómodo.",
      ],
    ],
    tip: [
      "Keep feeds gentle enough to prepare your feet before the next contact.",
      "Mantén los envíos lo bastante suaves para colocar los pies antes del siguiente contacto.",
    ],
    tasks: [
      [
        "Control one return, then play the next return first time and stop to reset.",
        "Controla un rebote, devuelve el siguiente al primer toque y detente para reiniciar.",
      ],
      [
        "Link three first-time returns with either foot before a deliberate stop.",
        "Enlaza tres devoluciones al primer toque con cualquier pie antes de detenerte a propósito.",
      ],
      [
        "Alternate the passing foot on successive first-time returns while keeping the feed in the same narrow lane.",
        "Alterna el pie en devoluciones sucesivas al primer toque manteniendo el envío en el mismo carril estrecho.",
      ],
    ],
    watch: [
      "Your standing foot is set before each moving-ball contact, without an extra control touch.",
      "El pie de apoyo está colocado antes de cada contacto en movimiento, sin toque extra de control.",
    ],
    mistake: [
      "Swinging harder as the returns speed up. Stop the ball and restart with a shorter passing action.",
      "Golpear más fuerte al acelerarse los rebotes. Detén el balón y reinicia con un gesto de pase más corto.",
    ],
    diagram: {
      path: "M110 145 L140 40 L180 140 M180 130 L170 40 L115 135",
      equipment: "wall",
      caption: [
        "Gentle feed → redirect the moving return first time → settle after a short sequence.",
        "Envío suave → devuelve el rebote al primer toque → controla tras una secuencia corta.",
      ],
    },
  },
  {
    ...defaults,
    id: "pass-give-go",
    name: ["Give and go around a marker", "Pasa y sigue alrededor de una marca"],
    gear: ["partner", "markers"],
    source: passing,
    distinction:
      "Coordinates a forward run after passing with a return into the runner's path.",
    cue: ["Pass, move, meet the return.", "Pasa, muévete y llega a la devolución."],
    steps: [
      [
        "Place one flat marker between you and a partner six steps away, with a clear lane either side. Start with the ball two steps before the marker.",
        "Coloca una marca plana entre tú y un compañero a seis pasos, con un carril libre a cada lado. Empieza con el balón dos pasos antes de la marca.",
      ],
      [
        "Pass to the partner beside the marker, then move around its other side. Signal the lane you will use.",
        "Pasa al compañero junto a la marca y corre por el otro lado. Señala el carril que vas a usar.",
      ],
      [
        "The partner rolls a return into your route; receive beyond the marker, stop and switch roles. Do not run across the server's feet.",
        "El compañero devuelve el balón a tu trayectoria; recibe detrás de la marca, detente y cambia los roles. No cruces por delante de los pies del pasador.",
      ],
    ],
    tip: [
      "A return into space should arrive ahead of the runner, not behind their heel.",
      "La devolución al espacio debe llegar por delante del corredor, no detrás del talón.",
    ],
    tasks: [
      [
        "Walk around the marker and stop in the return lane before your partner passes.",
        "Rodea la marca caminando y detente en el carril de devolución antes del pase del compañero.",
      ],
      [
        "Use an easy jogging run after the pass and receive the return while moving.",
        "Trota suavemente después del pase y recibe la devolución en movimiento.",
      ],
      [
        "The partner returns first time when the feed is accurate; time your run so you meet the ball beyond the marker.",
        "El compañero devuelve al primer toque si el pase es preciso; coordina la carrera para encontrar el balón detrás de la marca.",
      ],
    ],
    watch: [
      "You move after releasing the pass and reach the return lane as the ball arrives.",
      "Te mueves después de soltar el pase y llegas al carril al mismo tiempo que el balón.",
    ],
    mistake: [
      "Standing to admire the pass. Take your first running step immediately after release.",
      "Quedarte mirando el pase. Da el primer paso de carrera justo después de soltarlo.",
    ],
  },
  {
    ...defaults,
    id: "pass-overlap",
    counts: [1, 2, 3],
    name: ["Overlap and release wide", "Desdobla y pasa por fuera"],
    gear: ["partner", "markers"],
    source: passing,
    distinction:
      "Times an outside supporting run around a teammate rather than an inside give-and-go around an obstacle.",
    cue: [
      "Arrive outside, release into the run.",
      "Llega por fuera y pasa a la carrera.",
    ],
    steps: [
      [
        "Mark a wide channel about eight steps long. Ball carrier starts inside it, with the partner two steps behind and to the outer side.",
        "Marca un carril ancho de unos ocho pasos. Quien lleva el balón empieza dentro y el compañero dos pasos detrás y por fuera.",
      ],
      [
        "Carry slowly forward. The partner overlaps outside with clear separation and calls when they draw level.",
        "Conduce despacio hacia delante. El compañero te desdobla por fuera con separación y avisa al ponerse a tu altura.",
      ],
      [
        "Play a ground pass ahead into the outside runner's route. The runner controls before the channel ends; walk back and swap jobs.",
        "Pasa raso por delante a la trayectoria del corredor exterior. Este controla antes del final del carril; vuelvan caminando y cambien los roles.",
      ],
    ],
    tip: [
      "Use the runner's call and your glance to release before they reach the end of the channel.",
      "Usa el aviso del corredor y tu mirada para soltar antes de que llegue al final del carril.",
    ],
    tasks: [
      [
        "The runner walks outside and stops level with the ball before receiving the pass.",
        "El corredor camina por fuera y se detiene a la altura del balón antes de recibir.",
      ],
      [
        "The runner uses an easy jog; release into their path as they come level.",
        "El corredor trota suave; pasa a su trayectoria al ponerse a tu altura.",
      ],
      [
        "The ball carrier takes a short inward touch before releasing, keeping the outside runner's path open.",
        "Quien conduce da un toque corto hacia dentro antes de pasar, dejando libre la trayectoria exterior.",
      ],
    ],
    watch: [
      "The pass arrives ahead of the outside runner without forcing them to cross the ball carrier.",
      "El pase llega por delante del corredor exterior sin obligarlo a cruzarse con quien conduce.",
    ],
    mistake: [
      "Passing before the overlapping player is ready. Glance outside and use the agreed call.",
      "Pasar antes de que el compañero esté listo. Mira por fuera y usa el aviso acordado.",
    ],
  },
  {
    ...defaults,
    id: "pass-wall-switch-target",
    name: ["Wall reception to a new target", "Recibe en pared y cambia el objetivo"],
    gear: ["wall", "markers"],
    source: circuit,
    distinction:
      "Transfers a wall return into a different passing lane rather than repeating toward one wall spot.",
    cue: ["Receive toward the next target.", "Recibe hacia el siguiente objetivo."],
    steps: [
      [
        "Choose two safe wall targets several steps apart, using flat markers on the ground below them. Stand far enough back that both angled returns stay in your clear area.",
        "Elige dos objetivos seguros en la pared a varios pasos de distancia, con marcas planas debajo. Colócate lo bastante atrás para que ambos rebotes angulados queden en tu zona libre.",
      ],
      [
        "Pass gently to one target, receive the return across your body and direct the next pass toward the other target.",
        "Pasa suave a un objetivo, recibe el rebote cruzando el cuerpo y dirige el siguiente pase al otro objetivo.",
      ],
      [
        "Alternate the targets, adjusting your feet to each return. Stop and restart if the angle sends the ball outside your safe space.",
        "Alterna los objetivos ajustando los pies a cada rebote. Detente y reinicia si el ángulo saca el balón de tu espacio seguro.",
      ],
    ],
    tip: [
      "Start with shallow angles; the first touch should make the second lane easier to reach.",
      "Empieza con ángulos suaves; el primer toque debe facilitar llegar al segundo carril.",
    ],
    tasks: [
      [
        "Receive, stop and look at the new target before each separate pass.",
        "Recibe, detén el balón y mira el nuevo objetivo antes de cada pase separado.",
      ],
      [
        "Use one receiving touch toward the new lane and a second touch to pass.",
        "Usa un toque receptor hacia el nuevo carril y un segundo toque para pasar.",
      ],
      [
        "Alternate receiving feet while scanning the next target before the return reaches you.",
        "Alterna los pies receptores mirando el siguiente objetivo antes de que llegue el rebote.",
      ],
    ],
    watch: [
      "Each first touch opens the angle to the other wall target.",
      "Cada primer toque abre el ángulo hacia el otro objetivo de pared.",
    ],
    mistake: [
      "Receiving underneath your stance then stretching for the diagonal. Guide the first touch out beside your body.",
      "Recibir bajo los pies y estirarte para la diagonal. Orienta el primer toque a un lado del cuerpo.",
    ],
    diagram: {
      path: "M130 145 L85 40 L145 120 L220 40 L180 145",
      equipment: "wall",
      caption: [
        "Pass left → receive across → pass right → adjust for the new return.",
        "Pasa a izquierda → recibe cruzado → pasa a derecha → ajusta al nuevo rebote.",
      ],
    },
  },
  {
    ...defaults,
    id: "pass-disguised-gates",
    name: ["Disguise the passing lane", "Disfraza el carril de pase"],
    gear: ["partner", "markers"],
    source: circuit,
    distinction:
      "Changes the intended pass direction late while the receiver reads the ball, introducing passing disguise.",
    cue: [
      "Show one lane, pass through the other.",
      "Muestra un carril y pasa por el otro.",
    ],
    steps: [
      [
        "Make two wide gates side by side, a few steps ahead. Your partner waits beyond their middle with room to move to either gate.",
        "Forma dos puertas anchas juntas unos pasos delante. El compañero espera detrás del centro con espacio para moverse a cualquiera de ellas.",
      ],
      [
        "Shape your shoulders toward one gate, then use the inside of your foot to pass gently through the other without a big extra backswing.",
        "Orienta los hombros hacia una puerta y usa el interior para pasar suave por la otra sin armar mucho más la pierna.",
      ],
      [
        "The partner moves to receive the actual pass and returns it. Change passer after the round; keep both lanes clear of people.",
        "El compañero se mueve para recibir el pase real y lo devuelve. Cambia de pasador tras la ronda y mantén ambos carriles sin gente.",
      ],
    ],
    tip: [
      "Accuracy comes first; the receiver follows the ball rather than a violent change in your body shape.",
      "La precisión va primero; el receptor sigue el balón en vez de un cambio brusco del cuerpo.",
    ],
    tasks: [
      [
        "Name the real gate first, show the other with your shoulders and pass from a still ball.",
        "Di primero la puerta real, muestra la otra con los hombros y pasa con el balón parado.",
      ],
      [
        "Do not announce the real gate; keep a short passing action while the partner reacts to the ball.",
        "No anuncies la puerta real; usa un gesto corto mientras el compañero reacciona al balón.",
      ],
      [
        "Receive the return to one side, keep the same body shape and choose either gate for the next pass.",
        "Recibe la devolución a un lado, mantén la misma forma corporal y elige cualquier puerta para el siguiente pase.",
      ],
    ],
    watch: [
      "The ball reaches the real gate even while your initial body shape suggests the other.",
      "El balón llega a la puerta real aunque la forma inicial del cuerpo sugiera la otra.",
    ],
    mistake: [
      "Losing accuracy while looking away. Glance at the true lane before the disguise and keep the pass gentle.",
      "Perder precisión al mirar a otro lado. Mira el carril real antes del amago y pasa suave.",
    ],
  },
  {
    ...defaults,
    id: "pass-driven-ground",
    name: ["Firm ground pass and cushion", "Pase raso firme y amortiguación"],
    gear: ["partner", "markers"],
    source: passing,
    distinction:
      "Connects a longer ground delivery with the receiver's ability to absorb its pace.",
    counts: [2, 3, 3],
    work: 30,
    rest: 20,
    cue: [
      "Firm through the middle, soft on arrival.",
      "Firme por el centro, suave al recibir.",
    ],
    steps: [
      [
        "Stand about eight steps apart with a wide marker gate midway. Leave a clear lane and room behind each player for an imperfect return.",
        "Colóquense a unos ocho pasos con una puerta ancha de marcas en el centro. Dejen el carril libre y espacio detrás de cada jugador para un rebote impreciso.",
      ],
      [
        "Set your standing foot beside the ball and strike through its middle with a firm inside-foot action. Keep the ball travelling along the ground through the gate.",
        "Coloca el apoyo junto al balón y golpea su centro con un gesto firme de interior. Mantén el balón raso a través de la puerta.",
      ],
      [
        "The receiver cushions the pass into a short setup touch before returning it. Agree the speed together and reduce distance if either player cannot control it.",
        "El receptor amortigua el pase con un toque corto de preparación antes de devolverlo. Acuerden la fuerza y reduzcan la distancia si alguno no puede controlarlo.",
      ],
    ],
    tip: [
      "A useful firm pass stays playable; hitting harder is not the progression.",
      "Un pase firme útil sigue siendo jugable; golpear más fuerte no es la progresión.",
    ],
    tasks: [
      [
        "Stand closer, pass smoothly through the gate and fully stop every reception.",
        "Colóquense más cerca, pasen con suavidad por la puerta y detengan del todo cada recepción.",
      ],
      [
        "At the longer setup distance, receive with one cushioning touch and return with the next.",
        "A la distancia mayor del montaje, amortigua con un toque y devuelve con el siguiente.",
      ],
      [
        "Move one step sideways after passing, so the next delivery must adjust its line to the new receiving position.",
        "Muévete un paso lateral después de pasar para que el siguiente envío ajuste la línea a la nueva posición receptora.",
      ],
    ],
    watch: [
      "Your pass stays on the ground and arrives with pace the partner can remove in one touch.",
      "El pase sigue raso y llega a una velocidad que el compañero puede amortiguar en un toque.",
    ],
    mistake: [
      "Striking under the ball and lifting it. Contact its middle and use a shorter follow-through.",
      "Golpear por debajo y levantar el balón. Contacta con el centro y acorta el acompañamiento.",
    ],
  },
  {
    ...defaults,
    id: "pass-lead-runner",
    name: ["Lead a diagonal runner", "Pasa por delante del corredor"],
    gear: ["partner", "markers"],
    source: passing,
    distinction:
      "Weights a diagonal pass to a moving recipient's future position, rather than passing to their current foot.",
    cue: ["Pass to where the run will arrive.", "Pasa adonde llegará la carrera."],
    steps: [
      [
        "Mark an end gate several steps ahead and to one side. The passer starts centrally with the ball; the runner starts beside them, outside the passing lane.",
        "Marca una puerta final varios pasos por delante y a un lado. El pasador empieza en el centro con balón y el corredor a su lado, fuera del carril de pase.",
      ],
      [
        "The runner calls and moves diagonally toward the gate. The passer sends a gentle ground ball ahead so runner and ball meet before the gate.",
        "El corredor avisa y se mueve en diagonal hacia la puerta. El pasador envía raso por delante para que ambos se encuentren antes de la puerta.",
      ],
      [
        "The runner takes the receiving touch through the gate and stops. Return the ball, change the starting angle and swap roles each round.",
        "El corredor orienta el toque receptor a través de la puerta y se detiene. Devuelve el balón, cambia el ángulo inicial y alterna roles cada ronda.",
      ],
    ],
    tip: [
      "Wait for the run to start; release early enough that the runner need not stop or chase.",
      "Espera a que empiece la carrera; suelta a tiempo para que el corredor no tenga que pararse ni perseguir.",
    ],
    tasks: [
      [
        "The receiver walks and the passer rolls the ball into a wide agreed meeting zone.",
        "El receptor camina y el pasador rueda el balón hacia una zona de encuentro amplia y acordada.",
      ],
      [
        "The receiver jogs easily toward the gate; adjust pass weight to meet the run before it.",
        "El receptor trota suave hacia la puerta; ajusta la fuerza para encontrarlo antes de ella.",
      ],
      [
        "The runner chooses when to begin within the round; the passer reads the start and releases into the diagonal route.",
        "El corredor decide cuándo empezar durante la ronda; el pasador lee la salida y envía hacia la trayectoria diagonal.",
      ],
    ],
    watch: [
      "The receiver can continue forward after meeting the ball instead of turning back for it.",
      "El receptor puede seguir avanzando al encontrar el balón en vez de volver atrás a buscarlo.",
    ],
    mistake: [
      "Passing at the runner's heels. Aim farther ahead and reduce speed until the meeting point is reliable.",
      "Pasar a los talones. Apunta más adelante y baja el ritmo hasta acertar el encuentro.",
    ],
  },
  {
    ...defaults,
    id: "pass-outside-release",
    name: ["Outside-foot release", "Pase con el exterior"],
    gear: ["markers"],
    source: self,
    distinction:
      "Introduces an outside-foot passing surface with a measurable target rather than an outside dribbling cut.",
    cue: [
      "Small swing, outside contact, clear lane.",
      "Gesto corto, exterior y carril libre.",
    ],
    steps: [
      [
        "Set a wide marker gate three steps away with clear collection space. Place the ball just outside your passing foot, not between your legs.",
        "Coloca una puerta ancha de marcas a tres pasos con espacio para recoger. Pon el balón un poco por fuera del pie de pase, no entre las piernas.",
      ],
      [
        "Point your toe slightly inward and use the outside of the forefoot to guide a gentle diagonal pass through the gate.",
        "Gira un poco la punta hacia dentro y usa el exterior de la parte delantera del pie para orientar un pase diagonal suave por la puerta.",
      ],
      [
        "Walk to collect and switch passing feet. Keep your balance over the standing leg rather than hooking around the ball.",
        "Camina para recoger y cambia el pie de pase. Mantén el equilibrio sobre la pierna de apoyo en vez de rodear el balón con un gancho.",
      ],
    ],
    tip: [
      "Begin with a very short pass; the target checks the direction, not power.",
      "Empieza con un pase muy corto; el objetivo comprueba la dirección, no la potencia.",
    ],
    tasks: [
      [
        "Start still and nudge the ball through a nearby wide gate with the outside surface.",
        "Empieza parado y empuja el balón por una puerta cercana y ancha con el exterior.",
      ],
      [
        "Add one inside setup touch before the outside-foot release.",
        "Añade un toque de preparación con el interior antes del pase de exterior.",
      ],
      [
        "Approach with two close dribbling touches and release diagonally with the outside without turning your whole body toward the gate.",
        "Acércate con dos toques cortos y pasa en diagonal con el exterior sin girar todo el cuerpo hacia la puerta.",
      ],
    ],
    watch: [
      "The outside of your foot contacts the ball from beside your body and the pass goes through the intended gate.",
      "El exterior contacta desde un lado del cuerpo y el pase cruza la puerta elegida.",
    ],
    mistake: [
      "Reaching across the standing leg. Move the ball outside the passing foot before the next attempt.",
      "Alcanzar cruzando la pierna de apoyo. Coloca el balón por fuera del pie de pase antes de repetir.",
    ],
  },
  {
    ...defaults,
    id: "pass-sole-layoff",
    name: ["Sole layoff to a supporting player", "Dejada de planta al apoyo"],
    gear: ["partner"],
    source: passing,
    distinction:
      "A backward sole release finds support behind the ball while maintaining forward-facing body shape.",
    cue: ["Check the support, roll it back.", "Comprueba el apoyo y rueda hacia atrás."],
    steps: [
      [
        "Stand with the ball at your feet and a partner two or three steps behind, offset to one side. Agree the support side before starting.",
        "Colócate con el balón a los pies y un compañero dos o tres pasos detrás, a un lado. Acuerden ese lado de apoyo antes de empezar.",
      ],
      [
        "Look over the shoulder on the support side. Use your sole to roll the stationary ball backward and slightly outward toward the partner's feet.",
        "Mira por el hombro del lado de apoyo. Usa la planta para rodar el balón parado hacia atrás y un poco hacia fuera hasta los pies del compañero.",
      ],
      [
        "Step into a new forward passing lane while the partner controls. They return the ball gently; reset before changing the support side.",
        "Muévete hacia un nuevo carril de pase por delante mientras el compañero controla. Este devuelve suave; reinicia antes de cambiar el lado de apoyo.",
      ],
    ],
    tip: [
      "Keep the layoff short and on the ground; the partner confirms they are ready before each release.",
      "Mantén la dejada corta y rasa; el compañero confirma que está listo antes de cada pase.",
    ],
    tasks: [
      [
        "Turn your head, confirm the stationary partner and make one slow backward sole roll before stopping.",
        "Gira la cabeza, localiza al compañero quieto y haz una rodada lenta hacia atrás antes de detenerte.",
      ],
      [
        "Receive a gentle return, stop under a sole and lay off to the same support side.",
        "Recibe una devolución suave, detén con una planta y deja al mismo lado de apoyo.",
      ],
      [
        "The partner changes support side while you have control; check, select the rolling foot and lay off to the new side.",
        "El compañero cambia el lado de apoyo mientras controlas; mira, elige el pie y deja hacia el nuevo lado.",
      ],
    ],
    watch: [
      "You identify the supporting foot target before rolling backward, with no blind release.",
      "Localizas el pie de apoyo receptor antes de rodar hacia atrás, sin pase a ciegas.",
    ],
    mistake: [
      "Rolling between your heels into an unseen lane. Offset the support and check them before contact.",
      "Rodar entre los talones a un carril que no ves. Desplaza el apoyo a un lado y míralo antes del contacto.",
    ],
  },
  {
    ...defaults,
    id: "pass-support-triangle",
    name: ["Find the next support angle", "Busca el siguiente ángulo de apoyo"],
    gear: ["partner", "markers"],
    source: circuit,
    distinction:
      "The receiver relocates to a different side of a triangle after releasing, creating a new two-player passing line.",
    cue: [
      "Release, move off the line, show again.",
      "Pasa, sal de la línea y vuelve a ofrecerte.",
    ],
    steps: [
      [
        "Mark a triangle with sides about five steps long. One player starts at each of two corners, leaving the third corner free.",
        "Marca un triángulo de unos cinco pasos de lado. Empieza un jugador en cada una de dos esquinas y deja la tercera libre.",
      ],
      [
        "Pass to your partner, then travel outside the triangle to the empty corner. The receiver controls and looks for your new position.",
        "Pasa al compañero y desplázate por fuera del triángulo a la esquina vacía. El receptor controla y busca tu nueva posición.",
      ],
      [
        "Receive the return at the new corner; your partner now moves to the next empty corner after passing. Keep movement outside the passing lane.",
        "Recibe la devolución en la nueva esquina; el compañero va a la siguiente esquina libre tras pasar. Muévanse fuera del carril del balón.",
      ],
    ],
    tip: [
      "The ball holder can wait for the support player; avoid passing at a moving player's back.",
      "Quien tiene el balón puede esperar al apoyo; evita pasarle a la espalda mientras se mueve.",
    ],
    tasks: [
      [
        "Walk to the empty corner and face the ball before your partner returns it.",
        "Camina a la esquina libre y mira al balón antes de la devolución.",
      ],
      [
        "Move at an easy jog after the pass and receive side-on at the next corner.",
        "Trota suave después de pasar y recibe de lado en la siguiente esquina.",
      ],
      [
        "Receive as you arrive, directing the first touch toward the new passing line before returning in two touches.",
        "Recibe al llegar, orientando el primer toque hacia la nueva línea antes de devolver en dos toques.",
      ],
    ],
    watch: [
      "Each pass is followed by movement to the unoccupied corner, opening a fresh passing angle.",
      "Cada pase va seguido de un movimiento a la esquina libre, abriendo otro ángulo.",
    ],
    mistake: [
      "Running through the centre and blocking the next pass. Move around the outside edge of the triangle.",
      "Correr por el centro y bloquear el siguiente pase. Muévete por el borde exterior del triángulo.",
    ],
  },
  {
    ...defaults,
    id: "pass-carry-release",
    name: ["Carry to draw, release to support", "Conduce para atraer y juega al apoyo"],
    gear: ["partner", "markers"],
    source: passing,
    distinction:
      "Changes from carrying to passing when a support player's movement opens a lane.",
    cue: [
      "Carry with your eyes up, release when it opens.",
      "Conduce mirando y pasa cuando se abra.",
    ],
    steps: [
      [
        "Place a flat marker in the middle of a wide lane. Start with the ball a few steps before it; your partner waits beyond it on one side.",
        "Coloca una marca plana en medio de un carril ancho. Empieza con balón unos pasos antes; el compañero espera detrás y a un lado.",
      ],
      [
        "Carry toward the marker while your partner moves sideways to offer support. Scan for the passing lane around the marker.",
        "Conduce hacia la marca mientras el compañero se mueve de lado para ofrecer apoyo. Busca el carril de pase alrededor de la marca.",
      ],
      [
        "Take a setup touch out of your feet and pass to the moving support before reaching the marker. Follow to receive a return and swap roles.",
        "Da un toque para sacar el balón de los pies y pasa al apoyo móvil antes de llegar a la marca. Avanza para recibir una devolución y cambia los roles.",
      ],
    ],
    tip: [
      "A static marker rehearses a blocked route; this practice develops support recognition, not a full defender duel.",
      "Una marca quieta representa una ruta bloqueada; aquí se practica reconocer el apoyo, no un duelo completo.",
    ],
    tasks: [
      [
        "The partner offers a fixed side; walk forward, stop and pass around the marker.",
        "El compañero ofrece un lado fijo; avanza caminando, detente y pasa junto a la marca.",
      ],
      [
        "The partner moves into a side lane during your carry; release without stopping the ball first.",
        "El compañero se mueve a un carril lateral durante la conducción; pasa sin detener antes el balón.",
      ],
      [
        "The partner can switch sides once before you reach the marker; keep control and adjust the setup touch toward the available lane.",
        "El compañero puede cambiar de lado una vez antes de llegar a la marca; conserva el control y ajusta el toque hacia el carril disponible.",
      ],
    ],
    watch: [
      "You see the support move and pass before the marker closes the direct route.",
      "Ves moverse al apoyo y pasas antes de que la marca cierre la ruta directa.",
    ],
    mistake: [
      "Dribbling into the marker while watching the ball. Lift your eyes between touches and release earlier.",
      "Conducir hasta la marca mirando el balón. Levanta la mirada entre toques y pasa antes.",
    ],
  },
  {
    ...defaults,
    id: "pass-ground-cutback",
    name: ["Deliver a ground cutback", "Envía un pase atrás raso"],
    gear: ["partner", "markers"],
    source: crossing,
    distinction:
      "The passer arrives wide and near the end line then changes delivery backward to a late receiver; it trains the assist rather than the finish.",
    cue: [
      "Reach the wide space, look back, deliver.",
      "Llega por fuera, mira atrás y pasa.",
    ],
    steps: [
      [
        "Mark a wide carrying lane six steps long. The partner waits centrally and several steps behind its far end, outside the carrying route.",
        "Marca un carril exterior de seis pasos. El compañero espera en el centro y varios pasos por detrás del extremo lejano, fuera de la ruta de conducción.",
      ],
      [
        "Carry toward the end of the wide lane, slow and look back inside. Use an inside-foot ground pass diagonally backward to the partner.",
        "Conduce al final del carril exterior, frena y mira atrás hacia dentro. Usa un pase raso de interior en diagonal hacia atrás al compañero.",
      ],
      [
        "The partner controls rather than shoots and returns the ball. Swap roles and later mirror the setup on the other side.",
        "El compañero controla sin tirar y devuelve el balón. Cambia los roles y después monta el ejercicio al otro lado.",
      ],
    ],
    tip: [
      "Look before delivery; a cutback should reach an arriving player rather than the end line.",
      "Mira antes del envío; el pase atrás debe llegar a quien aparece, no a la línea final.",
    ],
    tasks: [
      [
        "Start still at the wide lane's end, face the partner and deliver the backward diagonal pass.",
        "Empieza parado al final del carril exterior, mira al compañero y pasa en diagonal hacia atrás.",
      ],
      [
        "Carry the lane at an easy jog, slow down and deliver to the stationary partner.",
        "Conduce por el carril al trote suave, frena y pasa al compañero quieto.",
      ],
      [
        "The partner starts farther back and steps into the receiving area as you look up; time the cutback to meet their arrival.",
        "El compañero empieza más atrás y entra en la zona receptora cuando miras; coordina el pase atrás con su llegada.",
      ],
    ],
    watch: [
      "The ball travels backward from the wide lane and reaches the partner's receiving stride.",
      "El balón viaja hacia atrás desde el carril exterior y llega al paso de recepción del compañero.",
    ],
    mistake: [
      "Delivering across the partner's front before checking them. Slow at the end and look back inside first.",
      "Enviar por delante del compañero sin mirarlo. Frena al final y mira primero hacia atrás y dentro.",
    ],
  },
  {
    ...defaults,
    id: "pass-let-run-return",
    name: ["Let the pass run into space", "Deja correr el pase al espacio"],
    gear: ["partner", "markers"],
    source: circuit,
    distinction:
      "Uses a deliberate non-contact reception to turn into a free lane before returning possession.",
    cue: [
      "Check the space, let it run, turn with it.",
      "Comprueba el espacio, déjalo correr y gira.",
    ],
    steps: [
      [
        "Mark a wide receiving gate with clear space behind it. Your partner stands four steps in front; you stand just to one side of the gate.",
        "Marca una puerta receptora ancha con espacio detrás. El compañero se coloca cuatro pasos delante; tú, justo a un lado de la puerta.",
      ],
      [
        "Check behind and ask for a gentle pass through the gate. Open your body and let the ball travel past your front foot without touching it.",
        "Mira detrás y pide un pase suave por la puerta. Abre el cuerpo y deja que el balón pase junto al pie adelantado sin tocarlo.",
      ],
      [
        "Turn and collect beyond the gate, then pass back to the server. Only let it run when the space behind is clear.",
        "Gira y recoge tras la puerta, luego devuelve al pasador. Deja correr solo si hay espacio libre detrás.",
      ],
    ],
    tip: [
      "The ball passes beside you; there is no need to spread your legs or leap over it.",
      "El balón pasa a tu lado; no hace falta abrir mucho las piernas ni saltarlo.",
    ],
    tasks: [
      [
        "Let a very slow pass run one step past you, turn, stop it and return.",
        "Deja que un pase muy lento avance un paso a tu lado, gira, detenlo y devuelve.",
      ],
      [
        "Turn as the ball passes and collect it in stride before returning along the ground.",
        "Gira al pasar el balón y recógelo en movimiento antes de devolver raso.",
      ],
      [
        "The server announces either open space or pressure before feeding: let it run only for open space; otherwise receive safely in front and return.",
        "El pasador avisa espacio libre o presión antes de enviar: deja correr solo con espacio; si no, recibe seguro delante y devuelve.",
      ],
    ],
    watch: [
      "You check behind before choosing to leave the pass untouched and turn after it.",
      "Miras detrás antes de decidir no tocar el pase y girar para seguirlo.",
    ],
    mistake: [
      "Letting every pass run automatically. Use a front-foot stop whenever the space is unclear.",
      "Dejar correr todos los pases automáticamente. Detén delante si no está claro el espacio.",
    ],
  },
  {
    ...defaults,
    id: "pass-reverse-angle",
    name: ["Reverse-angle return pass", "Devolución al ángulo contrario"],
    gear: ["partner", "markers"],
    source: passing,
    distinction:
      "The server relocates across the receiving line, forcing the receiver to reverse the delivery angle instead of returning along the incoming lane.",
    cue: [
      "Find the new angle before the return.",
      "Busca el nuevo ángulo antes de devolver.",
    ],
    steps: [
      [
        "Mark two server spots five steps apart and a receiving spot several steps in front of their midpoint. The server starts on one side with the ball.",
        "Marca dos puestos de pasador a cinco pasos y uno receptor varios pasos delante de su punto medio. El pasador empieza a un lado con el balón.",
      ],
      [
        "The server passes to the receiver and moves outside the ball's route toward the other server spot. The receiver cushions across and looks for the new target.",
        "El pasador envía al receptor y se mueve fuera de la trayectoria hacia el otro puesto. El receptor amortigua cruzando el cuerpo y busca el nuevo objetivo.",
      ],
      [
        "Return diagonally toward the new spot once the server is ready, then repeat in reverse. Change roles after the round.",
        "Devuelve en diagonal al nuevo puesto cuando el pasador esté listo y repite al contrario. Cambia los roles tras la ronda.",
      ],
    ],
    tip: [
      "The receiver may hold the ball until the server completes the move; placement matters more than rapid returns.",
      "El receptor puede conservar hasta que termine el movimiento del pasador; importa más colocar que devolver rápido.",
    ],
    tasks: [
      [
        "The server walks across while the receiver stops the ball and turns to face the new spot.",
        "El pasador cruza caminando mientras el receptor detiene el balón y gira hacia el nuevo puesto.",
      ],
      [
        "Use a first touch across the body so the second touch can find the new diagonal.",
        "Usa un primer toque cruzado para que el segundo encuentre la nueva diagonal.",
      ],
      [
        "The server may stay or switch after passing; the receiver scans and chooses the correct return angle from the actual movement.",
        "El pasador puede quedarse o cambiar tras pasar; el receptor mira y elige el ángulo real según el movimiento.",
      ],
    ],
    watch: [
      "Your first touch creates an angle to the server's new position, rather than the old passing lane.",
      "El primer toque abre un ángulo hacia la nueva posición del pasador, en vez del carril anterior.",
    ],
    mistake: [
      "Returning automatically to the starting spot. Look up after your first touch and locate the server again.",
      "Devolver automáticamente al puesto inicial. Mira después del primer toque y vuelve a localizar al pasador.",
    ],
  },
];
