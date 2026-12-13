import { drills } from "../data/drills";
import type { Drill } from "../domain/model";
import { keeperDrills } from "../domain/training";
import { trainingPrograms } from "../domain/trainingProgram";
import type { Locale } from "./catalog";

type Instruction = { en: string; es: string };

/** Practice-only summaries audited against each drill's authored action steps. */
export const practiceDrillDescriptions = {
  "finish-setup-rehearsal": {
    en: "Plant beside the stationary ball and rehearse a short inside-foot shooting shape, stopping before contact and resetting your balance.",
    es: "Apoya el pie junto al balón parado y ensaya un gesto corto de remate con el interior, sin contacto y recuperando el equilibrio.",
  },
  sole: {
    en: "Roll the ball across your body with one sole, then stop it with the other foot and switch sides.",
    es: "Rueda el balón de un lado al otro con una planta, detenlo con el otro pie y cambia de lado.",
  },
  inside: {
    en: "Tap the ball back and forth between the insides of your feet, keeping it between your legs.",
    es: "Toca el balón de un lado al otro con el interior de ambos pies, manteniéndolo entre las piernas.",
  },
  gates: {
    en: "Dribble through a marker gate with both feet, then look up and change direction toward another open gate.",
    es: "Conduce el balón por una puerta de marcadores con ambos pies, levanta la mirada y cambia hacia otra puerta libre.",
  },
  turn: {
    en: "Pull the ball backward with your sole, then turn your body and follow it in the opposite direction.",
    es: "Arrastra el balón hacia atrás con la planta, gira el cuerpo y síguelo en la dirección contraria.",
  },
  wall: {
    en: "Pass to the wall with the inside of your foot, cushion the return and set up your next pass.",
    es: "Pasa contra la pared con el interior del pie, amortigua el rebote y prepara el siguiente pase.",
  },
  partner: {
    en: "Receive your partner’s pass, return it with the inside of your foot, then step sideways to offer a new angle.",
    es: "Recibe el pase de tu compañero, devuélvelo con el interior del pie y muévete de lado para ofrecer otro ángulo.",
  },
  weak: {
    en: "Move the ball with inside and outside touches of your weaker foot, then stop it under that foot’s sole.",
    es: "Mueve el balón con el interior y el exterior de tu pie menos hábil y detenlo con la planta de ese pie.",
  },
  push: {
    en: "Push the ball gently toward a clear spot with the inside of your foot, then walk after it and stop it.",
    es: "Empuja suavemente el balón hacia un espacio libre con el interior del pie, camina detrás y detenlo.",
  },
  "toe-taps": {
    en: "Lightly touch the top of the stationary ball with alternating soles, placing each foot back on the ground beside it.",
    es: "Toca suavemente la parte superior del balón quieto alternando las plantas y apoya cada pie de nuevo a su lado.",
  },
  "v-pull": {
    en: "Pull the ball back with your sole, then push it diagonally forward with the inside of the same foot.",
    es: "Arrastra el balón hacia atrás con la planta y empújalo en diagonal hacia delante con el interior del mismo pie.",
  },
  "l-turn": {
    en: "Pull the ball back with your sole, tap it sideways behind your standing leg, then turn to collect it.",
    es: "Arrastra el balón hacia atrás con la planta, tócalo de lado por detrás de la pierna de apoyo y gira para recogerlo.",
  },
  "inside-out": {
    en: "Move the ball sideways with the inside and then the outside of the same foot before switching feet.",
    es: "Mueve el balón de lado con el interior y después con el exterior del mismo pie antes de cambiar de pie.",
  },
  "foundation-stop": {
    en: "Tap the ball between the insides of your feet, then stop it under one sole and settle your stance.",
    es: "Toca el balón entre los interiores de ambos pies, detenlo bajo una planta y recupera tu posición.",
  },
  "receive-across": {
    en: "Roll the ball forward yourself, step alongside it and cushion it across your body with the far foot.",
    es: "Rueda tú mismo el balón hacia delante, colócate a su lado y amortígualo cruzando el cuerpo con el pie más alejado.",
  },
  "outside-cut": {
    en: "Use the outside of your foot to cut the ball into a new direction, then turn and follow it.",
    es: "Cambia la dirección del balón con el exterior del pie, gira y síguelo por el nuevo recorrido.",
  },
  "inside-cut": {
    en: "Plant one foot beside the ball, then use the inside of the other foot to cut it across your body.",
    es: "Apoya un pie junto al balón y usa el interior del otro para recortarlo cruzando el cuerpo.",
  },
  "step-over": {
    en: "Circle one foot around the ball from inside to outside, then push away with the outside of the other foot.",
    es: "Rodea el balón con un pie de dentro hacia fuera y sal con el exterior del otro pie.",
  },
  "shield-turn": {
    en: "Keep the ball beside the foot farthest from an imaginary defender, roll it away with your sole and turn after it.",
    es: "Mantén el balón junto al pie más alejado de un defensor imaginario, aléjalo con la planta y gira para seguirlo.",
  },
  "weak-roll": {
    en: "Use the sole of your weaker foot to roll the ball forward, sideways and backward, then reset your stance.",
    es: "Rueda el balón hacia delante, de lado y hacia atrás con la planta de tu pie menos hábil y recupera tu posición.",
  },
  "weak-v": {
    en: "Pull the ball back with your weaker sole, then push it diagonally forward with the inside of that same foot.",
    es: "Arrastra el balón hacia atrás con la planta del pie menos hábil y empújalo en diagonal hacia delante con su interior.",
  },
  "weak-cut": {
    en: "Carry the ball with your weaker foot, cut across with that foot’s inside and stop it under the same sole.",
    es: "Conduce con el pie menos hábil, recorta con su interior y detén el balón bajo la planta de ese mismo pie.",
  },
  "pass-brake": {
    en: "Pass the ball gently ahead, walk after it and stop it with the inside of the opposite foot.",
    es: "Pasa suavemente el balón hacia delante, camina detrás y detenlo con el interior del pie contrario.",
  },
  "pass-angle": {
    en: "Take a small touch out of your feet, pass toward a clear diagonal spot, then walk to collect the ball.",
    es: "Separa el balón de tus pies con un toque, pásalo hacia un espacio libre en diagonal y camina para recogerlo.",
  },
  "gate-pass": {
    en: "Aim a gentle ground pass between the gate’s markers, then walk through to collect the ball and reset.",
    es: "Dirige un pase suave por el suelo entre los marcadores de la puerta y camina para recoger el balón.",
  },
  "wall-open": {
    en: "Pass to the wall, receive the return across your body with the far foot and pass back with the other foot.",
    es: "Pasa a la pared, recibe cruzando el cuerpo con el pie más alejado y devuelve el pase con el otro.",
  },
  slalom: {
    en: "Weave the ball between the markers with small touches, turn at the end and return along the same route.",
    es: "Conduce el balón entre los marcadores con toques cortos, gira al final y vuelve por el mismo recorrido.",
  },
  "carry-scan": {
    en: "Dribble along the clear lane with close touches, lifting your eyes between touches to check the space ahead.",
    es: "Conduce por el carril libre con toques cortos y levanta la mirada entre toques para comprobar el espacio de delante.",
  },
  "partner-first": {
    en: "Receive your partner’s ground pass toward one side, return the ball and use the other side on the next reception.",
    es: "Recibe el pase raso de tu compañero hacia un lado, devuélvelo y recibe hacia el otro lado la próxima vez.",
  },
  "finish-set-place": {
    en: "Plant beside the ball and use the inside of your other foot to place a gentle low finish through the target.",
    es: "Apoya un pie junto al balón y usa el interior del otro para colocar un remate suave y raso entre los marcadores.",
  },
  "finish-touch-wall": {
    en: "Roll the ball ahead yourself, guide it sideways and finish low toward the wall target with the inside of your foot.",
    es: "Rueda tú mismo el balón hacia delante, oriéntalo de lado y remata raso al objetivo de la pared con el interior del pie.",
  },
  "defend-jockey": {
    en: "Face an imaginary attacker in a side-on stance, retreat with short diagonal steps and recover without crossing your feet.",
    es: "Colócate de lado ante un atacante imaginario, retrocede con pasos cortos en diagonal y recupera la posición sin cruzar los pies.",
  },
  "defend-close-set": {
    en: "Walk toward the stationary ball, shorten your final steps and stop side-on before reaching it, leaving the ball untouched.",
    es: "Camina hacia el balón quieto, acorta los últimos pasos y detente de lado antes de alcanzarlo, sin tocarlo.",
  },
  "quick-step-set": {
    en: "Side-step in one direction, settle both feet beneath you, then return the other way without crossing your feet.",
    es: "Desplázate de lado, apoya ambos pies bajo el cuerpo y vuelve en la otra dirección sin cruzarlos.",
  },
  "quick-ball-step": {
    en: "Step one foot around the front of the stationary ball, place it down and repeat with the other foot without touching it.",
    es: "Pasa un pie alrededor de la parte delantera del balón quieto, apóyalo y repite con el otro sin tocar el balón.",
  },
  "stamina-touch-interval": {
    en: "Pass the ball gently between the insides of your feet at an easy rhythm, stopping it whenever you need to reset.",
    es: "Pasa suavemente el balón entre los interiores de tus pies a un ritmo cómodo y detenlo cuando necesites recolocarte.",
  },
  "stamina-carry-return": {
    en: "Carry the ball along the lane with short walking touches, slow down at the end and turn to bring it back.",
    es: "Conduce por el carril con toques cortos caminando, reduce el ritmo al final y gira para volver con el balón.",
  },
  "receive-drop-cushion": {
    en: "Drop the ball onto your raised laces, lower your foot with the contact and settle the ball beneath a sole.",
    es: "Deja caer el balón sobre el empeine elevado, baja el pie al contacto y detén el balón bajo una planta.",
  },
  "receive-thigh-settle": {
    en: "Drop the ball onto your raised thigh, lower the thigh on contact, then let it bounce and settle it with your foot.",
    es: "Deja caer el balón sobre el muslo elevado, baja el muslo al contacto, deja que bote y detenlo con el pie.",
  },
  "protect-live-possession": {
    en: "Keep your body between your partner and the ball, turning with small steps while moving the ball with your far foot.",
    es: "Mantén el cuerpo entre tu compañero y el balón, gira con pasos cortos y mueve el balón con el pie más alejado.",
  },
  "receive-moving-gate": {
    en: "Move diagonally toward the gate, receive your partner’s ground pass and take the ball through before returning the pass.",
    es: "Acércate a la puerta en diagonal, recibe el pase raso de tu compañero, cruza con el balón y devuelve el pase.",
  },
  "receive-wall-turn-away": {
    en: "Pass to the wall, receive side-on and turn away with the ball into the clear lane behind you.",
    es: "Pasa a la pared, recibe de lado y gira con el balón hacia el carril libre que queda detrás de ti.",
  },
  "receive-bounce-ground": {
    en: "Move behind your partner’s low bouncing feed, cushion the descending ball with your inside foot and pass back along the ground.",
    es: "Colócate detrás del envío con bote bajo de tu compañero, amortigua el balón con el interior del pie y devuélvelo raso.",
  },
  "dribble-cruyff": {
    en: "Use the inside of your foot to draw the ball behind your standing leg, then turn and collect it.",
    es: "Arrastra el balón con el interior del pie por detrás de la pierna de apoyo, gira y recógelo.",
  },
  "dribble-body-feint": {
    en: "Dip your shoulder toward one side without touching the ball, then exit the other way with the opposite foot’s outside.",
    es: "Inclina el hombro hacia un lado sin tocar el balón y sal hacia el otro con el exterior del pie contrario.",
  },
  "dribble-double-touch": {
    en: "Push the ball sideways with one foot’s inside, then forward around the barrier with the inside of the other foot.",
    es: "Empuja el balón de lado con el interior de un pie y después hacia delante rodeando el obstáculo con el interior del otro.",
  },
  "receive-chest-settle": {
    en: "Give a low self-toss, soften the ball against your chest, then let it bounce and stop it under your foot.",
    es: "Lanza suavemente el balón hacia tu pecho, amortígualo, deja que bote y detenlo bajo el pie.",
  },
  "dribble-pace-zones": {
    en: "Carry the ball down the lane, lengthen your touches in the open section and shorten them to stop before the end.",
    es: "Conduce por el carril, alarga los toques en la zona libre y acórtalos para detenerte antes del final.",
  },
  "dribble-mirror-exit": {
    en: "Look up to see which gate your partner blocks, then change direction with the ball and dribble through the open gate.",
    es: "Levanta la mirada para ver qué puerta bloquea tu compañero, cambia de dirección con el balón y cruza por la puerta libre.",
  },
  "dribble-two-gate-duel": {
    en: "Use a body feint or change of direction to carry the ball through the gate your defender leaves open.",
    es: "Usa una finta corporal o un cambio de dirección para conducir el balón por la puerta que deje libre el defensor.",
  },
  "dribble-retreat-reattack": {
    en: "Turn away from your shadowing partner, carry toward your starting gate, then turn forward and attack the space beside them.",
    es: "Gira alejándote del compañero que te sigue, conduce hacia tu puerta inicial, vuelve a orientarte hacia delante y ataca el espacio a su lado.",
  },
  "pass-wall-one-touch": {
    en: "Adjust your feet as the wall return approaches and pass the moving ball back with a short inside-foot touch.",
    es: "Ajusta los pies mientras llega el rebote de la pared y devuelve el balón en movimiento con un toque corto de interior.",
  },
  "pass-give-go": {
    en: "Pass to your partner, move around the marker’s opposite side and receive the return in the clear lane beyond it.",
    es: "Pasa a tu compañero, rodea el marcador por el lado contrario y recibe la devolución en el carril libre que queda detrás.",
  },
  "pass-overlap": {
    en: "Carry forward while your partner moves around your outside, then play a ground pass into their route as they draw level.",
    es: "Conduce hacia delante mientras tu compañero te dobla por fuera y pásale raso a su recorrido cuando se ponga a tu altura.",
  },
  "pass-wall-switch-target": {
    en: "Pass to one wall target, receive the return across your body and direct your next pass toward the other target.",
    es: "Pasa a un objetivo de la pared, recibe el rebote cruzando el cuerpo y dirige el siguiente pase hacia el otro objetivo.",
  },
  "pass-disguised-gates": {
    en: "Shape your shoulders toward one gate, then use the inside of your foot to pass through the other gate.",
    es: "Orienta los hombros hacia una puerta y usa el interior del pie para pasar el balón por la otra.",
  },
  "pass-driven-ground": {
    en: "Strike through the ball’s middle with the inside of your foot to pass along the ground, then cushion your partner’s return.",
    es: "Golpea el centro del balón con el interior del pie para pasarlo raso y amortigua la devolución de tu compañero.",
  },
  "pass-lead-runner": {
    en: "Watch your partner move diagonally toward the gate and pass along the ground ahead of them to meet their route.",
    es: "Observa el movimiento diagonal de tu compañero hacia la puerta y pásale raso por delante para encontrar su recorrido.",
  },
  "pass-outside-release": {
    en: "Turn your toe slightly inward and use the outside of your forefoot to guide a diagonal pass through the gate.",
    es: "Gira la punta ligeramente hacia dentro y pasa en diagonal por la puerta con el exterior del pie.",
  },
  "pass-sole-layoff": {
    en: "Check the partner behind you, then use your sole to roll the ball backward and slightly outward toward their feet.",
    es: "Mira al compañero que tienes detrás y rueda el balón hacia atrás y ligeramente hacia fuera con la planta, hacia sus pies.",
  },
  "pass-support-triangle": {
    en: "Pass to your partner, move outside the triangle to its empty corner and turn to receive their return.",
    es: "Pasa a tu compañero, muévete por fuera del triángulo hasta la esquina libre y gírate para recibir la devolución.",
  },
  "pass-carry-release": {
    en: "Carry toward the marker, look for your partner’s support angle and pass around the marker into their open lane.",
    es: "Conduce hacia el marcador, busca el ángulo de apoyo de tu compañero y pásale por el carril libre alrededor del marcador.",
  },
  "pass-ground-cutback": {
    en: "From the end of the wide lane, look back inside and pass diagonally backward to your partner with your inside foot.",
    es: "Desde el final del carril exterior, mira hacia dentro y pasa en diagonal hacia atrás a tu compañero con el interior del pie.",
  },
  "pass-let-run-return": {
    en: "Check the space behind you, let your partner’s pass run past your front foot, then turn, collect and pass back.",
    es: "Comprueba el espacio a tu espalda, deja que el pase supere tu pie adelantado, gira, recoge el balón y devuélvelo.",
  },
  "pass-reverse-angle": {
    en: "Receive across your body, look for your partner’s new position and return the ball diagonally toward that passing angle.",
    es: "Recibe cruzando el cuerpo, busca la nueva posición de tu compañero y devuelve el balón en diagonal hacia ese ángulo.",
  },
  "finish-low-laces": {
    en: "Plant beside the ball, point your striking toe down and use a short laces swing to finish low through the target.",
    es: "Apoya un pie junto al balón, orienta hacia abajo la punta del pie de golpeo y remata raso al objetivo con el empeine.",
  },
  "finish-first-time-ground": {
    en: "Adjust your steps to your partner’s ground pass and guide it straight toward the target with a short inside-foot finish.",
    es: "Ajusta los pasos al pase raso de tu compañero y remata directamente hacia el objetivo con un golpeo corto de interior.",
  },
  "finish-arrive-cutback": {
    en: "Move to the receiving spot, meet your partner’s backward ground pass and finish low with the inside of your foot.",
    es: "Avanza al punto de recepción, encuentra el pase raso hacia atrás de tu compañero y remata bajo con el interior del pie.",
  },
  "finish-back-goal-turn": {
    en: "Receive your partner’s pass with your back to the target, turn into the clear shooting side and place a low finish.",
    es: "Recibe el pase de tu compañero de espaldas al objetivo, gira hacia el lado libre y coloca un remate raso.",
  },
  "finish-combination-run": {
    en: "Pass to your partner, move diagonally around the marker, receive the return in the shooting lane and finish low.",
    es: "Pasa a tu compañero, rodea el marcador en diagonal, recibe la devolución en el carril de tiro y remata raso.",
  },
  "finish-carry-cut-in": {
    en: "Use an inside-foot cut to move the ball from the wide side into the shooting lane, then set yourself and finish low.",
    es: "Recorta con el interior del pie desde el lado exterior hacia el carril de tiro, colócate y remata raso.",
  },
  "finish-shot-feint": {
    en: "Shape as if to shoot, shorten the swing to shift the ball sideways past the marker and finish low from the new angle.",
    es: "Amaga el tiro, acorta el golpeo para mover el balón de lado junto al marcador y remata raso desde el nuevo ángulo.",
  },
  "finish-low-bounce": {
    en: "Drop the ball from below knee height, let it bounce once and use a short laces swing to finish low.",
    es: "Deja caer el balón desde debajo de la rodilla, deja que bote una vez y remata bajo con un golpeo corto de empeine.",
  },
  "finish-called-target": {
    en: "Watch or listen for your partner’s chosen target, receive their ground pass and place your finish through that gate.",
    es: "Mira o escucha qué objetivo señala tu compañero, recibe su pase raso y coloca el remate por esa puerta.",
  },
  "finish-diagonal-arrival": {
    en: "Move diagonally around the marker, receive your partner’s pass beyond it and take the ball toward a low finish.",
    es: "Rodea el marcador en diagonal, recibe el pase de tu compañero detrás de él y orienta el balón para rematar raso.",
  },
  "weak-juggle-catch": {
    en: "Drop the ball, let it bounce, lift it gently with your weaker foot’s laces and catch it with your hands.",
    es: "Deja caer el balón, deja que bote, elévalo suavemente con el empeine del pie menos hábil y atrápalo con las manos.",
  },
  "weak-release-support": {
    en: "Find your partner’s receiving gate, then use your weaker foot to set the passing angle and send a ground pass through it.",
    es: "Busca la puerta donde se ofrece tu compañero y usa el pie menos hábil para orientar el balón y pasarle raso por ella.",
  },
  "defend-screen-gate": {
    en: "Move sideways between your partner’s ball and the central gate, then block the ground pass with your feet without tackling.",
    es: "Muévete de lado entre el balón de tu compañero y la puerta central y bloquea el pase raso con los pies sin entrar al rival.",
  },
  "defend-read-intercept": {
    en: "Read your partner’s ground pass, step diagonally across its path and cushion the ball before it reaches the gate.",
    es: "Lee el pase raso de tu compañero, cruza su trayectoria en diagonal y amortigua el balón antes de que llegue a la puerta.",
  },
  "defend-recover-inside": {
    en: "Move diagonally between the ball carrier and the central gate, then turn to face the ball while protecting that inside route.",
    es: "Muévete en diagonal entre quien conduce el balón y la puerta central, gírate hacia el balón y protege ese recorrido interior.",
  },
  "defend-curve-screen": {
    en: "Approach the ball carrier on a gentle curve, placing your body across the passing route to the inside gate.",
    es: "Acércate al portador del balón trazando una curva suave y coloca el cuerpo sobre la línea de pase hacia la puerta interior.",
  },
  "defend-deny-turn": {
    en: "Stay behind your partner without contact, then adjust your feet to remain between their turning ball and the exit gate.",
    es: "Mantente detrás de tu compañero sin contacto y ajusta los pies para quedar entre el balón que gira y la puerta de salida.",
  },
  "defend-intercept-release": {
    en: "Step across your partner’s ground feed, control the ball away from the danger gate and pass through an open outlet gate.",
    es: "Cruza el envío raso de tu compañero, controla alejándote de la puerta de peligro y pasa por una puerta de salida libre.",
  },
  "defend-press-or-drop": {
    en: "Approach a clearly loose ball without tackling, or retreat toward your gate when the ball stays close to your partner.",
    es: "Acércate al balón claramente suelto sin entrar al rival o retrocede hacia tu puerta cuando siga cerca de tu compañero.",
  },
  "quick-mirror-line": {
    en: "Face your partner and mirror their sideways steps along your own line, shortening your steps when they stop or reverse.",
    es: "Mira de frente a tu compañero e imita sus pasos laterales en tu propia línea, acortándolos cuando se detenga o cambie de dirección.",
  },
  "quick-three-gate-react": {
    en: "Look at the gate your partner points toward, turn your feet and hips into that route and move through it.",
    es: "Mira la puerta que señala tu compañero, orienta los pies y las caderas hacia ese recorrido y pasa por ella.",
  },
  "quick-brake-return": {
    en: "Move along the approach lane, shorten your strides in the braking zone and turn with small steps into the return lane.",
    es: "Avanza por el carril de entrada, acorta las zancadas en la zona de frenado y gira con pasos cortos hacia el carril de vuelta.",
  },
  "quick-return-read": {
    en: "Pass to your partner, read which receiving gate they return toward and move across to cushion the ball into your path.",
    es: "Pasa a tu compañero, lee hacia qué puerta devuelve el balón y desplázate para amortiguarlo hacia tu recorrido.",
  },
  "quick-break-follow": {
    en: "Watch your partner start moving forward, follow in your own lane and slow down before reaching the end gate.",
    es: "Observa cuándo tu compañero avanza, síguelo por tu propio carril y reduce el ritmo antes de llegar a la puerta final.",
  },
  "stamina-wall-triangle": {
    en: "Pass to the wall, move to the other front spot to receive, then carry around the rear marker to restart.",
    es: "Pasa a la pared, muévete al otro punto delantero para recibir y conduce alrededor del marcador trasero para volver a empezar.",
  },
  "stamina-figure-eight": {
    en: "Carry the ball around one marker, cross the midpoint and curve around the other in the opposite direction to form an eight.",
    es: "Conduce alrededor de un marcador, cruza el punto medio y rodea el otro en sentido contrario para dibujar un ocho.",
  },
  "stamina-support-arc": {
    en: "Receive and return your partner’s pass, move along the arc to another marker and turn to offer a new passing angle.",
    es: "Recibe y devuelve el pase de tu compañero, muévete por el arco hasta otro marcador y gírate para ofrecer otro ángulo.",
  },
  "stamina-movement-loop": {
    en: "Travel forward along the rectangle’s long sides, side-step one short side and walk the other to complete the loop.",
    es: "Avanza por los lados largos del rectángulo, desplázate lateralmente por un lado corto y camina por el otro para cerrar la vuelta.",
  },
  "keeper-lateral-set-catch": {
    en: "Side-step into line with your partner, set your feet and catch their gentle chest-height serve with both hands while staying grounded.",
    es: "Desplázate de lado para alinearte con tu compañero, apoya los pies y atrapa con ambas manos su envío suave al pecho sin saltar.",
  },
  "keeper-one-bounce-track": {
    en: "Follow your partner’s low bounce, move your body behind its path and gather the rising ball with both hands.",
    es: "Sigue el bote bajo de tu compañero, coloca el cuerpo detrás de su trayectoria y recoge el balón que sube con ambas manos.",
  },
  "keeper-ground-collect": {
    en: "Move behind your partner’s gentle hand roll, bend your knees and scoop the ball toward your body with both hands.",
    es: "Colócate detrás del balón que tu compañero rueda suavemente con la mano, flexiona las rodillas y recógelo hacia el cuerpo con ambas manos.",
  },
  "keeper-support-angle": {
    en: "Move sideways and back to open a lane around the blocker, receive the back-pass with your foot and pass back without handling.",
    es: "Muévete de lado y atrás para abrir una línea junto al bloqueador, recibe la cesión con el pie y devuélvela sin usar las manos.",
  },
  "keeper-backpass-exit": {
    en: "Receive the back-pass with your foot, guide it away from your partner’s approach and pass low through the free exit gate.",
    es: "Recibe la cesión con el pie, oriéntala lejos de la aproximación de tu compañero y pasa raso por la puerta de salida libre.",
  },
  "keeper-throw-reset": {
    en: "Catch the gentle serve while grounded, turn toward your partner, send a two-hand chest pass and reset your stance.",
    es: "Atrapa el envío suave sin saltar, gírate hacia tu compañero, pásale con ambas manos desde el pecho y recolócate.",
  },
  "keeper-hold": {
    en: "Gently toss the ball to face height, catch it in front with relaxed arms and bring it toward your chest without jumping.",
    es: "Lanza suavemente el balón a la altura de la cara, atrápalo delante con los brazos relajados y acércalo al pecho sin saltar.",
  },
  "keeper-roll": {
    en: "Roll the ball low toward your partner’s feet, then stop their ground return with your foot before picking it up.",
    es: "Rueda el balón a ras del suelo hacia los pies de tu compañero y detén su devolución con el pie antes de recogerla.",
  },
} as const satisfies Record<string, Instruction>;

type DescribedId = keyof typeof practiceDrillDescriptions;

/** Only stages that change the actual action need a different short instruction. */
export const practiceDrillStageDescriptions: Partial<
  Record<DescribedId, Partial<Record<1 | 2 | 3, Instruction>>>
> = {
  "finish-setup-rehearsal": {
    2: {
      en: "Alternate feet as you plant beside the still ball and rehearse a short inside-foot shooting shape without contact.",
      es: "Alterna los pies al colocar el apoyo junto al balón parado y ensayar un gesto corto de remate con el interior sin contacto.",
    },
    3: {
      en: "Make a tiny sideways setup touch, stop the ball and plant beside it before rehearsing a short shooting shape without contact.",
      es: "Da un toque lateral mínimo, para el balón y coloca el apoyo a su lado antes de ensayar un gesto corto de remate sin contacto.",
    },
  },
  "carry-scan": {
    1: {
      en: "Walk with close touches on the ball, stop it, then look ahead to check the lane before returning.",
      es: "Camina con toques cortos, detén el balón y levanta la mirada para comprobar el carril antes de volver.",
    },
  },
  "partner-first": {
    3: {
      en: "Listen for the side your partner names, receive their ground pass toward that side and pass back.",
      es: "Escucha qué lado nombra tu compañero, recibe su pase raso hacia ese lado y devuelve el balón.",
    },
  },
  "pass-let-run-return": {
    3: {
      en: "Let the pass run behind you only when your partner calls open space; under pressure, receive in front and return it.",
      es: "Deja pasar el balón detrás de ti solo si tu compañero anuncia espacio libre; con presión, recibe delante y devuélvelo.",
    },
  },
  weak: {
    1: {
      en: "Move the ball with the inside of your weaker foot, then stop it under that foot’s sole before resetting.",
      es: "Mueve el balón con el interior de tu pie menos hábil y detenlo bajo la planta de ese pie antes de recolocarte.",
    },
  },
  push: Object.fromEntries(
    ([1, 2, 3] as const).map((stage) => [
      stage,
      {
        en: "Push the ball gently ahead with your weaker instep, then walk after it and stop it before resetting.",
        es: "Empuja suavemente el balón hacia delante con el empeine del pie menos hábil, camina detrás y detenlo antes de recolocarte.",
      },
    ]),
  ),
  "step-over": {
    1: {
      en: "Circle one foot around the front of the stationary ball from inside to outside, place it down and reset without moving the ball.",
      es: "Rodea la parte delantera del balón quieto con un pie de dentro hacia fuera, apóyalo y recolócate sin mover el balón.",
    },
  },
  "weak-roll": {
    1: {
      en: "Roll the ball forward with the sole of your weaker foot, stop it and reset your stance before repeating.",
      es: "Rueda el balón hacia delante con la planta del pie menos hábil, detenlo y recupera tu posición antes de repetir.",
    },
    2: {
      en: "Roll the ball forward and then sideways with the sole of your weaker foot before stopping it.",
      es: "Rueda el balón hacia delante y después de lado con la planta del pie menos hábil antes de detenerlo.",
    },
  },
  "weak-cut": {
    1: {
      en: "Touch the ball with your weaker foot, then stop it under that same sole and reset your stance.",
      es: "Toca el balón con el pie menos hábil, detenlo bajo la planta de ese mismo pie y recupera tu posición.",
    },
  },
  "receive-drop-cushion": {
    1: {
      en: "Drop the ball, let it bounce once, then lower your raised laces with the descending ball and stop it.",
      es: "Deja caer el balón, deja que bote una vez y baja el empeine elevado al contacto con el balón que desciende para detenerlo.",
    },
    2: {
      en: "Drop the ball onto your raised laces before it bounces, lower your foot on contact and stop it under a sole.",
      es: "Deja caer el balón sobre el empeine elevado antes de que bote, baja el pie al contacto y detenlo bajo una planta.",
    },
    3: {
      en: "Cushion your low self-drop with your laces toward a chosen side, take a ground touch away and reset.",
      es: "Amortigua con el empeine el balón que dejas caer hacia un lado elegido, aléjalo con un toque por el suelo y recolócate.",
    },
  },
  "receive-thigh-settle": {
    1: {
      en: "Drop the ball onto your raised thigh, lower the thigh to cushion it and catch the ball with your hands.",
      es: "Deja caer el balón sobre el muslo elevado, baja el muslo para amortiguarlo y atrapa el balón con las manos.",
    },
    2: {
      en: "Cushion the ball with your raised thigh, let it bounce and settle it with the foot on that same side.",
      es: "Amortigua el balón con el muslo elevado, deja que bote y detenlo con el pie de ese mismo lado.",
    },
    3: {
      en: "Cushion the ball across your body with your thigh, settle it with the opposite foot and dribble away.",
      es: "Amortigua el balón cruzando el cuerpo con el muslo, detenlo con el pie contrario y sal conduciendo.",
    },
  },
  "receive-chest-settle": {
    1: {
      en: "Give a tiny self-toss toward your chest, soften the ball on contact and catch it with your hands.",
      es: "Lanza suavemente el balón hacia tu pecho, amortígualo al contacto y atrápalo con las manos.",
    },
    3: {
      en: "Cushion a low self-toss toward one side with your chest, settle the ball and carry away with a ground touch.",
      es: "Amortigua con el pecho hacia un lado un lanzamiento bajo que haces tú mismo, detén el balón y sal con un toque por el suelo.",
    },
  },
  "dribble-pace-zones": {
    1: {
      en: "Walk the lane with short touches on the ball, then shorten your steps to stop gradually before the end marker.",
      es: "Recorre el carril caminando con toques cortos y acorta los pasos para detenerte gradualmente antes del marcador final.",
    },
  },
  "pass-wall-one-touch": {
    1: {
      en: "Control one wall return, pass the next return back first time with your inside foot, then stop and reset.",
      es: "Controla un rebote de la pared, devuelve el siguiente de primeras con el interior del pie, detente y recolócate.",
    },
  },
  "finish-first-time-ground": {
    1: {
      en: "Control your partner’s gentle ground pass first, then use the inside of your foot to place a low finish toward the target.",
      es: "Controla primero el pase raso y suave de tu compañero y coloca un remate bajo al objetivo con el interior del pie.",
    },
  },
  "finish-shot-feint": {
    1: {
      en: "Rehearse a small shooting swing, stop, then move the ball sideways past the marker and place a low finish.",
      es: "Ensaya un pequeño gesto de tiro, detente, mueve el balón de lado junto al marcador y coloca un remate raso.",
    },
  },
  "pass-disguised-gates": {
    3: {
      en: "Receive to one side, keep your shoulder shape unchanged and choose either gate for your next inside-foot pass.",
      es: "Recibe hacia un lado, mantén la orientación de los hombros y elige cualquiera de las puertas para el siguiente pase de interior.",
    },
  },
  "finish-low-bounce": {
    1: {
      en: "Let your low self-drop settle completely, then use a short laces swing to finish the stationary ball low.",
      es: "Deja que el balón que sueltas desde poca altura se detenga por completo y remata raso con un golpeo corto de empeine.",
    },
  },
  "weak-juggle-catch": {
    2: {
      en: "Drop the ball low, lift it with your weaker foot’s laces before it bounces and catch it with your hands.",
      es: "Deja caer el balón desde poca altura, elévalo con el empeine del pie menos hábil antes de que bote y atrápalo con las manos.",
    },
    3: {
      en: "Use gentle weaker-foot laces lifts with a bounce between them, then catch the ball with your hands.",
      es: "Eleva suavemente el balón con el empeine del pie menos hábil dejando un bote entre contactos y atrápalo con las manos.",
    },
  },
  "keeper-backpass-exit": {
    1: {
      en: "Stop your partner’s ground back-pass with your foot, look at the side they block and pass through the other gate.",
      es: "Detén con el pie la cesión rasa de tu compañero, mira qué lado bloquea y pasa por la otra puerta.",
    },
  },
};

const authoredById = new Map(
  [...drills, ...keeperDrills].map((drill) => [drill.id, drill]),
);
const programSuffixes = new Set(
  trainingPrograms.flatMap((program) =>
    program.weeks.map((week, index) => `Program week ${index + 1}: ${week.rule}`),
  ),
);
function sameSteps(actual: string[], expected: string[]) {
  return (
    expected.every((step, index) => step === actual[index]) &&
    (actual.length === expected.length ||
      (actual.length === expected.length + 1 && programSuffixes.has(actual.at(-1)!)))
  );
}

/** Render only: content guards protect custom and genuinely different frozen drills. */
export function practiceDrillDescription(drill: Drill, locale: Locale): string {
  const authored = authoredById.get(drill.id);
  const fallback = drill.cue;
  if (drill.difficulty !== undefined && ![1, 2, 3].includes(drill.difficulty))
    return fallback;
  if (
    !authored ||
    (drill.version ?? 1) !== (authored.version ?? 1) ||
    drill.name !== authored.name
  )
    return fallback;
  const id = drill.id as DescribedId;
  const base = practiceDrillDescriptions[id];
  if (!base) return fallback;
  if (
    drill.cue === authored.cue &&
    drill.tip === authored.tip &&
    sameSteps(drill.steps, authored.steps)
  )
    return base[locale];
  const stage = drill.difficulty ?? 1;
  const variant = authored.variants?.find((variant) => variant.difficulty === stage);
  if (
    !variant ||
    drill.cue !== variant.cue ||
    drill.tip !== variant.tip ||
    !sameSteps(drill.steps, variant.steps)
  )
    return fallback;
  return (practiceDrillStageDescriptions[id]?.[stage] ?? base)[locale];
}
