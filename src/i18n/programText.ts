import type { Locale } from "./catalog";

export const programCopyEs = {
  "Four-week programs": "Programas de cuatro semanas",
  "Program complete": "Programa completado",
  "Two sessions each week, using your usual days and time.":
    "Dos sesiones por semana, con tus días y duración habituales.",
  week: "semana",
  Week: "Semana",
  "sessions this week": "sesiones esta semana",
  "Starting check:": "Prueba inicial:",
  touches: "toques",
  "retest:": "repetición:",
  "repeat after week four": "repite tras la cuarta semana",
  ". Self-counted, separate from your skill ratings.":
    ". Recuento propio, independiente de tus valoraciones de habilidad.",
  "Your manual plan takes priority. Program progress is paused until you choose a generated plan.":
    "Tu plan manual tiene prioridad. El progreso del programa está en pausa hasta que elijas un plan generado.",
  "Resume program drills": "Reanudar ejercicios del programa",
  "Record your retest": "Registrar la repetición",
  "Record your starting checkpoint": "Registrar la prueba inicial",
  "Program weeks & setup": "Semanas y preparación del programa",
  "Keep your usual": "Mantén tu sesión habitual de",
  "-minute session, including the existing two-minute warm-up. Each drill uses its displayed work/rest rounds; resting counts within the block. No added time for later weeks.":
    " minutos, incluidos los dos minutos de calentamiento habituales. Cada ejercicio usa sus rondas indicadas de práctica y descanso; el descanso cuenta dentro del bloque. Las semanas posteriores no añaden tiempo.",
  "Training days:": "Días de entrenamiento:",
  "none available; edit your schedule or match days in Weekly planner":
    "ninguno disponible; edita tu horario o los días de partido en el planificador semanal",
  ". Complete two sessions on different days per stage and leave a rest day between where possible. With fewer available days, take longer. A new stage unlocks only after its preceding calendar week and both sessions, plus the starting checkpoint. Missed sessions need no catch-up.":
    ". Completa dos sesiones en días distintos por etapa y deja un día de descanso entre ellas cuando sea posible. Con menos días disponibles, dedica más semanas. Cada nueva etapa requiere que pase la semana anterior, completar ambas sesiones y registrar la prueba inicial. No hace falta recuperar sesiones perdidas.",
  "On rest days, match days or low-energy days, extra practice is optional and does not count toward the program. Match/low-energy practice stays capped at 10 minutes. Stop if you feel pain or unwell; younger players should use an adult-approved clear area.":
    "En días de descanso, partido o poca energía, la práctica extra es opcional y no cuenta para el programa. En días de partido o poca energía se limita a 10 minutos. Para si sientes dolor o malestar; los jugadores más jóvenes deben usar un área despejada aprobada por un adulto.",
  "Drills adapt to today’s equipment and space. Solo receiving and passing alternatives practice the component movement; they do not simulate an incoming pass, partner or match.":
    "Los ejercicios se adaptan al material y espacio de hoy. Las alternativas individuales de recepción y pase practican el movimiento; no simulan un pase recibido, un compañero ni un partido.",
  "Restart program": "Reiniciar programa",
  "Restart program?": "¿Reiniciar el programa?",
  "A fresh starting check and program counter replace this attempt. Practice history remains saved.":
    "Una nueva prueba inicial y un nuevo contador sustituyen este intento. Se conserva el historial de práctica.",
  Cancel: "Cancelar",
  Restart: "Reiniciar",
  "Use ordinary sessions": "Usar sesiones normales",
  "The app gives a 3–2–1 countdown, then 30 seconds. Count your own controlled touches; sound and vibration accompany the visible timer. Closing this section or leaving the screen cancels the check.":
    "La app hace una cuenta atrás de 3–2–1 y después cuenta 30 segundos. Cuenta tus toques controlados; el temporizador visible va acompañado de sonido y vibración. Cerrar esta sección o salir de la pantalla cancela la prueba.",
  "Get ready": "Prepárate",
  "Count controlled touches": "Cuenta los toques controlados",
  "Starting in": "Empieza en",
  "seconds left": "segundos restantes",
  "Cancel checkpoint": "Cancelar prueba",
  "30 seconds complete": "30 segundos completados",
  "Controlled touches in 30 seconds": "Toques controlados en 30 segundos",
  "Touch count · 0–999": "Número de toques · 0–999",
  "Save checkpoint": "Guardar prueba",
  "Try checkpoint again": "Repetir la prueba",
  "Check cancelled. Start again when ready; nothing was saved.":
    "Prueba cancelada. Empieza de nuevo cuando estés listo; no se ha guardado nada.",
  "Start 30-second checkpoint": "Empezar prueba de 30 segundos",
  "Use the same ball, shoes, surface and clear small area for both checks. After a gentle warm-up, start the built-in 30-second check. Count controlled inside-foot touches between your feet; count each contact once, pause the count when the ball escapes, and reset without rushing. Record one comfortable attempt. This is a personal practice check, not a rating or a race. Stop if you feel pain or unwell.":
    "Usa el mismo balón, calzado, superficie y área pequeña despejada en ambas pruebas. Tras un calentamiento suave, inicia la prueba integrada de 30 segundos. Cuenta los toques controlados entre los pies con el interior; cuenta cada contacto una vez, pausa el recuento si el balón se escapa y vuelve a empezar sin prisas. Registra un intento cómodo. Es una prueba personal de práctica, no una valoración ni una carrera. Para si sientes dolor o malestar.",
} as const;
export function programText(key: keyof typeof programCopyEs, locale: Locale) {
  return locale === "es" ? programCopyEs[key] : key;
}
