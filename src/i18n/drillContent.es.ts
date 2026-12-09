import {
  expansionDrillContentEs,
  expansionDrillInstructionsEs,
  expansionMovementCaptionsEs,
} from "../data/catalog-expansion";
import { focusDrillContentEs, focusDrillInstructionsEs } from "../data/focus-drills";
/** Authored football practice copy. Render only; never persist localized drills. */
export const drillContentEs: Readonly<Record<string, string>> = {
  ...focusDrillContentEs,
  ...expansionDrillContentEs,
  "Sole rolls": "Rodadas con la planta",
  "Soft touch. Stay over the ball.": "Toque suave. Mantente sobre el balón.",
  "Stand with the ball just in front of you and knees slightly bent.":
    "Colócate con el balón justo delante y las rodillas ligeramente flexionadas.",
  "Roll the ball across your body with the sole of one foot. Stop it with the other.":
    "Haz rodar el balón de un lado al otro de tu cuerpo con la planta de un pie. Detenlo con el otro.",
  "Alternate slowly. Keep the ball within one step and look up between touches.":
    "Alterna despacio. Mantén el balón a un paso de distancia y levanta la mirada entre toques.",
  "Start at walking pace. Control comes before speed.":
    "Empieza a ritmo de caminata. El control va antes que la velocidad.",
  Easier: "Más fácil",
  "Practice for up to 30 seconds, then rest for 15 seconds. Reset as the movement needs; the block timer includes rests.":
    "Practica hasta 30 segundos y después descansa 15 segundos. Vuelve a colocarte cuando lo requiera el movimiento; el temporizador del bloque incluye los descansos.",
  "Roll with one sole, stop with the other and settle both feet beside the ball.":
    "Haz rodar el balón con una planta, detenlo con la otra y apoya ambos pies junto al balón.",
  Build: "Progresión",
  "Link a roll in each direction before stopping; alternate the first rolling foot.":
    "Enlaza una rodada en cada dirección antes de detenerte; alterna el pie con el que empiezas.",
  Harder: "Más difícil",
  "Look at a clear point ahead after each pair of rolls, then reset without letting the ball drift.":
    "Mira un punto despejado al frente después de cada par de rodadas y vuelve a colocarte sin dejar que el balón se aleje.",
  "Inside touches": "Toques con el interior",
  "Little touches, lighter feet.": "Toques cortos, pies ligeros.",
  "Place the ball between your feet with your knees relaxed.":
    "Coloca el balón entre los pies con las rodillas relajadas.",
  "Tap it gently from the inside of one foot to the other.":
    "Tócalo suavemente con el interior de un pie hacia el otro.",
  "Keep the touches close. Reset your position whenever the ball runs away.":
    "Mantén los toques cerca. Vuelve a colocarte cuando el balón se aleje.",
  "Aim for quiet, balanced touches rather than a high score.":
    "Busca toques suaves y equilibrados, sin perseguir una puntuación alta.",
  "Make four gentle inside touches, stop with a sole, then reset your stance before the next four.":
    "Da cuatro toques suaves con el interior, detén el balón con una planta y vuelve a colocarte antes de los siguientes cuatro.",
  "Make four inside touches and one sole stop; alternate the stopping foot each sequence without moving from your spot.":
    "Da cuatro toques con el interior y detén el balón con una planta; alterna el pie que lo detiene en cada secuencia sin moverte del sitio.",
  "After four inside touches, stop with a sole and look at a chosen point ahead before restarting. Keep your feet beneath you.":
    "Después de cuatro toques con el interior, detén el balón con una planta y mira un punto elegido al frente antes de reiniciar. Mantén los pies debajo del cuerpo.",
  "Gate dribble": "Regate entre puertas",
  "Find the next gate early.": "Localiza pronto la siguiente puerta.",
  "Set four pairs of safe markers about a big step apart, with room between gates.":
    "Coloca cuatro pares de marcas seguras, separadas aproximadamente un paso largo dentro de cada par, y deja espacio entre las puertas.",
  "Dribble through a gate, then change direction toward another.":
    "Conduce el balón por una puerta y cambia de dirección hacia otra.",
  "Use both feet and lift your eyes before choosing your next gate.":
    "Usa ambos pies y levanta la mirada antes de elegir la siguiente puerta.",
  "Shoes or flat markers work. Leave clear space around the course.":
    "Puedes usar zapatos o marcas planas. Deja espacio despejado alrededor del recorrido.",
  "Practice for up to 30 seconds, then rest for 20 seconds. Reset as the movement needs; the block timer includes rests.":
    "Practica hasta 30 segundos y después descansa 20 segundos. Vuelve a colocarte cuando lo requiera el movimiento; el temporizador del bloque incluye los descansos.",
  "Walk through one wide gate, stop the ball and choose the next clear gate.":
    "Camina por una puerta ancha, detén el balón y elige la siguiente puerta despejada.",
  "Link two gates with close walking touches before stopping to reset.":
    "Enlaza dos puertas con toques cercanos a ritmo de caminata antes de detenerte y volver a colocarte.",
  "Choose the next gate before leaving the current one; keep the gates wide and reset if the lane is blocked.":
    "Elige la siguiente puerta antes de salir de la actual; mantén las puertas anchas y vuelve a colocarte si el paso está bloqueado.",
  "Pull-back turns": "Giros con arrastre",
  "Pull. Turn. Take it with you.": "Arrastra. Gira. Llévate el balón.",
  "Dribble forward slowly for two or three steps.":
    "Conduce despacio hacia delante durante dos o tres pasos.",
  "Put your sole gently on top of the ball and pull it back.":
    "Apoya suavemente la planta sobre el balón y arrástralo hacia atrás.",
  "Turn with the ball, move in the opposite direction, and switch feet next time.":
    "Gira con el balón, avanza en la dirección opuesta y cambia de pie la próxima vez.",
  "Leave enough space to turn without stepping on the ball.":
    "Deja espacio suficiente para girar sin pisar el balón.",
  "Begin from a stationary ball. Pull it back slowly, stop, turn your body and collect; switch the pulling foot next time.":
    "Empieza con el balón parado. Arrástralo despacio hacia atrás, detenlo, gira el cuerpo y recógelo; cambia el pie de arrastre la próxima vez.",
  "Take two walking touches into the pull-back; turn only after the pull stays controlled. Alternate the turning foot.":
    "Da dos toques a ritmo de caminata antes del arrastre; gira solo cuando controles el arrastre. Alterna el pie con el que giras.",
  "Choose a clear left or right exit before the approach. After the pull-back turn, take one controlled exit touch and stop within one step.":
    "Elige una salida despejada a la izquierda o a la derecha antes de acercarte. Después del giro con arrastre, da un toque de salida controlado y detén el balón a un paso de distancia.",
  "Wall pass & receive": "Pase y recepción en pared",
  "A soft first touch sets up the pass.": "Un primer toque suave prepara el pase.",
  "Find a safe, permitted wall and stand a few steps away.":
    "Busca una pared segura donde esté permitido practicar y colócate a unos pasos.",
  "Pass against it with the inside of your foot.":
    "Pasa contra ella con el interior del pie.",
  "Cushion the returning ball, set it up, then pass again. Alternate feet.":
    "Amortigua el balón que vuelve, acomódalo y vuelve a pasar. Alterna los pies.",
  "Use a gentle pass and check that the wall and area are safe.":
    "Pasa suavemente y comprueba que la pared y la zona sean seguras.",
  "Receive a gentle wall return, stop under a sole and reset before passing again.":
    "Recibe un rebote suave de la pared, detén el balón con una planta y vuelve a colocarte antes de pasar otra vez.",
  "Use one receiving touch and one gentle passing touch, alternating feet at the same distance.":
    "Usa un toque para recibir y otro suave para pasar, alternando los pies a la misma distancia.",
  "Look toward your receiving side before the return, then receive and pass in two touches; stop if the ball escapes one step.":
    "Mira hacia el lado de recepción antes del rebote; después recibe y pasa en dos toques. Detente si el balón se aleja más de un paso.",
  "Partner passing": "Pases en pareja",
  "Pass to the foot, then move.": "Pasa al pie y después muévete.",
  "Face your partner a few steps apart in a clear area.":
    "Colócate frente a tu compañero, a unos pasos de distancia, en una zona despejada.",
  "Pass with the inside of your foot and receive with a soft touch.":
    "Pasa con el interior del pie y recibe con un toque suave.",
  "After each pass, take one small step sideways to create a new angle.":
    "Después de cada pase, da un paso corto de lado para crear un nuevo ángulo.",
  "Agree a comfortable pace with your partner.":
    "Acuerda un ritmo cómodo con tu compañero.",
  "Stand three walking steps apart. Receive, stop, then pass to your partner’s foot; take your sideways step only after the pass.":
    "Colóquense a tres pasos de distancia. Recibe, detén el balón y pasa al pie de tu compañero; da el paso lateral solo después del pase.",
  "At the same distance, use one receiving touch and one passing touch. Alternate feet, then take one small sideways step.":
    "A la misma distancia, usa un toque para recibir y otro para pasar. Alterna los pies y después da un paso corto de lado.",
  "Look at your partner’s new position before the return arrives; receive toward that passing angle, then pass gently in two touches.":
    "Mira la nueva posición de tu compañero antes de que llegue el balón; recibe hacia ese ángulo de pase y pasa suavemente en dos toques.",
  "Weaker-foot touches": "Toques con el pie menos hábil",
  "Give your other foot the ball.": "Dale el balón a tu otro pie.",
  "Use only your less comfortable foot for gentle inside and outside touches.":
    "Usa solo el pie con el que tienes menos confianza para dar toques suaves con el interior y el exterior.",
  "Travel slowly across a clear patch of space.":
    "Avanza despacio por una zona despejada.",
  "Stop the ball under your sole, reset, and repeat in the other direction.":
    "Detén el balón con la planta, vuelve a colocarte y repite en la otra dirección.",
  "It is okay to go slowly. Make each touch deliberate.":
    "Puedes ir despacio. Haz cada toque con intención.",
  "Use two inside touches with the weaker foot, then stop under that sole. Walk around to reset; use a clear two-step lane.":
    "Da dos toques con el interior del pie menos hábil y detén el balón con esa planta. Camina alrededor para volver a colocarte; usa un pasillo despejado de dos pasos.",
  "Use the weaker foot for one inside touch and one outside touch, then stop under that sole and reset.":
    "Usa el pie menos hábil para dar un toque con el interior y otro con el exterior; después detén el balón con esa planta y vuelve a colocarte.",
  "Use the weaker-foot inside/outside pair in one direction, stop, then turn your body and repeat back along the same short lane.":
    "Enlaza el toque de interior y exterior con el pie menos hábil en una dirección, detente, gira el cuerpo y repite de vuelta por el mismo pasillo corto.",
  "Push & follow": "Empuja y sigue",
  "Pick a spot. Pass with purpose.": "Elige un punto. Pasa con intención.",
  "Choose a clear spot a few steps away as your target.":
    "Elige como objetivo un punto despejado a unos pasos de distancia.",
  "Gently push the ball toward it with the inside of your foot.":
    "Empuja suavemente el balón hacia él con el interior del pie.",
  "Walk after the ball, stop it, and repeat with the other foot.":
    "Camina detrás del balón, detenlo y repite con el otro pie.",
  "Use a light push so the ball stays in your safe area.":
    "Empuja suavemente para que el balón permanezca en tu zona segura.",
  "Push the stationary ball only two walking steps with your weaker instep; walk to collect and stop.":
    "Empuja el balón parado solo dos pasos de distancia con el empeine del pie menos hábil; camina para recogerlo y detenerlo.",
  "Use a small weaker-foot setup touch before the gentle push at the same distance.":
    "Da un pequeño toque de preparación con el pie menos hábil antes del empuje suave, a la misma distancia.",
  "Choose a left or right clear target before the setup touch; keep both contacts on your weaker foot.":
    "Elige un objetivo despejado a la izquierda o a la derecha antes del toque de preparación; haz ambos contactos con el pie menos hábil.",
  "Toe taps": "Toques sobre el balón",
  "Stay light over the ball.": "Mantente ligero sobre el balón.",
  "Check a clear, level area around you.":
    "Comprueba que la zona alrededor esté despejada y nivelada.",
  "Touch the top of the stationary ball with alternate soles.":
    "Toca la parte superior del balón parado alternando las plantas.",
  "Land beside the ball with soft knees; reset if it moves.":
    "Apoya el pie junto al balón con las rodillas flexibles; vuelve a colocarte si se mueve.",
  "Keep each repetition controlled. Pause and reset whenever you need.":
    "Controla cada repetición. Haz una pausa y vuelve a colocarte siempre que lo necesites.",
  "Make two light sole contacts on the stationary ball, then settle both feet on the ground.":
    "Haz dos contactos suaves con las plantas sobre el balón parado y después apoya ambos pies en el suelo.",
  "Make four alternating contacts before resetting; keep the ball stationary.":
    "Haz cuatro contactos alternos antes de volver a colocarte; mantén el balón parado.",
  "After four contacts, pause and look ahead in balance; restart without moving the ball.":
    "Después de cuatro contactos, haz una pausa y mira al frente manteniendo el equilibrio; reinicia sin mover el balón.",
  "V pulls": "Arrastres en V",
  "Pull back, push across.": "Arrastra hacia atrás y empuja en diagonal.",
  "Pull the ball back with your sole, then push diagonally with the inside of the same foot.":
    "Arrastra el balón hacia atrás con la planta y empújalo en diagonal con el interior del mismo pie.",
  "Switch feet after each V and keep the ball within a step.":
    "Cambia de pie después de cada V y mantén el balón a un paso de distancia.",
  "Pull back slowly, stop, then use the same foot’s inside to push diagonally and reset.":
    "Arrastra despacio hacia atrás, detén el balón y usa el interior del mismo pie para empujarlo en diagonal; vuelve a colocarte.",
  "Link the pull and diagonal push, then stop under the same sole; switch feet next time.":
    "Enlaza el arrastre y el empuje diagonal; después detén el balón con la misma planta. Cambia de pie la próxima vez.",
  "Choose the diagonal exit before the pull, complete the V and stop within one step.":
    "Elige la salida diagonal antes del arrastre, completa la V y detén el balón a un paso de distancia.",
  "L turns": "Giros en L",
  "Pull back and slip it sideways.": "Arrastra hacia atrás y toca hacia un lado.",
  "Pull the ball back with your sole, then tap it behind your standing leg.":
    "Arrastra el balón hacia atrás con la planta y tócalo por detrás de la pierna de apoyo.",
  "Turn to collect it; alternate the turning foot.":
    "Gira para recogerlo; alterna el pie con el que giras.",
  "From a stationary ball, pull back and pause before tapping behind your standing leg.":
    "Con el balón parado, arrástralo hacia atrás y haz una pausa antes de tocarlo por detrás de la pierna de apoyo.",
  "Link the pull and sideways tap; turn in small steps to collect and stop.":
    "Enlaza el arrastre y el toque lateral; gira con pasos cortos para recoger el balón y detenerlo.",
  "Choose the clear turning side before starting; link the turn to one short exit touch and stop.":
    "Elige un lado despejado para girar antes de empezar; enlaza el giro con un toque corto de salida y detén el balón.",
  "Inside–outside": "Interior y exterior",
  "Two surfaces, one foot.": "Dos superficies, un pie.",
  "Move the ball sideways with the inside, then outside, of one foot.":
    "Mueve el balón de lado con el interior y después con el exterior de un pie.",
  "After four touches, stop under your sole and change feet.":
    "Después de cuatro toques, detén el balón con la planta y cambia de pie.",
  "Use one inside contact, stop and reset before one outside contact with the same foot.":
    "Da un toque con el interior, detén el balón y vuelve a colocarte antes de dar un toque con el exterior del mismo pie.",
  "Link one inside and one outside contact, then stop and change feet.":
    "Enlaza un toque con el interior y otro con el exterior; después detén el balón y cambia de pie.",
  "Make two inside–outside pairs, stop and look ahead; keep the ball within one step.":
    "Haz dos pares de toques de interior y exterior, detén el balón y mira al frente; mantén el balón a un paso de distancia.",
  "Touch and freeze": "Toca y detén",
  "Three touches, one quiet stop.": "Tres toques, una parada suave.",
  "Make three inside touches between your feet, then stop the ball with a sole.":
    "Da tres toques con el interior entre los pies y después detén el balón con una planta.",
  "Hold your balance briefly before repeating with the other stopping foot.":
    "Mantén el equilibrio un momento antes de repetir, deteniendo el balón con el otro pie.",
  "Make three inside touches and stop under your comfortable sole; reset your stance.":
    "Da tres toques con el interior y detén el balón con la planta del pie que te resulte más cómodo; vuelve a colocarte.",
  "Alternate the sole used to stop after each three-touch sequence.":
    "Alterna la planta que detiene el balón después de cada secuencia de tres toques.",
  "Choose the stopping foot before three touches; freeze in balance and look ahead before repeating.":
    "Elige el pie que detendrá el balón antes de los tres toques; detente con equilibrio y mira al frente antes de repetir.",
  "Receive across the body": "Recepción cruzada",
  "Open your hips to the next touch.": "Abre las caderas hacia el siguiente toque.",
  "Roll the ball gently forward, step alongside it, and cushion it across your body with the far foot.":
    "Haz rodar suavemente el balón hacia delante, da un paso a su lado y amortígualo cruzándolo delante del cuerpo con el pie más alejado.",
  "Collect it within a step and repeat on the other side.":
    "Recógelo a un paso de distancia y repite hacia el otro lado.",
  "Give yourself a very short gentle forward roll. Let it slow, then cushion across your body with the far foot and stop within one step.":
    "Haz rodar el balón suavemente una distancia muy corta hacia delante. Deja que pierda velocidad, amortígualo cruzándolo delante del cuerpo con el pie más alejado y detenlo a un paso de distancia.",
  "Alternate the receiving side after each self-roll. Open your body before contact and guide the ball diagonally into a clear step of space.":
    "Alterna el lado de recepción cada vez que hagas rodar el balón. Abre el cuerpo antes del contacto y guía el balón en diagonal hacia un espacio despejado de un paso.",
  "Choose the exit before the self-roll. Receive across into it, then add one gentle forward pass and walk to collect. This is a solo setup, not an incoming pass.":
    "Elige la salida antes de hacer rodar el balón. Recibe cruzándolo hacia ella, añade un pase suave hacia delante y camina para recogerlo. Preparas tú el balón en solitario; no recibes un pase.",
  "Outside cuts": "Recortes con el exterior",
  "Cut close, then turn with it.": "Recorta cerca y gira con el balón.",
  "Take two gentle forward touches, then use the outside of your foot to change direction.":
    "Da dos toques suaves hacia delante y usa el exterior del pie para cambiar de dirección.",
  "Follow the ball at walking pace and alternate feet.":
    "Sigue el balón a ritmo de caminata y alterna los pies.",
  "From a stationary ball, cut gently with the outside and stop within one step.":
    "Con el balón parado, recorta suavemente con el exterior y detén el balón a un paso de distancia.",
  "Add two walking touches before the outside cut; alternate cutting feet.":
    "Añade dos toques a ritmo de caminata antes del recorte con el exterior; alterna el pie de recorte.",
  "Choose the exit before the approach, cut toward it and take one close exit touch before stopping.":
    "Elige la salida antes de acercarte, recorta hacia ella y da un toque corto de salida antes de detener el balón.",
  "Inside cuts": "Recortes con el interior",
  "Plant beside it, cut across.": "Apoya al lado y recorta cruzando.",
  "Take two slow touches forward, plant beside the ball and cut it across with your other foot.":
    "Da dos toques lentos hacia delante, apoya un pie junto al balón y recórtalo cruzando con el otro pie.",
  "Follow the new direction and repeat on both sides.":
    "Sigue la nueva dirección y repite hacia ambos lados.",
  "Start stationary, plant beside the ball and make one gentle inside cut before stopping.":
    "Empieza con el balón parado, apoya un pie junto a él y haz un recorte suave con el interior antes de detenerlo.",
  "Add two walking touches before the inside cut; alternate the cutting foot.":
    "Añade dos toques a ritmo de caminata antes del recorte con el interior; alterna el pie de recorte.",
  "Look toward the exit before approaching, cut across and take one controlled exit touch before stopping.":
    "Mira hacia la salida antes de acercarte, recorta cruzando y da un toque de salida controlado antes de detener el balón.",
  "Step-over and exit": "Bicicleta y salida",
  "Sell the move with your shoulders.": "Haz la finta con los hombros.",
  "Circle one foot around the front of the stationary ball, from inside to outside.":
    "Pasa un pie alrededor de la parte delantera del balón parado, de dentro hacia fuera.",
  "Push away gently with the outside of the other foot; stop and switch sides.":
    "Sal suavemente con el exterior del otro pie; detén el balón y cambia de lado.",
  "Circle one foot around the stationary ball, place it down and reset without an exit.":
    "Pasa un pie alrededor del balón parado, apóyalo y vuelve a colocarte sin salir con el balón.",
  "Add a gentle outside exit with the other foot, then stop within one step.":
    "Añade una salida suave con el exterior del otro pie y detén el balón a un paso de distancia.",
  "Choose the exit side before the step-over; link the circle and exit while retaining walking pace.":
    "Elige el lado de salida antes de la bicicleta; enlaza el movimiento circular y la salida manteniendo el ritmo de caminata.",
  "Shield and turn": "Protege y gira",
  "Keep your body between ball and space.":
    "Mantén el cuerpo entre el balón y el espacio.",
  "Stand side-on to an imaginary defender with the ball beside your far foot.":
    "Colócate de lado ante un defensor imaginario con el balón junto al pie más alejado de él.",
  "Roll it away with your sole and turn to follow without crossing your feet.":
    "Haz rodar el balón para alejarlo con la planta y gira para seguirlo sin cruzar los pies.",
  "Place the ball beside your far foot. Make a short sole roll away from an imaginary defender, stop, then turn with small steps.":
    "Coloca el balón junto al pie más alejado del defensor imaginario. Aléjalo con una rodada corta de la planta, detenlo y gira con pasos cortos.",
  "Link the short roll and turn without an extra stop. Alternate the shielding side; keep the ball within one step.":
    "Enlaza la rodada corta y el giro sin una parada adicional. Alterna el lado de protección; mantén el balón a un paso de distancia.",
  "Look toward a chosen clear exit before rolling away. Turn, take one exit touch and stop; alternate the exit side without any physical opponent.":
    "Mira una salida despejada antes de alejar el balón. Gira, da un toque de salida y detenlo; alterna el lado de salida sin un oponente físico.",
  "Weaker-foot sole path": "Rodadas con el pie menos hábil",
  "Guide the ball with your sole.": "Guía el balón con la planta.",
  "Use your weaker sole to roll the ball forward, sideways, then back.":
    "Usa la planta del pie menos hábil para hacer rodar el balón hacia delante, hacia un lado y después hacia atrás.",
  "Keep your standing knee soft and reset before repeating the path.":
    "Mantén flexible la rodilla de apoyo y vuelve a colocarte antes de repetir el recorrido.",
  "Roll forward with your weaker sole, stop and reset your stance.":
    "Haz rodar el balón hacia delante con la planta del pie menos hábil, detenlo y vuelve a colocarte.",
  "Link a forward and sideways roll with the weaker sole, then stop.":
    "Enlaza una rodada hacia delante y otra lateral con la planta del pie menos hábil y detén el balón.",
  "Link forward, sideways and backward rolls with the weaker sole; stop and look ahead before repeating.":
    "Enlaza rodadas hacia delante, hacia un lado y hacia atrás con la planta del pie menos hábil; detén el balón y mira al frente antes de repetir.",
  "Weaker-foot V pull": "Arrastre en V con el pie menos hábil",
  "Trust the less familiar side.": "Confía en el lado menos familiar.",
  "With your weaker sole, pull the ball back and push it diagonally with that foot’s inside.":
    "Con la planta del pie menos hábil, arrastra el balón hacia atrás y empújalo en diagonal con el interior de ese pie.",
  "Walk around to reset; keep each V short and controlled.":
    "Camina alrededor para volver a colocarte; mantén cada V corta y controlada.",
  "Pull back with your weaker sole, pause, then push diagonally with that foot’s inside.":
    "Arrastra hacia atrás con la planta del pie menos hábil, haz una pausa y empuja en diagonal con el interior de ese pie.",
  "Link the weaker-foot pull and diagonal push, then stop under that sole.":
    "Enlaza el arrastre y el empuje diagonal con el pie menos hábil y detén el balón con esa planta.",
  "Choose the diagonal exit before contact; complete the weaker-foot V, stop and walk around to reset.":
    "Elige la salida diagonal antes del contacto; completa la V con el pie menos hábil, detén el balón y camina alrededor para volver a colocarte.",
  "Weaker-foot cuts": "Recortes con el pie menos hábil",
  "Change direction with one foot.": "Cambia de dirección con un pie.",
  "Use two weaker-foot touches, then cut the ball across with the same foot’s inside.":
    "Da dos toques con el pie menos hábil y recorta cruzando con el interior del mismo pie.",
  "Stop under that sole before changing direction again.":
    "Detén el balón con esa planta antes de cambiar otra vez de dirección.",
  "Use one weaker-foot touch, then stop under the same sole before resetting.":
    "Da un toque con el pie menos hábil y detén el balón con la misma planta antes de volver a colocarte.",
  "Use two weaker-foot touches and one inside cut with that foot, then stop.":
    "Da dos toques y un recorte con el interior del pie menos hábil; después detén el balón.",
  "Choose a clear side before starting; link the two touches and cut, retaining the weaker foot throughout.":
    "Elige un lado despejado antes de empezar; enlaza los dos toques y el recorte usando el pie menos hábil en todo momento.",
  "Pass and brake": "Pasa y frena",
  "Weight the pass so you can catch it.":
    "Ajusta la fuerza del pase para poder alcanzarlo.",
  "Pass softly into a clear patch a couple of steps away.":
    "Pasa suavemente hacia una zona despejada a un par de pasos.",
  "Walk after it and stop with the inside of the opposite foot. Alternate passing feet.":
    "Camina detrás del balón y detenlo con el interior del pie contrario. Alterna el pie de pase.",
  "Use a stationary ball and pass only two walking steps. Walk after it and stop with the opposite inside foot before resetting.":
    "Con el balón parado, pasa solo dos pasos de distancia. Camina detrás y detenlo con el interior del pie contrario antes de volver a colocarte.",
  "Alternate passing feet each repetition at the same distance. Stop with the opposite inside foot and hold your balance before the next pass.":
    "Alterna el pie de pase en cada repetición a la misma distancia. Detén el balón con el interior del pie contrario y mantén el equilibrio antes del siguiente pase.",
  "Add a small sideways setup touch before the gentle pass. Alternate sides, walk to collect and stop with the opposite inside foot.":
    "Añade un pequeño toque lateral de preparación antes del pase suave. Alterna los lados, camina para recoger el balón y detenlo con el interior del pie contrario.",
  "Angled pass and collect": "Pase diagonal y recogida",
  "Set the angle before you pass.": "Prepara el ángulo antes de pasar.",
  "Set the ball out of your feet with one touch, then pass gently to a clear diagonal spot.":
    "Separa el balón de tus pies con un toque y pasa suavemente hacia un punto despejado en diagonal.",
  "Walk to collect it; alternate sides and keep the ball inside your area.":
    "Camina para recogerlo; alterna los lados y mantén el balón dentro de tu zona.",
  "From a stationary ball, take a small setup touch, pause, then pass diagonally only two walking steps. Collect and switch sides.":
    "Con el balón parado, da un pequeño toque de preparación, haz una pausa y pasa en diagonal solo dos pasos de distancia. Recoge el balón y cambia de lado.",
  "Remove the pause between setup touch and gentle diagonal pass. Alternate left and right target spots at the same short distance.":
    "Elimina la pausa entre el toque de preparación y el pase diagonal suave. Alterna objetivos a izquierda y derecha a la misma distancia corta.",
  "Look toward your chosen diagonal spot before the setup touch; then link setup and pass. Keep the same short distance and walking collection.":
    "Mira el punto diagonal elegido antes del toque de preparación y enlaza la preparación con el pase. Mantén la misma distancia corta y camina para recoger el balón.",
  "Pass through a gate": "Pase entre marcas",
  "Aim through the middle.": "Apunta por el centro.",
  "Place two flat markers a step apart with clear space beyond them.":
    "Coloca dos marcas planas separadas un paso y deja espacio despejado detrás.",
  "Pass gently through the gate from a few steps away; collect and alternate feet.":
    "Pasa suavemente entre las marcas desde unos pasos de distancia; recoge el balón y alterna los pies.",
  "Make the gate a big step wide. Pass from two walking steps away, collect at walking pace and reset; use the comfortable foot first.":
    "Separa las marcas un paso largo. Pasa desde dos pasos de distancia, camina para recoger el balón y vuelve a colocarte; empieza con el pie más cómodo.",
  "Keep the same gate and distance. Alternate passing feet and count only passes travelling between both markers.":
    "Mantén las mismas marcas y distancia. Alterna el pie de pase y cuenta solo los pases que pasan entre ambas marcas.",
  "Add one small sideways setup touch before each pass, alternating setup sides and passing feet. Keep the gate width and pass strength unchanged.":
    "Añade un pequeño toque lateral de preparación antes de cada pase, alternando el lado de preparación y el pie de pase. Mantén la separación de las marcas y la fuerza del pase.",
  "Wall pass, open out": "Pase en pared y apertura",
  "Receive toward your next pass.": "Recibe hacia tu siguiente pase.",
  "Pass gently to a safe wall, receive across your body with the far foot.":
    "Pasa suavemente contra una pared segura y recibe cruzando el balón delante del cuerpo con el pie más alejado.",
  "Pass back with the other foot and alternate the direction of your first touch.":
    "Devuelve el pase con el otro pie y alterna la dirección del primer toque.",
  "Use a gentle feed from two walking steps away. Receive across with the far foot, stop the ball, then pass back with the other foot.":
    "Pasa suavemente desde dos pasos de distancia. Recibe cruzando con el pie más alejado, detén el balón y devuelve el pase con el otro pie.",
  "Receive across and pass back with the other foot without the extra sole stop. Reset after every return if the ball escapes one step.":
    "Recibe cruzando y devuelve el pase con el otro pie sin la parada adicional con la planta. Vuelve a colocarte después de cada rebote si el balón se aleja más de un paso.",
  "Look toward your receiving side before the wall return arrives, then receive and pass in two touches. Alternate the receiving side each feed.":
    "Mira hacia el lado de recepción antes de que llegue el rebote de la pared; recibe y pasa en dos toques. Alterna el lado de recepción en cada pase.",
  "Marker slalom": "Eslalon entre marcas",
  "Look one marker ahead.": "Mira la siguiente marca.",
  "Space four flat markers at least two walking steps apart.":
    "Coloca cuatro marcas planas separadas al menos dos pasos.",
  "Weave between them with small touches, turn at the end and return with the other foot leading.":
    "Zigzaguea entre ellas con toques cortos, gira al final y vuelve guiando con el otro pie.",
  "Practice for up to 45 seconds, then rest for 30 seconds. Reset as the movement needs; the block timer includes rests.":
    "Practica hasta 45 segundos y después descansa 30 segundos. Vuelve a colocarte cuando lo requiera el movimiento; el temporizador del bloque incluye los descansos.",
  "Walk around one widely spaced marker and stop before approaching the next.":
    "Camina alrededor de una marca con amplia separación y detente antes de acercarte a la siguiente.",
  "Link two widely spaced markers, alternating inside and outside touches, then stop.":
    "Enlaza dos marcas bien separadas, alternando toques con el interior y el exterior; después detén el balón.",
  "Look toward the next marker between controlled touches; retain the same wide spacing and walking pace.":
    "Mira la siguiente marca entre toques controlados; mantén la misma separación amplia y el ritmo de caminata.",
  "Carry and scan": "Conduce y observa",
  "Look up between touches.": "Levanta la mirada entre toques.",
  "Pick a clear lane and dribble slowly with the ball within one stride.":
    "Elige un pasillo despejado y conduce despacio con el balón a una zancada de distancia.",
  "Every three touches, lift your eyes to check the space, then stop and return.":
    "Cada tres toques, levanta la mirada para comprobar el espacio; después detente y vuelve.",
  "Walk with three close touches, stop the ball, then look ahead. Check the lane before returning; do not look away while off balance.":
    "Camina dando tres toques cortos, detén el balón y mira al frente. Comprueba el pasillo antes de volver; no apartes la mirada si pierdes el equilibrio.",
  "Look ahead after every three walking touches while the ball stays within one step. Stop at the end of your clear lane.":
    "Mira al frente cada tres toques a ritmo de caminata mientras el balón se mantiene a un paso. Detente al final del pasillo despejado.",
  "Choose a clear left or right exit before starting. After three close touches, look ahead, steer toward that exit and stop; keep walking pace.":
    "Elige una salida despejada a la izquierda o a la derecha antes de empezar. Después de tres toques cortos, mira al frente, dirige el balón hacia esa salida y detenlo; mantén el ritmo de caminata.",
  "Partner first touch": "Primer toque en pareja",
  "First touch into clear space.": "Primer toque hacia el espacio despejado.",
  "Ask your partner for gentle ground passes from a few steps away.":
    "Pide a tu compañero pases rasos suaves desde unos pasos de distancia.",
  "Receive to one side, pass back, then receive to the other side. Swap roles often.":
    "Recibe hacia un lado, devuelve el pase y recibe hacia el otro. Cambien de papel a menudo.",
  "Agree which side to receive on before each gentle feed. Receive, stop in balance, then return the pass; switch sides after each attempt.":
    "Acuerden el lado de recepción antes de cada pase suave. Recibe, detén el balón con equilibrio y devuelve el pase; cambia de lado después de cada intento.",
  "Alternate receiving sides and remove the extra sole stop: first touch to the side, second touch back to your partner.":
    "Alterna los lados de recepción y elimina la parada adicional con la planta: primer toque hacia un lado y segundo toque de vuelta al compañero.",
  "Before the gentle feed, the partner names left or right from your viewpoint. Receive to that clear side, then pass back; pause if the call is late.":
    "Antes del pase suave, el compañero indica izquierda o derecha desde tu perspectiva. Recibe hacia ese lado despejado y devuelve el pase; haz una pausa si la indicación llega tarde.",
  "Keeper soft catch": "Recepción suave del portero",
  "Eyes on the ball. Soften the catch.": "Mira el balón. Amortigua la recepción.",
  "Stand balanced on clear, level ground with room around you.":
    "Colócate con equilibrio sobre suelo despejado y nivelado, con espacio alrededor.",
  "Gently toss the ball from your hands only to face height. Catch it in front of your body with relaxed arms.":
    "Lanza suavemente el balón con las manos solo hasta la altura de la cara. Atrápalo delante del cuerpo con los brazos relajados.",
  "Bring it toward your chest and reset. Keep both feet grounded; no jumps or dives.":
    "Acércalo al pecho y vuelve a colocarte. Mantén ambos pies en el suelo; sin saltos ni estiradas.",
  "Use gentle self-tosses only. Stop if the ball or surface is slippery.":
    "Haz solo lanzamientos suaves para ti mismo. Detente si el balón o la superficie resbalan.",
  "One balanced repetition at a time. Work for up to 20 seconds, then rest for 20 seconds; rests stay inside the block.":
    "Una repetición con equilibrio cada vez. Practica hasta 20 segundos y después descansa 20 segundos; los descansos forman parte del bloque.",
  "Make one gentle self-toss to face height, catch softly and hold in balance before resetting.":
    "Haz un lanzamiento suave para ti mismo hasta la altura de la cara, atrapa suavemente y mantén el equilibrio antes de volver a colocarte.",
  "Repeat two gentle self-tosses, resetting your feet after each catch; keep the same toss height.":
    "Repite dos lanzamientos suaves para ti mismo, recolocando los pies después de cada recepción; mantén la misma altura de lanzamiento.",
  "Look toward a clear point before the self-toss, return your eyes to the ball and catch; stay grounded throughout.":
    "Mira un punto despejado antes del lanzamiento, vuelve a mirar el balón y atrápalo; mantén los pies en el suelo en todo momento.",
  "Keeper roll distribution": "Saque raso del portero",
  "Look at your receiver before rolling.":
    "Mira al receptor antes de hacer rodar el balón.",
  "Ask a partner to stand a few walking steps away in a clear lane.":
    "Pide a un compañero que se coloque a unos pasos en un pasillo despejado.",
  "Lower the ball close to the ground and roll it gently toward their feet. Stay balanced.":
    "Baja el balón cerca del suelo y hazlo rodar suavemente hacia sus pies. Mantén el equilibrio.",
  "Your partner returns a gentle ground pass. Stop it with your foot, pick it up after it stops, then switch rolling hands.":
    "Tu compañero devuelve un pase raso suave. Detén el balón con el pie, recógelo con las manos cuando esté parado y cambia la mano de lanzamiento.",
  "Keep the ball on the ground. No shots, collisions or diving.":
    "Mantén el balón en el suelo. Sin tiros, choques ni estiradas.",
  "Look at your partner, roll gently to their feet, then reset before receiving the return.":
    "Mira a tu compañero, haz rodar el balón suavemente hacia sus pies y vuelve a colocarte antes de recibir la devolución.",
  "Alternate rolling hands at the same short distance; wait for the ball to stop before picking it up.":
    "Alterna la mano de lanzamiento a la misma distancia corta; espera a que el balón se detenga antes de recogerlo.",
  "Ask your partner to take one small sideways step between repetitions. Look at their new position before your gentle ground roll.":
    "Pide a tu compañero que dé un paso corto de lado entre repeticiones. Mira su nueva posición antes de hacer rodar suavemente el balón por el suelo.",
  "12 close rolls per 30-second work round. Rest 15 seconds after each round. Slow down or rest sooner whenever control slips.":
    "12 rodadas cortas por ronda de 30 segundos de práctica. Descansa 15 segundos después de cada ronda. Reduce el ritmo o descansa antes si pierdes el control.",
  "18 close rolls per 30-second work round. Rest 15 seconds after each round. Slow down or rest sooner whenever control slips.":
    "18 rodadas cortas por ronda de 30 segundos de práctica. Descansa 15 segundos después de cada ronda. Reduce el ritmo o descansa antes si pierdes el control.",
  "24 close rolls per 30-second work round. Rest 15 seconds after each round. Slow down or rest sooner whenever control slips.":
    "24 rodadas cortas por ronda de 30 segundos de práctica. Descansa 15 segundos después de cada ronda. Reduce el ritmo o descansa antes si pierdes el control.",
  "20 quiet touches per 30-second work round. Rest 15 seconds after each round. Slow down or rest sooner whenever control slips.":
    "20 toques suaves por ronda de 30 segundos de práctica. Descansa 15 segundos después de cada ronda. Reduce el ritmo o descansa antes si pierdes el control.",
  "30 quiet touches per 30-second work round. Rest 15 seconds after each round. Slow down or rest sooner whenever control slips.":
    "30 toques suaves por ronda de 30 segundos de práctica. Descansa 15 segundos después de cada ronda. Reduce el ritmo o descansa antes si pierdes el control.",
  "40 quiet touches per 30-second work round. Rest 15 seconds after each round. Slow down or rest sooner whenever control slips.":
    "40 toques suaves por ronda de 30 segundos de práctica. Descansa 15 segundos después de cada ronda. Reduce el ritmo o descansa antes si pierdes el control.",
  "2 gates with close control per 30-second work round. Rest 20 seconds after each round. Slow down or rest sooner whenever control slips.":
    "2 puertas con control cercano por ronda de 30 segundos de práctica. Descansa 20 segundos después de cada ronda. Reduce el ritmo o descansa antes si pierdes el control.",
  "3 gates with close control per 30-second work round. Rest 20 seconds after each round. Slow down or rest sooner whenever control slips.":
    "3 puertas con control cercano por ronda de 30 segundos de práctica. Descansa 20 segundos después de cada ronda. Reduce el ritmo o descansa antes si pierdes el control.",
  "4 gates with close control per 30-second work round. Rest 20 seconds after each round. Slow down or rest sooner whenever control slips.":
    "4 puertas con control cercano por ronda de 30 segundos de práctica. Descansa 20 segundos después de cada ronda. Reduce el ritmo o descansa antes si pierdes el control.",
  "3 balanced turns per 30-second work round. Rest 15 seconds after each round. Slow down or rest sooner whenever control slips.":
    "3 giros con equilibrio por ronda de 30 segundos de práctica. Descansa 15 segundos después de cada ronda. Reduce el ritmo o descansa antes si pierdes el control.",
  "4 balanced turns per 30-second work round. Rest 15 seconds after each round. Slow down or rest sooner whenever control slips.":
    "4 giros con equilibrio por ronda de 30 segundos de práctica. Descansa 15 segundos después de cada ronda. Reduce el ritmo o descansa antes si pierdes el control.",
  "5 balanced turns per 30-second work round. Rest 15 seconds after each round. Slow down or rest sooner whenever control slips.":
    "5 giros con equilibrio por ronda de 30 segundos de práctica. Descansa 15 segundos después de cada ronda. Reduce el ritmo o descansa antes si pierdes el control.",
  "4 soft receptions per 30-second work round. Rest 15 seconds after each round. Slow down or rest sooner whenever control slips.":
    "4 recepciones suaves por ronda de 30 segundos de práctica. Descansa 15 segundos después de cada ronda. Reduce el ritmo o descansa antes si pierdes el control.",
  "6 soft receptions per 30-second work round. Rest 15 seconds after each round. Slow down or rest sooner whenever control slips.":
    "6 recepciones suaves por ronda de 30 segundos de práctica. Descansa 15 segundos después de cada ronda. Reduce el ritmo o descansa antes si pierdes el control.",
  "8 soft receptions per 30-second work round. Rest 15 seconds after each round. Slow down or rest sooner whenever control slips.":
    "8 recepciones suaves por ronda de 30 segundos de práctica. Descansa 15 segundos después de cada ronda. Reduce el ritmo o descansa antes si pierdes el control.",
  "4 passes to your partner’s foot per 30-second work round. Rest 15 seconds after each round. Slow down or rest sooner whenever control slips.":
    "4 pases al pie de tu compañero por ronda de 30 segundos de práctica. Descansa 15 segundos después de cada ronda. Reduce el ritmo o descansa antes si pierdes el control.",
  "6 passes to your partner’s foot per 30-second work round. Rest 15 seconds after each round. Slow down or rest sooner whenever control slips.":
    "6 pases al pie de tu compañero por ronda de 30 segundos de práctica. Descansa 15 segundos después de cada ronda. Reduce el ritmo o descansa antes si pierdes el control.",
  "8 passes to your partner’s foot per 30-second work round. Rest 15 seconds after each round. Slow down or rest sooner whenever control slips.":
    "8 pases al pie de tu compañero por ronda de 30 segundos de práctica. Descansa 15 segundos después de cada ronda. Reduce el ritmo o descansa antes si pierdes el control.",
  "10 weaker-foot touches per 30-second work round. Rest 15 seconds after each round. Slow down or rest sooner whenever control slips.":
    "10 toques con el pie menos hábil por ronda de 30 segundos de práctica. Descansa 15 segundos después de cada ronda. Reduce el ritmo o descansa antes si pierdes el control.",
  "16 weaker-foot touches per 30-second work round. Rest 15 seconds after each round. Slow down or rest sooner whenever control slips.":
    "16 toques con el pie menos hábil por ronda de 30 segundos de práctica. Descansa 15 segundos después de cada ronda. Reduce el ritmo o descansa antes si pierdes el control.",
  "22 weaker-foot touches per 30-second work round. Rest 15 seconds after each round. Slow down or rest sooner whenever control slips.":
    "22 toques con el pie menos hábil por ronda de 30 segundos de práctica. Descansa 15 segundos después de cada ronda. Reduce el ritmo o descansa antes si pierdes el control.",
  "3 gentle passes and collections per 30-second work round. Rest 15 seconds after each round. Slow down or rest sooner whenever control slips.":
    "3 pases suaves con recogida por ronda de 30 segundos de práctica. Descansa 15 segundos después de cada ronda. Reduce el ritmo o descansa antes si pierdes el control.",
  "4 gentle passes and collections per 30-second work round. Rest 15 seconds after each round. Slow down or rest sooner whenever control slips.":
    "4 pases suaves con recogida por ronda de 30 segundos de práctica. Descansa 15 segundos después de cada ronda. Reduce el ritmo o descansa antes si pierdes el control.",
  "5 gentle passes and collections per 30-second work round. Rest 15 seconds after each round. Slow down or rest sooner whenever control slips.":
    "5 pases suaves con recogida por ronda de 30 segundos de práctica. Descansa 15 segundos después de cada ronda. Reduce el ritmo o descansa antes si pierdes el control.",
  "20 balanced taps per 30-second work round. Rest 15 seconds after each round. Slow down or rest sooner whenever control slips.":
    "20 toques con equilibrio por ronda de 30 segundos de práctica. Descansa 15 segundos después de cada ronda. Reduce el ritmo o descansa antes si pierdes el control.",
  "30 balanced taps per 30-second work round. Rest 15 seconds after each round. Slow down or rest sooner whenever control slips.":
    "30 toques con equilibrio por ronda de 30 segundos de práctica. Descansa 15 segundos después de cada ronda. Reduce el ritmo o descansa antes si pierdes el control.",
  "40 balanced taps per 30-second work round. Rest 15 seconds after each round. Slow down or rest sooner whenever control slips.":
    "40 toques con equilibrio por ronda de 30 segundos de práctica. Descansa 15 segundos después de cada ronda. Reduce el ritmo o descansa antes si pierdes el control.",
  "4 clean V shapes per 30-second work round. Rest 15 seconds after each round. Slow down or rest sooner whenever control slips.":
    "4 figuras en V controladas por ronda de 30 segundos de práctica. Descansa 15 segundos después de cada ronda. Reduce el ritmo o descansa antes si pierdes el control.",
  "6 clean V shapes per 30-second work round. Rest 15 seconds after each round. Slow down or rest sooner whenever control slips.":
    "6 figuras en V controladas por ronda de 30 segundos de práctica. Descansa 15 segundos después de cada ronda. Reduce el ritmo o descansa antes si pierdes el control.",
  "8 clean V shapes per 30-second work round. Rest 15 seconds after each round. Slow down or rest sooner whenever control slips.":
    "8 figuras en V controladas por ronda de 30 segundos de práctica. Descansa 15 segundos después de cada ronda. Reduce el ritmo o descansa antes si pierdes el control.",
  "3 controlled turns per 30-second work round. Rest 15 seconds after each round. Slow down or rest sooner whenever control slips.":
    "3 giros controlados por ronda de 30 segundos de práctica. Descansa 15 segundos después de cada ronda. Reduce el ritmo o descansa antes si pierdes el control.",
  "4 controlled turns per 30-second work round. Rest 15 seconds after each round. Slow down or rest sooner whenever control slips.":
    "4 giros controlados por ronda de 30 segundos de práctica. Descansa 15 segundos después de cada ronda. Reduce el ritmo o descansa antes si pierdes el control.",
  "5 controlled turns per 30-second work round. Rest 15 seconds after each round. Slow down or rest sooner whenever control slips.":
    "5 giros controlados por ronda de 30 segundos de práctica. Descansa 15 segundos después de cada ronda. Reduce el ritmo o descansa antes si pierdes el control.",
  "6 touch pairs per 30-second work round. Rest 15 seconds after each round. Slow down or rest sooner whenever control slips.":
    "6 pares de toques por ronda de 30 segundos de práctica. Descansa 15 segundos después de cada ronda. Reduce el ritmo o descansa antes si pierdes el control.",
  "9 touch pairs per 30-second work round. Rest 15 seconds after each round. Slow down or rest sooner whenever control slips.":
    "9 pares de toques por ronda de 30 segundos de práctica. Descansa 15 segundos después de cada ronda. Reduce el ritmo o descansa antes si pierdes el control.",
  "12 touch pairs per 30-second work round. Rest 15 seconds after each round. Slow down or rest sooner whenever control slips.":
    "12 pares de toques por ronda de 30 segundos de práctica. Descansa 15 segundos después de cada ronda. Reduce el ritmo o descansa antes si pierdes el control.",
  "4 three-touch sequences and stops per 30-second work round. Rest 15 seconds after each round. Slow down or rest sooner whenever control slips.":
    "4 secuencias de tres toques con parada por ronda de 30 segundos de práctica. Descansa 15 segundos después de cada ronda. Reduce el ritmo o descansa antes si pierdes el control.",
  "6 three-touch sequences and stops per 30-second work round. Rest 15 seconds after each round. Slow down or rest sooner whenever control slips.":
    "6 secuencias de tres toques con parada por ronda de 30 segundos de práctica. Descansa 15 segundos después de cada ronda. Reduce el ritmo o descansa antes si pierdes el control.",
  "8 three-touch sequences and stops per 30-second work round. Rest 15 seconds after each round. Slow down or rest sooner whenever control slips.":
    "8 secuencias de tres toques con parada por ronda de 30 segundos de práctica. Descansa 15 segundos después de cada ronda. Reduce el ritmo o descansa antes si pierdes el control.",
  "3 soft receptions per 30-second work round. Rest 15 seconds after each round. Slow down or rest sooner whenever control slips.":
    "3 recepciones suaves por ronda de 30 segundos de práctica. Descansa 15 segundos después de cada ronda. Reduce el ritmo o descansa antes si pierdes el control.",
  "5 soft receptions per 30-second work round. Rest 15 seconds after each round. Slow down or rest sooner whenever control slips.":
    "5 recepciones suaves por ronda de 30 segundos de práctica. Descansa 15 segundos después de cada ronda. Reduce el ritmo o descansa antes si pierdes el control.",
  "3 clean cuts per 30-second work round. Rest 15 seconds after each round. Slow down or rest sooner whenever control slips.":
    "3 recortes precisos por ronda de 30 segundos de práctica. Descansa 15 segundos después de cada ronda. Reduce el ritmo o descansa antes si pierdes el control.",
  "4 clean cuts per 30-second work round. Rest 15 seconds after each round. Slow down or rest sooner whenever control slips.":
    "4 recortes precisos por ronda de 30 segundos de práctica. Descansa 15 segundos después de cada ronda. Reduce el ritmo o descansa antes si pierdes el control.",
  "5 clean cuts per 30-second work round. Rest 15 seconds after each round. Slow down or rest sooner whenever control slips.":
    "5 recortes precisos por ronda de 30 segundos de práctica. Descansa 15 segundos después de cada ronda. Reduce el ritmo o descansa antes si pierdes el control.",
  "3 controlled cuts per 30-second work round. Rest 15 seconds after each round. Slow down or rest sooner whenever control slips.":
    "3 recortes controlados por ronda de 30 segundos de práctica. Descansa 15 segundos después de cada ronda. Reduce el ritmo o descansa antes si pierdes el control.",
  "4 controlled cuts per 30-second work round. Rest 15 seconds after each round. Slow down or rest sooner whenever control slips.":
    "4 recortes controlados por ronda de 30 segundos de práctica. Descansa 15 segundos después de cada ronda. Reduce el ritmo o descansa antes si pierdes el control.",
  "5 controlled cuts per 30-second work round. Rest 15 seconds after each round. Slow down or rest sooner whenever control slips.":
    "5 recortes controlados por ronda de 30 segundos de práctica. Descansa 15 segundos después de cada ronda. Reduce el ritmo o descansa antes si pierdes el control.",
  "3 balanced exits per 30-second work round. Rest 15 seconds after each round. Slow down or rest sooner whenever control slips.":
    "3 salidas con equilibrio por ronda de 30 segundos de práctica. Descansa 15 segundos después de cada ronda. Reduce el ritmo o descansa antes si pierdes el control.",
  "4 balanced exits per 30-second work round. Rest 15 seconds after each round. Slow down or rest sooner whenever control slips.":
    "4 salidas con equilibrio por ronda de 30 segundos de práctica. Descansa 15 segundos después de cada ronda. Reduce el ritmo o descansa antes si pierdes el control.",
  "5 balanced exits per 30-second work round. Rest 15 seconds after each round. Slow down or rest sooner whenever control slips.":
    "5 salidas con equilibrio por ronda de 30 segundos de práctica. Descansa 15 segundos después de cada ronda. Reduce el ritmo o descansa antes si pierdes el control.",
  "3 protected turns per 30-second work round. Rest 15 seconds after each round. Slow down or rest sooner whenever control slips.":
    "3 giros con protección por ronda de 30 segundos de práctica. Descansa 15 segundos después de cada ronda. Reduce el ritmo o descansa antes si pierdes el control.",
  "4 protected turns per 30-second work round. Rest 15 seconds after each round. Slow down or rest sooner whenever control slips.":
    "4 giros con protección por ronda de 30 segundos de práctica. Descansa 15 segundos después de cada ronda. Reduce el ritmo o descansa antes si pierdes el control.",
  "5 protected turns per 30-second work round. Rest 15 seconds after each round. Slow down or rest sooner whenever control slips.":
    "5 giros con protección por ronda de 30 segundos de práctica. Descansa 15 segundos después de cada ronda. Reduce el ritmo o descansa antes si pierdes el control.",
  "3 controlled paths per 30-second work round. Rest 15 seconds after each round. Slow down or rest sooner whenever control slips.":
    "3 recorridos controlados por ronda de 30 segundos de práctica. Descansa 15 segundos después de cada ronda. Reduce el ritmo o descansa antes si pierdes el control.",
  "4 controlled paths per 30-second work round. Rest 15 seconds after each round. Slow down or rest sooner whenever control slips.":
    "4 recorridos controlados por ronda de 30 segundos de práctica. Descansa 15 segundos después de cada ronda. Reduce el ritmo o descansa antes si pierdes el control.",
  "5 controlled paths per 30-second work round. Rest 15 seconds after each round. Slow down or rest sooner whenever control slips.":
    "5 recorridos controlados por ronda de 30 segundos de práctica. Descansa 15 segundos después de cada ronda. Reduce el ritmo o descansa antes si pierdes el control.",
  "3 clean V shapes per 30-second work round. Rest 15 seconds after each round. Slow down or rest sooner whenever control slips.":
    "3 figuras en V controladas por ronda de 30 segundos de práctica. Descansa 15 segundos después de cada ronda. Reduce el ritmo o descansa antes si pierdes el control.",
  "5 clean V shapes per 30-second work round. Rest 15 seconds after each round. Slow down or rest sooner whenever control slips.":
    "5 figuras en V controladas por ronda de 30 segundos de práctica. Descansa 15 segundos después de cada ronda. Reduce el ritmo o descansa antes si pierdes el control.",
  "3 passes and controlled stops per 30-second work round. Rest 15 seconds after each round. Slow down or rest sooner whenever control slips.":
    "3 pases con paradas controladas por ronda de 30 segundos de práctica. Descansa 15 segundos después de cada ronda. Reduce el ritmo o descansa antes si pierdes el control.",
  "4 passes and controlled stops per 30-second work round. Rest 15 seconds after each round. Slow down or rest sooner whenever control slips.":
    "4 pases con paradas controladas por ronda de 30 segundos de práctica. Descansa 15 segundos después de cada ronda. Reduce el ritmo o descansa antes si pierdes el control.",
  "5 passes and controlled stops per 30-second work round. Rest 15 seconds after each round. Slow down or rest sooner whenever control slips.":
    "5 pases con paradas controladas por ronda de 30 segundos de práctica. Descansa 15 segundos después de cada ronda. Reduce el ritmo o descansa antes si pierdes el control.",
  "3 set-and-pass pairs per 30-second work round. Rest 15 seconds after each round. Slow down or rest sooner whenever control slips.":
    "3 secuencias de preparación y pase por ronda de 30 segundos de práctica. Descansa 15 segundos después de cada ronda. Reduce el ritmo o descansa antes si pierdes el control.",
  "4 set-and-pass pairs per 30-second work round. Rest 15 seconds after each round. Slow down or rest sooner whenever control slips.":
    "4 secuencias de preparación y pase por ronda de 30 segundos de práctica. Descansa 15 segundos después de cada ronda. Reduce el ritmo o descansa antes si pierdes el control.",
  "5 set-and-pass pairs per 30-second work round. Rest 15 seconds after each round. Slow down or rest sooner whenever control slips.":
    "5 secuencias de preparación y pase por ronda de 30 segundos de práctica. Descansa 15 segundos después de cada ronda. Reduce el ritmo o descansa antes si pierdes el control.",
  "3 passes through the gate per 30-second work round. Rest 15 seconds after each round. Slow down or rest sooner whenever control slips.":
    "3 pases entre las marcas por ronda de 30 segundos de práctica. Descansa 15 segundos después de cada ronda. Reduce el ritmo o descansa antes si pierdes el control.",
  "4 passes through the gate per 30-second work round. Rest 15 seconds after each round. Slow down or rest sooner whenever control slips.":
    "4 pases entre las marcas por ronda de 30 segundos de práctica. Descansa 15 segundos después de cada ronda. Reduce el ritmo o descansa antes si pierdes el control.",
  "5 passes through the gate per 30-second work round. Rest 15 seconds after each round. Slow down or rest sooner whenever control slips.":
    "5 pases entre las marcas por ronda de 30 segundos de práctica. Descansa 15 segundos después de cada ronda. Reduce el ritmo o descansa antes si pierdes el control.",
  "3 controlled receptions per 30-second work round. Rest 15 seconds after each round. Slow down or rest sooner whenever control slips.":
    "3 recepciones controladas por ronda de 30 segundos de práctica. Descansa 15 segundos después de cada ronda. Reduce el ritmo o descansa antes si pierdes el control.",
  "5 controlled receptions per 30-second work round. Rest 15 seconds after each round. Slow down or rest sooner whenever control slips.":
    "5 recepciones controladas por ronda de 30 segundos de práctica. Descansa 15 segundos después de cada ronda. Reduce el ritmo o descansa antes si pierdes el control.",
  "7 controlled receptions per 30-second work round. Rest 15 seconds after each round. Slow down or rest sooner whenever control slips.":
    "7 recepciones controladas por ronda de 30 segundos de práctica. Descansa 15 segundos después de cada ronda. Reduce el ritmo o descansa antes si pierdes el control.",
  "1 out-and-back runs per 45-second work round. Rest 30 seconds after each round. Slow down or rest sooner whenever control slips.":
    "1 recorridos de ida y vuelta por ronda de 45 segundos de práctica. Descansa 30 segundos después de cada ronda. Reduce el ritmo o descansa antes si pierdes el control.",
  "2 out-and-back runs per 45-second work round. Rest 30 seconds after each round. Slow down or rest sooner whenever control slips.":
    "2 recorridos de ida y vuelta por ronda de 45 segundos de práctica. Descansa 30 segundos después de cada ronda. Reduce el ritmo o descansa antes si pierdes el control.",
  "3 scans with close control per 30-second work round. Rest 20 seconds after each round. Slow down or rest sooner whenever control slips.":
    "3 miradas al espacio con control cercano por ronda de 30 segundos de práctica. Descansa 20 segundos después de cada ronda. Reduce el ritmo o descansa antes si pierdes el control.",
  "4 scans with close control per 30-second work round. Rest 20 seconds after each round. Slow down or rest sooner whenever control slips.":
    "4 miradas al espacio con control cercano por ronda de 30 segundos de práctica. Descansa 20 segundos después de cada ronda. Reduce el ritmo o descansa antes si pierdes el control.",
  "5 scans with close control per 30-second work round. Rest 20 seconds after each round. Slow down or rest sooner whenever control slips.":
    "5 miradas al espacio con control cercano por ronda de 30 segundos de práctica. Descansa 20 segundos después de cada ronda. Reduce el ritmo o descansa antes si pierdes el control.",
  "4 controlled first touches per 30-second work round. Rest 15 seconds after each round. Slow down or rest sooner whenever control slips.":
    "4 primeros toques controlados por ronda de 30 segundos de práctica. Descansa 15 segundos después de cada ronda. Reduce el ritmo o descansa antes si pierdes el control.",
  "6 controlled first touches per 30-second work round. Rest 15 seconds after each round. Slow down or rest sooner whenever control slips.":
    "6 primeros toques controlados por ronda de 30 segundos de práctica. Descansa 15 segundos después de cada ronda. Reduce el ritmo o descansa antes si pierdes el control.",
  "8 controlled first touches per 30-second work round. Rest 15 seconds after each round. Slow down or rest sooner whenever control slips.":
    "8 primeros toques controlados por ronda de 30 segundos de práctica. Descansa 15 segundos después de cada ronda. Reduce el ritmo o descansa antes si pierdes el control.",
};

export const drillInstructionsEs = {
  ...focusDrillInstructionsEs,
  ...expansionDrillInstructionsEs,
  "keeper-hold": {
    watch:
      "Atrapa un lanzamiento suave para ti mismo a la altura de la cara, con los brazos relajados y ambos pies en el suelo.",
    mistake:
      "Lanzar por encima de tu alcance. Baja el siguiente lanzamiento; mantén ambos pies en el suelo.",
  },
  "keeper-roll": {
    watch:
      "Haz rodar el balón cerca del suelo y detén la devolución con el pie antes de recogerlo.",
    mistake:
      "Agacharte para recoger una devolución en movimiento. Deja que el pie detenga primero el balón.",
  },
  sole: {
    watch: "Haz rodar el balón con la planta y detenlo con el pie contrario.",
    mistake:
      "Empujar demasiado lejos para detenerlo con comodidad. Acorta la rodada antes de cambiar de pie.",
  },
  inside: {
    watch: "Mantén cada toque con el interior entre los pies.",
    mistake:
      "Perseguir el balón hacia un lado. Toca más suavemente y vuelve a colocarte.",
  },
  gates: {
    watch:
      "Busca la siguiente puerta mientras el balón se mantiene a un paso de distancia.",
    mistake:
      "Entrar con prisa en la siguiente puerta. Reduce el ritmo y elige primero una ruta despejada.",
  },
  turn: {
    watch: "Arrastra hacia atrás con la planta; después gira y sigue el balón.",
    mistake:
      "Girar antes de controlar el arrastre. Detente y vuelve a colocarte antes de intentarlo otra vez.",
  },
  wall: {
    watch:
      "Amortigua la devolución para preparar el siguiente pase a un paso de distancia.",
    mistake:
      "Pasar con más fuerza de la que puedes controlar al recibir. Reduce la fuerza del pase.",
  },
  partner: {
    watch: "Pasa al pie de tu compañero y después da un paso de lado.",
    mistake: "Moverte antes de dirigir el pase. Termina el pase antes de dar el paso.",
  },
  weak: {
    watch: "Usa el pie menos hábil para los toques con el interior y el exterior.",
    mistake: "Corregir cada toque con el pie más hábil. Detente y reinicia más despacio.",
  },
  push: {
    watch: "Empuja con la suavidad suficiente para caminar detrás del balón y detenerlo.",
    mistake: "Golpear el balón fuera de tu alcance. Haz el siguiente empuje más corto.",
  },
  "toe-taps": {
    watch: "Alterna las plantas sobre el balón mientras permanece parado.",
    mistake: "Apoyar el peso sobre el balón. Toca suavemente y apoya el pie a su lado.",
  },
  "v-pull": {
    watch: "Usa el mismo pie para el arrastre hacia atrás y el empuje diagonal.",
    mistake:
      "Empujar hacia delante después del arrastre. Vuelve a colocarte y haz una salida diagonal corta.",
  },
  "l-turn": {
    watch:
      "Arrastra hacia atrás, toca por detrás de la pierna de apoyo y gira para recoger el balón.",
    mistake:
      "Estirarte por detrás de la pierna sin equilibrio. Acorta el arrastre y vuelve a colocar los pies.",
  },
  "inside-out": {
    watch: "Usa el interior y después el exterior del mismo pie.",
    mistake:
      "Cambiar de pie entre los dos toques. Detente y repite el par con un solo pie.",
  },
  "foundation-stop": {
    watch:
      "Después de tres toques con el interior, detén el balón y mantén el equilibrio.",
    mistake:
      "Reiniciar mientras el balón sigue rodando. Espera a que se detenga por completo.",
  },
  "receive-across": {
    watch:
      "Deja que el pie más alejado amortigüe el balón cruzándolo delante del cuerpo a un paso de distancia.",
    mistake:
      "Alejar el balón con el pie rígido. Hazlo rodar más suavemente y amortigua el contacto.",
  },
  "outside-cut": {
    watch: "Cambia de dirección con el exterior del pie y sigue el balón.",
    mistake:
      "Recortar más lejos de lo que puedes seguir caminando. Da un toque más corto.",
  },
  "inside-cut": {
    watch: "Apoya un pie junto al balón antes de que el otro lo recorte cruzando.",
    mistake:
      "Apoyar el pie en la trayectoria del balón. Detente y deja espacio a su lado para el recorte.",
  },
  "step-over": {
    watch: "Pasa un pie alrededor del balón y sal con el exterior del otro.",
    mistake:
      "Mover el balón durante el movimiento circular. Empieza con el balón parado y haz la bicicleta más despacio.",
  },
  "shield-turn": {
    watch:
      "Mantén el balón junto al pie más alejado mientras lo alejas con la planta y giras.",
    mistake: "Cruzar los pies durante el giro. Detente y da pasos más cortos.",
  },
  "weak-roll": {
    watch:
      "Usa la planta del pie menos hábil para el recorrido hacia delante, hacia un lado y hacia atrás.",
    mistake:
      "Bloquear la rodilla de apoyo al estirarte. Acorta el recorrido y mantén la rodilla flexible.",
  },
  "weak-v": {
    watch: "Arrastra y empuja en diagonal con el mismo pie menos hábil.",
    mistake:
      "Usar el pie más hábil para salir. Vuelve a colocarte y haz una V más corta.",
  },
  "weak-cut": {
    watch:
      "Usa el pie menos hábil para la aproximación, el recorte con el interior y la parada con la planta.",
    mistake:
      "Dejar que el recorte supere tu alcance de parada. Reduce el toque antes de repetir.",
  },
  "pass-brake": {
    watch: "Camina detrás del pase y frena con el interior del pie contrario.",
    mistake:
      "Pasar tan fuerte que necesitas perseguir el balón. Apunta solo a un par de pasos de distancia.",
  },
  "pass-angle": {
    watch: "Separa el balón de tus pies antes del pase diagonal.",
    mistake:
      "Pasar con el balón atrapado debajo del cuerpo. Repite primero el toque de preparación.",
  },
  "gate-pass": {
    watch: "Da un pase raso suave por el centro de las marcas.",
    mistake:
      "Añadir fuerza cuando falla el pase. Reduce el ritmo y apunta por el centro.",
  },
  "wall-open": {
    watch: "Recibe cruzando con el pie más alejado y devuelve el pase con el otro.",
    mistake:
      "Detener la devolución debajo del cuerpo. Amortigua el toque hacia tu siguiente pase.",
  },
  slalom: {
    watch: "Da toques cortos alrededor de cada marca y gira antes de volver.",
    mistake:
      "Dar un toque largo al pasar una marca. Recorre el trayecto caminando y aumenta la separación si lo necesitas.",
  },
  "carry-scan": {
    watch:
      "Levanta la mirada cada tres toques manteniendo el balón a una zancada de distancia.",
    mistake:
      "Levantar la mirada después de un toque fuerte. Conduce más despacio antes de levantar los ojos.",
  },
  "partner-first": {
    watch: "Recibe hacia un espacio despejado a un lado antes de devolver el pase.",
    mistake:
      "Dar un primer toque demasiado largo para pasar con comodidad. Pide una devolución más suave.",
  },
} as const;

export const drillMovementCaptionsEs = {
  ...expansionMovementCaptionsEs,
  sole: "Rodada con la planta de un lado a otro → parada con el pie contrario → cambio de pie.",
  inside: "Interior del pie izquierdo → interior del pie derecho → repetir.",
  gates: "Conduce entre las marcas, observa y elige otra puerta.",
  turn: "Toques hacia delante → arrastre hacia atrás con la planta → giro y seguimiento.",
  wall: "Pase a la pared → amortiguar la devolución → volver a colocarse.",
  partner: "Pasa al pie de tu compañero; da un paso lateral después del pase.",
  weak: "Usa solo el pie menos hábil para toques cortos con el interior y el exterior.",
  push: "Empuje con el interior → caminar detrás del balón → detener y cambiar de pie.",
  "toe-taps":
    "El balón permanece parado. Alterna toques con las plantas en la parte superior; apoya el pie al lado.",
  "v-pull":
    "Arrastre hacia atrás con la planta → empuje diagonal con el interior del mismo pie.",
  "l-turn":
    "Arrastre con la planta → toque detrás de la pierna de apoyo → giro para recoger.",
  "inside-out":
    "Interior y después exterior del mismo pie. Vuelve a colocarte y cambia de pie.",
  "foundation-stop":
    "Tres toques alternos con el interior → parada con la planta → equilibrio.",
  "receive-across":
    "Rodar hacia delante → paso al lado → amortiguar cruzando con el pie más alejado.",
  "outside-cut":
    "Dos toques hacia delante → recorte con el exterior → seguir la nueva dirección.",
  "inside-cut":
    "Dos toques hacia delante → apoyo al lado → recorte cruzado con el interior.",
  "step-over":
    "Un pie rodea el balón de dentro hacia fuera; el otro lo empuja para salir.",
  "shield-turn":
    "Mantén el cuerpo entre el defensor imaginario y el balón; aléjalo con la planta.",
  "weak-roll":
    "La planta del pie menos hábil guía hacia delante → hacia un lado → hacia atrás. Vuelve a colocarte.",
  "weak-v":
    "La planta del pie menos hábil arrastra hacia atrás; el mismo pie empuja en diagonal. Camina para volver a colocarte.",
  "weak-cut":
    "Dos toques con el pie menos hábil → recorte cruzado con el interior del mismo pie → parada con la planta.",
  "pass-brake": "Pase suave → caminar detrás → frenar con el interior del pie contrario.",
  "pass-angle": "Separar el balón de los pies → pase diagonal → caminar para recoger.",
  "gate-pass": "Pase suave por el centro de las marcas → recoger → alternar los pies.",
  "wall-open":
    "Pase a la pared → recepción cruzada con el pie más alejado → devolución con el otro pie.",
  slalom: "Zigzaguear entre cuatro marcas → girar al final → volver.",
  "carry-scan":
    "Conduce por un pasillo despejado. Levanta la mirada cada tres toques, detente y vuelve.",
  "partner-first":
    "Recibir hacia un lado → devolver el pase → recibir hacia el otro lado.",
} as const;
