import type { Drill, Goal } from "../domain/model";

// Original, modest practice adaptations informed by the linked resources below.
// These are not published source routines, certified coaching, or fitness assessments.
const es: Record<string, string> = {};
const copy = (en: string, translated: string) => {
  es[en] = translated;
  return en;
};
const sources = {
  finishing: {
    publisher: "FIFA Training Centre",
    title: "Offering to receive and score",
    url: "https://www.fifatrainingcentre.com/en/practice/talent-coach-programme/create-and-finish/finishing-offering-to-receive-and-score.php",
  },
  defending: {
    publisher: "FIFA Training Centre",
    title: "Defending in 1v1: Orientating attackers away from goal",
    url: "https://www.fifatrainingcentre.com/en/practice/talent-coach-programme/deny-and-protect/defending-in-1v1-orientating-attackers-away-from-goal.php",
  },
  fitness: {
    publisher: "The Football Association",
    title: "Soccercise exercises",
    url: "https://www.thefa.com/-/media/files/pdf/womens/soccercise-exercises.ashx?la=en",
  },
};
type Definition = Omit<Drill, "variants" | "version" | "difficulty"> & {
  skill: Goal;
  tasks: [string, string, string];
  counts: [number, number, number];
  unit: [string, string];
  work: number;
  rest: number;
  source: keyof typeof sources;
  reviewedOn?: string;
  watch: string;
  mistake: string;
};
const definitions: Definition[] = [
  {
    id: "finish-set-place",
    name: copy("Set and place a finish", "Prepara y coloca el remate"),
    skill: "Finishing",
    gear: ["markers"],
    space: "Open space",
    level: "New to training",
    cue: copy("Set beside the ball. Aim low.", "Colócate junto al balón. Apunta bajo."),
    steps: [
      copy(
        "Place two flat markers a big step apart in front of a safe goal or backstop, with a clear shooting lane and room to collect beyond the target.",
        "Coloca dos marcas planas separadas un paso largo delante de una portería o un fondo seguro, con un carril de tiro despejado y espacio para recoger el balón detrás del objetivo.",
      ),
      copy(
        "Start a few walking steps away with a stationary ball. Place your standing foot beside it and use the inside of your other foot to strike a gentle low finish through the target.",
        "Empieza a unos pasos caminando con el balón parado. Coloca el pie de apoyo junto a él y usa el interior del otro pie para rematar suave y raso entre las marcas.",
      ),
      copy(
        "Wait until the ball stops, walk to collect it and reset. Check the lane before every attempt; never shoot toward people, roads or fragile objects.",
        "Espera a que el balón se pare, camina para recogerlo y vuelve a colocarte. Comprueba el carril antes de cada intento; nunca tires hacia personas, carreteras ni objetos frágiles.",
      ),
    ],
    tip: copy(
      "Use placement, not power. Markers alone do not make an unsafe shooting area suitable.",
      "Busca colocación, sin potencia. Las marcas por sí solas no convierten una zona insegura en un lugar apto para tirar.",
    ),
    tasks: [
      copy(
        "Keep the ball still before each finish and use your comfortable foot; pause to find the middle of the target.",
        "Mantén el balón parado antes de cada remate y usa tu pie más cómodo; haz una pausa para localizar el centro del objetivo.",
      ),
      copy(
        "Alternate the finishing foot after each collection, keeping the same short distance and gentle strike.",
        "Alterna el pie de remate después de recoger el balón, manteniendo la misma distancia corta y el golpeo suave.",
      ),
      copy(
        "Take one small sideways setup touch before the low finish. Keep the target wide and the strike gentle.",
        "Da un pequeño toque lateral de preparación antes del remate raso. Mantén el objetivo ancho y el golpeo suave.",
      ),
    ],
    counts: [2, 3, 4],
    unit: ["placed finishes", "remates colocados"],
    work: 30,
    rest: 20,
    source: "finishing",
    watch: copy(
      "Aim the low finish between the markers while your standing foot stays beside the ball.",
      "Dirige el remate raso entre las marcas con el pie de apoyo junto al balón.",
    ),
    mistake: copy(
      "Adding power when accuracy slips. Shorten the distance and use a gentler strike.",
      "Añadir potencia cuando falla la precisión. Acorta la distancia y golpea más suave.",
    ),
  },
  {
    id: "finish-touch-wall",
    name: copy(
      "Touch and finish to a wall target",
      "Control y remate a un objetivo en pared",
    ),
    skill: "Finishing",
    gear: ["wall"],
    space: "Open space",
    level: "Some experience",
    cue: copy(
      "First touch to the side, finish low.",
      "Primer toque al lado, remate raso.",
    ),
    steps: [
      copy(
        "Use a permitted, sturdy wall in an open area with a clear rebound lane. Choose a low spot as your target and stand a few walking steps away.",
        "Usa una pared resistente y permitida en una zona amplia con el carril de rebote despejado. Elige un punto bajo como objetivo y sitúate a unos pasos caminando.",
      ),
      copy(
        "Roll the ball gently ahead yourself. Guide it sideways with one touch, then strike a controlled low finish toward the target with the inside of your foot.",
        "Haz rodar el balón suavemente hacia delante. Oriéntalo de lado con un toque y remata raso y con control hacia el objetivo con el interior del pie.",
      ),
      copy(
        "Stay ready for the rebound, stop it with your foot and reset. This is a solo self-feed; do not chase a fast return or shoot while anyone is in the lane.",
        "Prepárate para el rebote, detén el balón con el pie y vuelve a colocarte. Te pasas el balón a ti mismo; no persigas un rebote rápido ni tires con alguien en el carril.",
      ),
    ],
    tip: copy(
      "Keep the finish soft enough to stop the rebound comfortably. Use another drill if the wall or runout is unsuitable.",
      "Remata lo bastante suave para detener el rebote con comodidad. Elige otro ejercicio si la pared o el espacio de salida no son adecuados.",
    ),
    tasks: [
      copy(
        "Stop after the sideways touch before the finish, then stop the wall return and reset.",
        "Detente tras el toque lateral antes del remate, después frena el rebote de la pared y vuelve a colocarte.",
      ),
      copy(
        "Link the sideways touch and low finish without the extra stop; alternate the setup side.",
        "Enlaza el toque lateral y el remate raso sin la parada adicional; alterna el lado de preparación.",
      ),
      copy(
        "Look at the low target before your self-feed, then touch and finish with either foot at the same gentle pace.",
        "Mira el objetivo bajo antes de pasarte el balón y después controla y remata con cualquiera de los pies al mismo ritmo suave.",
      ),
    ],
    counts: [2, 3, 4],
    unit: ["touch-and-finish sequences", "secuencias de control y remate"],
    work: 30,
    rest: 20,
    source: "finishing",
    watch: copy(
      "Your first touch leaves space beside the ball for a balanced low strike.",
      "Tu primer toque deja espacio junto al balón para un remate raso y equilibrado.",
    ),
    mistake: copy(
      "Finishing before the setup touch is controlled. Restore the pause and soften the feed.",
      "Rematar antes de controlar el toque de preparación. Recupera la pausa y suaviza el pase.",
    ),
  },
  {
    id: "defend-jockey",
    name: copy("Jockey and recover", "Pasos defensivos y recuperación"),
    skill: "Defending",
    gear: [],
    space: "Small space",
    level: "New to training",
    cue: copy(
      "Stay side-on. Move in short steps.",
      "Ponte de lado. Muévete con pasos cortos.",
    ),
    steps: [
      copy(
        "Clear a level area for a few short steps in each direction. Leave the ball safely outside your footwork area.",
        "Despeja una zona plana para dar unos pasos cortos en cada dirección. Deja el balón fuera de la zona de pasos.",
      ),
      copy(
        "Face an imaginary attacker with one foot slightly ahead, knees soft and body balanced. Take short diagonal steps backward without crossing your feet.",
        "Mira a un atacante imaginario con un pie ligeramente adelantado, rodillas flexibles y cuerpo equilibrado. Da pasos diagonales cortos hacia atrás sin cruzar los pies.",
      ),
      copy(
        "Stop in balance, walk forward to reset and switch the leading foot. This solo pattern practices positioning without tackles or contact.",
        "Detente en equilibrio, camina hacia delante para reiniciar y cambia el pie adelantado. Este patrón individual practica la posición sin entradas ni contacto.",
      ),
    ],
    tip: copy(
      "Keep looking ahead. Shorten the steps if you need to check your balance or the space behind you.",
      "Sigue mirando al frente. Acorta los pasos si necesitas comprobar tu equilibrio o el espacio detrás de ti.",
    ),
    tasks: [
      copy(
        "Make one short diagonal retreat, settle your stance, then walk back to the start.",
        "Da un paso diagonal corto hacia atrás, estabiliza la postura y camina al inicio.",
      ),
      copy(
        "Link a short retreat to each side before resetting; keep the same side-on stance.",
        "Enlaza un retroceso corto a cada lado antes de reiniciar; mantén la misma postura lateral.",
      ),
      copy(
        "Choose a left or right retreat before starting, link the steps and hold your position before recovering.",
        "Elige un retroceso a izquierda o derecha antes de empezar, enlaza los pasos y mantén la posición antes de recuperar.",
      ),
    ],
    counts: [2, 3, 4],
    unit: ["balanced retreat sequences", "secuencias de retroceso en equilibrio"],
    work: 20,
    rest: 20,
    source: "defending",
    watch: copy(
      "Your feet stay apart and uncrossed as you retreat diagonally.",
      "Los pies se mantienen separados y sin cruzarse al retroceder en diagonal.",
    ),
    mistake: copy(
      "Taking long backward strides. Reset and use shorter steps within your clear area.",
      "Dar zancadas largas hacia atrás. Reinicia y usa pasos más cortos dentro de la zona despejada.",
    ),
  },
  {
    id: "defend-close-set",
    name: copy("Close down and set", "Acércate y fija la postura"),
    skill: "Defending",
    gear: [],
    space: "Open space",
    level: "Some experience",
    cue: copy(
      "Approach, slow down, stay balanced.",
      "Acércate, frena y mantén el equilibrio.",
    ),
    steps: [
      copy(
        "Put a stationary ball in a clear open area and start a few walking steps away. Leave room to slow down before reaching it.",
        "Coloca un balón parado en una zona amplia despejada y empieza a unos pasos caminando. Deja espacio para frenar antes de llegar a él.",
      ),
      copy(
        "Walk toward the ball as an imaginary attacker. Shorten your final steps and settle side-on at least a big step away; leave the ball untouched.",
        "Camina hacia el balón como si fuera un atacante imaginario. Acorta los últimos pasos y colócate de lado al menos a un paso largo; no toques el balón.",
      ),
      copy(
        "Hold your balanced stance, then walk back and approach from the other side. Never lunge, tackle or slide toward the ball.",
        "Mantén la postura en equilibrio, luego camina hacia atrás y acércate desde el otro lado. Nunca te lances, hagas una entrada ni te deslices hacia el balón.",
      ),
    ],
    tip: copy(
      "Practice slowing down before the attacker. This solo rehearsal does not simulate a live opponent's decisions.",
      "Practica frenar antes del atacante. Este ensayo individual no simula las decisiones de un rival real.",
    ),
    tasks: [
      copy(
        "Walk in straight, stop a big step away and hold a side-on stance before resetting.",
        "Camina en línea recta, detente a un paso largo y mantén la postura lateral antes de reiniciar.",
      ),
      copy(
        "Alternate a left and right approach angle, shortening the final steps before you set.",
        "Alterna un ángulo de llegada por la izquierda y la derecha, acortando los últimos pasos antes de fijar la postura.",
      ),
      copy(
        "After setting your stance, add one short diagonal retreat, then walk back to reset.",
        "Tras fijar la postura, añade un retroceso diagonal corto y camina al inicio para reiniciar.",
      ),
    ],
    counts: [2, 3, 4],
    unit: ["controlled approaches", "aproximaciones controladas"],
    work: 30,
    rest: 20,
    source: "defending",
    watch: copy(
      "Your final approach steps shorten before you settle away from the ball.",
      "Los últimos pasos se acortan antes de fijar la postura lejos del balón.",
    ),
    mistake: copy(
      "Arriving too close to stop in balance. Start slower and set farther from the ball.",
      "Llegar demasiado cerca para frenar en equilibrio. Empieza más despacio y fija la postura más lejos del balón.",
    ),
  },
  {
    id: "quick-step-set",
    name: copy("Quick steps and set", "Pasos rápidos y parada"),
    skill: "Quickness",
    gear: [],
    space: "Small space",
    level: "New to training",
    cue: copy("Short steps, quiet stop.", "Pasos cortos, parada suave."),
    steps: [
      copy(
        "Stand in a clear level patch with room for short side steps. Put the ball outside the stepping area.",
        "Ponte en una zona plana despejada con espacio para pasos laterales cortos. Deja el balón fuera de la zona de pasos.",
      ),
      copy(
        "Take two light steps to one side, settle both feet under you and pause in balance. Return with two steps in the other direction.",
        "Da dos pasos ligeros hacia un lado, coloca ambos pies bajo el cuerpo y haz una pausa en equilibrio. Vuelve con dos pasos en la otra dirección.",
      ),
      copy(
        "Keep your knees soft and your feet from crossing. Choose a comfortable rhythm; increase coordination before speed.",
        "Mantén las rodillas flexibles y evita cruzar los pies. Elige un ritmo cómodo; mejora la coordinación antes que la velocidad.",
      ),
    ],
    tip: copy(
      "This is planned footwork, not a reaction-time test. Stop if the surface feels slippery.",
      "Son pasos planificados, no una prueba de reacción. Detente si la superficie resbala.",
    ),
    tasks: [
      copy(
        "Pause after each pair of side steps and settle your stance before returning.",
        "Haz una pausa después de cada par de pasos laterales y estabiliza la postura antes de volver.",
      ),
      copy(
        "Link the outward and returning steps, then pause with both feet settled.",
        "Enlaza los pasos de ida y vuelta y después haz una pausa con ambos pies firmes.",
      ),
      copy(
        "Choose the first direction before starting and change that choice each sequence while retaining the balanced stop.",
        "Elige la primera dirección antes de empezar y cámbiala en cada secuencia manteniendo la parada en equilibrio.",
      ),
    ],
    counts: [3, 4, 5],
    unit: ["side-step sequences", "secuencias de pasos laterales"],
    work: 20,
    rest: 20,
    source: "fitness",
    watch: copy(
      "Both feet settle beneath you before you change direction.",
      "Ambos pies se colocan bajo el cuerpo antes de cambiar de dirección.",
    ),
    mistake: copy(
      "Crossing your feet to move faster. Shorten the steps and rebuild the rhythm slowly.",
      "Cruzar los pies para ir más rápido. Acorta los pasos y recupera el ritmo despacio.",
    ),
  },
  {
    id: "quick-ball-step",
    name: copy("Ball step-around footwork", "Pasos alrededor del balón"),
    skill: "Quickness",
    gear: [],
    space: "Small space",
    level: "Some experience",
    cue: copy(
      "Step around it. Keep it still.",
      "Pasa alrededor. Mantén el balón quieto.",
    ),
    steps: [
      copy(
        "Set the ball on a level non-slip surface with clear space all around. Stand behind it with both feet on the ground.",
        "Coloca el balón en una superficie plana que no resbale con espacio despejado alrededor. Ponte detrás con ambos pies en el suelo.",
      ),
      copy(
        "Step one foot around the front of the ball and place it beside the other foot. Reset, then lead with the other foot without touching the ball.",
        "Pasa un pie alrededor de la parte delantera del balón y colócalo junto al otro pie. Reinicia y después empieza con el otro pie sin tocar el balón.",
      ),
      copy(
        "Keep the movement small and controlled. Walk away and reset if you clip the ball; never jump over or stand on it.",
        "Mantén el movimiento corto y controlado. Aléjate caminando y reinicia si rozas el balón; nunca saltes por encima ni te subas a él.",
      ),
    ],
    tip: copy(
      "Keep a steady rhythm with room around the ball. The goal is organized footwork, not maximum speed.",
      "Mantén un ritmo constante con espacio alrededor del balón. Busca pasos coordinados, sin velocidad máxima.",
    ),
    tasks: [
      copy(
        "Complete one step-around, pause with both feet grounded and reset before switching feet.",
        "Completa un paso alrededor, haz una pausa con ambos pies en el suelo y reinicia antes de cambiar de pie.",
      ),
      copy(
        "Alternate the leading foot with a balanced pause after each step-around.",
        "Alterna el pie que empieza con una pausa en equilibrio después de cada paso alrededor.",
      ),
      copy(
        "Link a step-around on each side before pausing; keep the ball stationary throughout.",
        "Enlaza un paso alrededor a cada lado antes de hacer una pausa; mantén el balón parado todo el tiempo.",
      ),
    ],
    counts: [3, 4, 5],
    unit: ["grounded step-arounds", "pasos alrededor sin saltar"],
    work: 20,
    rest: 20,
    source: "fitness",
    watch: copy(
      "The ball stays still while you place each foot securely beside it.",
      "El balón permanece quieto mientras apoyas cada pie con firmeza junto a él.",
    ),
    mistake: copy(
      "Rushing the foot across the ball. Make a wider, slower path and reset your stance.",
      "Pasar el pie por encima del balón con prisa. Amplía el recorrido, baja el ritmo y vuelve a colocarte.",
    ),
  },
  {
    id: "stamina-touch-interval",
    name: copy("Steady touch intervals", "Intervalos de toques constantes"),
    skill: "Stamina",
    gear: [],
    space: "Small space",
    level: "New to training",
    cue: copy(
      "Keep a comfortable rhythm, then rest.",
      "Mantén un ritmo cómodo y después descansa.",
    ),
    steps: [
      copy(
        "Stand with the ball between your feet in a clear level area. Start with easy inside touches and relaxed shoulders.",
        "Ponte con el balón entre los pies en una zona plana despejada. Empieza con toques fáciles con el interior y hombros relajados.",
      ),
      copy(
        "Alternate gentle inside touches at a comfortable, steady rhythm. Use the planned rest between short work rounds; do not race the count.",
        "Alterna toques suaves con el interior a un ritmo cómodo y constante. Usa el descanso previsto entre rondas cortas; no persigas la cuenta.",
      ),
      copy(
        "Stop the ball and rest sooner if the rhythm or control slips. Keep the pace easy enough to speak comfortably.",
        "Detén el balón y descansa antes si pierdes el ritmo o el control. Mantén un ritmo que te permita hablar con comodidad.",
      ),
    ],
    tip: copy(
      "A short conditioning block is practice, not a measure of match endurance. Rest longer whenever you need.",
      "Un bloque corto de acondicionamiento es práctica, no una medida de resistencia en un partido. Descansa más cuando lo necesites.",
    ),
    tasks: [
      copy(
        "Make a short group of touches, stop the ball and settle before continuing within the work round.",
        "Da un grupo corto de toques, detén el balón y estabilízate antes de continuar dentro de la ronda de práctica.",
      ),
      copy(
        "Keep the same comfortable touch rhythm for a longer continuous stretch, pausing whenever control slips.",
        "Mantén el mismo ritmo cómodo de toques durante un tramo continuo más largo, haciendo pausas cuando pierdas el control.",
      ),
      copy(
        "Add a brief look ahead between groups of touches while keeping the same easy pace and planned rest.",
        "Añade una mirada breve al frente entre grupos de toques manteniendo el mismo ritmo fácil y el descanso previsto.",
      ),
    ],
    counts: [12, 16, 20],
    unit: ["comfortable inside touches", "toques cómodos con el interior"],
    work: 30,
    rest: 20,
    source: "fitness",
    watch: copy(
      "You can keep the touch rhythm comfortable without chasing the ball.",
      "Puedes mantener un ritmo cómodo de toques sin perseguir el balón.",
    ),
    mistake: copy(
      "Skipping rest to reach a touch count. Stop on time and take the full rest or longer.",
      "Saltarte el descanso para llegar a una cuenta. Detente a tiempo y descansa todo el intervalo o más.",
    ),
  },
  {
    id: "stamina-carry-return",
    name: copy(
      "Easy carry and return intervals",
      "Intervalos de conducción suave y vuelta",
    ),
    skill: "Stamina",
    gear: [],
    space: "Open space",
    level: "Some experience",
    cue: copy(
      "Carry comfortably, turn slowly, recover.",
      "Conduce con comodidad, gira despacio y recupera.",
    ),
    steps: [
      copy(
        "Choose a clear lane in an open level area, with room to slow down and turn at each end. Check the lane before starting.",
        "Elige un carril despejado en una zona amplia y plana, con espacio para frenar y girar en cada extremo. Comprueba el carril antes de empezar.",
      ),
      copy(
        "Carry the ball along the lane with close walking touches, slow to turn and return. Repeat at a steady comfortable pace during the work round.",
        "Conduce el balón por el carril con toques cortos caminando, frena para girar y vuelve. Repite a un ritmo constante y cómodo durante la ronda de práctica.",
      ),
      copy(
        "Stop the ball for the planned rest. Walk without the ball or stand comfortably; shorten the next carry if control or comfortable speech becomes difficult.",
        "Detén el balón para el descanso previsto. Camina sin él o ponte de pie con comodidad; acorta la siguiente conducción si cuesta controlar o hablar con comodidad.",
      ),
    ],
    tip: copy(
      "Use steady movement and full recovery. These starter intervals do not predict fitness or replace team conditioning.",
      "Usa movimiento constante y recuperación completa. Estos intervalos iniciales no predicen la forma física ni sustituyen el acondicionamiento del equipo.",
    ),
    tasks: [
      copy(
        "Carry out, stop before the turn, then walk back with the ball; keep the lane short.",
        "Conduce de ida, detente antes del giro y vuelve caminando con el balón; mantén el carril corto.",
      ),
      copy(
        "Join the outward and returning carries with a slow controlled turn at the same walking pace.",
        "Enlaza las conducciones de ida y vuelta con un giro lento y controlado al mismo ritmo de caminata.",
      ),
      copy(
        "Alternate the turning side on successive returns without lengthening the lane or increasing pace.",
        "Alterna el lado del giro en vueltas sucesivas sin alargar el carril ni aumentar el ritmo.",
      ),
    ],
    counts: [1, 2, 3],
    unit: ["easy out-and-back carries", "conducciones suaves de ida y vuelta"],
    work: 30,
    rest: 20,
    source: "fitness",
    watch: copy(
      "Your pace stays steady and the turn remains controlled before each return.",
      "Tu ritmo se mantiene constante y el giro sigue controlado antes de cada vuelta.",
    ),
    mistake: copy(
      "Accelerating to fit in another return. Shorten the lane and take the planned rest.",
      "Acelerar para completar otra vuelta. Acorta el carril y usa el descanso previsto.",
    ),
  },
  {
    id: "finish-setup-rehearsal",
    name: copy("Finishing setup rehearsal", "Ensayo de preparación del remate"),
    skill: "Finishing",
    gear: [],
    space: "Small space",
    level: "New to training",
    cue: copy(
      "Set beside the ball. Rehearse without shooting.",
      "Colócate junto al balón. Ensaya sin tirar.",
    ),
    steps: [
      copy(
        "Clear a level, non-slip area for one small step around a stationary ball, away from people and fragile objects. No wall, markers, partner or goal is needed.",
        "Despeja una zona plana y antideslizante para dar un paso corto alrededor de un balón parado, lejos de personas y objetos frágiles. No necesitas pared, marcas, compañero ni portería.",
      ),
      copy(
        "Choose an imaginary finishing direction. Place your standing foot beside the ball, soften your knee and turn your hips so you could place an inside-foot finish in that direction.",
        "Elige una dirección imaginaria de remate. Coloca el pie de apoyo junto al balón, flexiona ligeramente la rodilla y gira la cadera como si fueras a colocar un remate con el interior en esa dirección.",
      ),
      copy(
        "Make a short, slow shooting shape with your other foot, stopping before contact. Keep the ball still, regain balance with both feet on the ground and reset. Do not kick or shoot in this drill.",
        "Haz un gesto corto y lento de remate con el otro pie y detente antes de tocar el balón. Déjalo quieto, recupera el equilibrio con ambos pies en el suelo y reinicia. No golpees ni tires en este ejercicio.",
      ),
    ],
    tip: copy(
      "This rehearses the setup for finishing; it does not train shot power or measure shooting accuracy. Keep every movement within one step and save actual shots for a suitable open shooting area.",
      "Ensayas la preparación del remate; no entrenas la potencia ni mides la precisión del tiro. Mantén cada movimiento dentro de un paso y reserva los tiros para una zona amplia y adecuada.",
    ),
    tasks: [
      copy(
        "Use your comfortable side. Pause beside the still ball before each short rehearsal and put both feet down to reset.",
        "Usa tu lado más cómodo. Haz una pausa junto al balón parado antes de cada ensayo corto y apoya ambos pies para reiniciar.",
      ),
      copy(
        "Alternate the standing and finishing foot after each reset, keeping the same slow, short swing without contact.",
        "Alterna el pie de apoyo y el de remate tras cada reinicio, manteniendo el mismo gesto lento y corto sin contacto.",
      ),
      copy(
        "Give the ball one gentle sideways setup touch of less than a foot length, stop it, then place your standing foot and rehearse without contact. Alternate sides; keep the same slow pace.",
        "Da un toque lateral suave de preparación de menos de la longitud de un pie, para el balón, coloca el apoyo y ensaya sin contacto. Alterna los lados y mantén el mismo ritmo lento.",
      ),
    ],
    counts: [2, 3, 4],
    unit: ["finishing setup rehearsals", "ensayos de preparación del remate"],
    work: 20,
    rest: 20,
    source: "finishing",
    reviewedOn: "2026-12-12",
    watch: copy(
      "Your standing foot settles beside the ball and the short shooting shape stops before contact, with your body balanced.",
      "El pie de apoyo queda junto al balón y el gesto corto de remate se detiene antes del contacto, con el cuerpo en equilibrio.",
    ),
    mistake: copy(
      "Swinging harder or kicking the ball. Shorten the movement, reset beside the still ball and rehearse slowly without contact.",
      "Aumentar el gesto o golpear el balón. Acorta el movimiento, vuelve a colocarte junto al balón parado y ensaya despacio sin contacto.",
    ),
  },
];

export const focusDrills: Drill[] = definitions.map(
  ({
    tasks,
    counts,
    unit,
    work,
    rest,
    source,
    reviewedOn,
    watch,
    mistake,
    ...drill
  }) => ({
    ...drill,
    version: 4,
    difficulty: 1,
    variants: ([1, 2, 3] as const).map((difficulty, i) => ({
      difficulty,
      label: ["Easier", "Build", "Harder"][i],
      target: copy(
        `${counts[i]} ${unit[0]} per ${work}-second work round. Rest ${rest} seconds after each round. Slow down or rest sooner whenever control slips.`,
        `${counts[i]} ${unit[1]} por ronda de ${work} segundos de práctica. Descansa ${rest} segundos después de cada ronda. Baja el ritmo o descansa antes si pierdes el control.`,
      ),
      cue: drill.cue,
      steps: [
        ...drill.steps,
        copy(
          `Practice for up to ${work} seconds, then rest for ${rest} seconds. Reset as the movement needs; the block timer includes rests.`,
          `Practica hasta ${work} segundos y después descansa ${rest} segundos. Vuelve a colocarte cuando lo requiera el movimiento; el temporizador del bloque incluye los descansos.`,
        ),
        tasks[i],
      ],
      tip: drill.tip,
    })),
  }),
);
const instructionText = new Set(definitions.flatMap((d) => [d.watch, d.mistake]));
export const focusDrillContentEs: Readonly<Record<string, string>> = Object.fromEntries(
  Object.entries(es).filter(([key]) => !instructionText.has(key)),
);
export const focusDrillInstructionsEs = Object.fromEntries(
  definitions.map((d) => [d.id, { watch: es[d.watch], mistake: es[d.mistake] }]),
);
export const focusDrillInstructions = Object.fromEntries(
  definitions.map((d) => [d.id, { watch: d.watch, mistake: d.mistake }]),
);
export const focusDrillNames = Object.fromEntries(
  focusDrills.map((d) => [d.id, { en: d.name, es: es[d.name] }]),
);
/** Research references only: no film, photo, endorsement or full-routine verification implied. */
export const focusDrillReferences = Object.fromEntries(
  definitions.map((d) => [
    d.id,
    {
      ...sources[d.source],
      reviewedOn: d.reviewedOn ?? "2026-11-22",
      adaptation:
        d.id === "finish-setup-rehearsal"
          ? "Original solo adaptation of finishing preparation only; no shot is taken. Setup, work/rest, counts and progression authored by the app."
          : "Original solo adaptation; work/rest, counts and progression authored by the app.",
      video: "unavailable" as const,
      photograph: "unavailable" as const,
    },
  ]),
);
