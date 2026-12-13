import type { Locale } from "./catalog";
import type { Achievement } from "../social/achievements";
const copy = {
  sharedLeagueJourney: [
    "League tiers and podium trophies require completed shared results.",
    "Los niveles de liga y los trofeos de podio requieren resultados compartidos completados.",
  ],
  blockedPlayers: ["Blocked players", "Jugadores bloqueados"],
  noBlockedPlayers: ["You have no blocked players.", "No tienes jugadores bloqueados."],
  tierPreview: ["League tier preview", "Vista previa de la liga"],
  refreshStandings: ["Refresh standings", "Actualizar clasificación"],
  continueVerification: [
    "Continue email verification",
    "Continuar verificación del correo",
  ],
  achievementSource: ["Saved practice achievement", "Logro de práctica guardada"],
  emailCode: ["Email code", "Código del correo"],
  verifyCode: ["Verify code", "Verificar código"],
  signInAgain: ["Sign in again", "Volver a iniciar sesión"],
  sendResetCode: ["Send reset code", "Enviar código de recuperación"],
  newPassword: ["New password", "Nueva contraseña"],
  savePassword: ["Save new password", "Guardar nueva contraseña"],
  findPlayersInLeague: [
    "Open the league to find and follow players.",
    "Abre la liga para buscar y seguir a jugadores.",
  ],
  playerAccount: ["Player account", "Cuenta de jugador"],
  playerProfile: ["Player profile", "Perfil de jugador"],
  trophyCase: ["Trophy case", "Vitrina de trofeos"],
  realPlayers: ["Players", "Jugadores"],
  starterProfileBody: [
    "Starter profile with illustrative XP. Following is unavailable.",
    "Perfil inicial con XP de ejemplo. No se puede seguir este perfil.",
  ],
  sharedUnavailable: [
    "Player connections are being set up. Your training and trophies stay available.",
    "Las conexiones entre jugadores se están configurando. Tu entrenamiento y tus trofeos siguen disponibles.",
  ],
  connectPlayers: ["Connect with players", "Conectar con jugadores"],
  leagueProfileUnavailable: [
    "League unavailable for this profile.",
    "La liga no está disponible para este perfil.",
  ],
  reviewSettings: ["Review settings", "Revisar ajustes"],
  signInToLeague: [
    "Sign in to join the weekly league.",
    "Inicia sesión para unirte a la liga semanal.",
  ],
  createPlayerProfile: ["Create player profile", "Crear perfil de jugador"],
  previewLeague: ["Preview league", "Vista previa de la liga"],
  leaguePreviewLabel: [
    "Preview · sample standings",
    "Vista previa · clasificación de ejemplo",
  ],
  closeLeaguePreview: ["Close preview", "Cerrar vista previa"],
  sampleProfileLabel: ["Preview · sample profile", "Vista previa · perfil de ejemplo"],
  sharedProgress: ["Overview", "Resumen"],
  sharedRatingsUnavailable: ["Ratings not shared", "Puntuaciones no compartidas"],
  earnedAchievements: ["Earned achievements", "Logros desbloqueados"],
  sharedAchievementsUnavailable: [
    "Shared achievements are unavailable.",
    "Los logros compartidos no están disponibles.",
  ],
  noSharedAchievements: ["No shared achievements yet.", "Aún no hay logros compartidos."],
  publicProgressError: [
    "Shared progress couldn't be loaded.",
    "No se pudo cargar el progreso compartido.",
  ],
  backToStandings: ["Back to standings", "Volver a la clasificación"],
  samplePlayer: ["Sample player", "Jugador de ejemplo"],
  savingTraining: ["Saving training…", "Guardando entrenamiento…"],
  trainingNotSaved: [
    "Training hasn't saved yet.",
    "El entrenamiento aún no se ha guardado.",
  ],
  signIn: ["Sign in", "Iniciar sesión"],
  signUp: ["Create account", "Crear cuenta"],
  signOut: ["Sign out", "Cerrar sesión"],
  email: ["Email", "Correo electrónico"],
  password: ["Password", "Contraseña"],
  passwordHint: ["Use at least 8 characters.", "Usa al menos 8 caracteres."],
  forgotPassword: ["Reset password", "Restablecer contraseña"],
  resetSent: [
    "Password reset requested. Check your email if an account uses this address.",
    "Se ha solicitado restablecer la contraseña. Revisa el correo si existe una cuenta con esta dirección.",
  ],
  verifyEmail: [
    "Verify your email to connect with players.",
    "Verifica tu correo electrónico para conectar con jugadores.",
  ],
  verificationSent: [
    "Verification email requested. Check your inbox and enter the code.",
    "Se ha solicitado un correo de verificación. Revisa tu bandeja e introduce el código.",
  ],
  resendVerification: ["Send verification email", "Enviar correo de verificación"],
  refreshAccount: ["Refresh account", "Actualizar cuenta"],
  handleTaken: [
    "That username is already taken. Choose another.",
    "Ese nombre de usuario ya está ocupado. Elige otro.",
  ],
  wrongCredentials: [
    "Check your email and password, then try again.",
    "Revisa tu correo y contraseña e inténtalo de nuevo.",
  ],
  invalidCode: [
    "That code is invalid or expired. Request a new code.",
    "Ese código no es válido o ha caducado. Solicita uno nuevo.",
  ],
  emailRateLimited: [
    "Too many email requests. Wait before requesting another email.",
    "Se han solicitado demasiados correos. Espera antes de pedir otro.",
  ],
  accountRateLimited: [
    "Too many account requests. Wait a few minutes and try again.",
    "Demasiadas solicitudes de cuenta. Espera unos minutos e inténtalo de nuevo.",
  ],
  emailNotConfirmed: [
    "Verify your email before signing in. Use Continue email verification to request another email.",
    "Verifica tu correo antes de iniciar sesión. Usa Continuar verificación para solicitar otro correo.",
  ],
  emailDelivery: [
    "Email delivery isn't ready. Try again later.",
    "El envío de correos aún no está listo. Inténtalo más tarde.",
  ],
  networkIssue: [
    "Couldn't connect. Check your connection and try again.",
    "No se pudo conectar. Revisa tu conexión e inténtalo de nuevo.",
  ],
  authError: [
    "The account action couldn't finish. Check your details and try again.",
    "No se pudo completar la acción. Revisa tus datos e inténtalo de nuevo.",
  ],
  publicAlias: ["Public name", "Nombre público"],
  handle: ["Username", "Nombre de usuario"],
  joinLeague: ["Join the leaderboard", "Unirse a la clasificación"],
  joinPrompt: [
    "Join the weekly leaderboard with a public nickname.",
    "Únete a la clasificación semanal con un apodo público.",
  ],
  joinBody: [
    "Choose a public name and username. Joining shares your chosen avatar, total XP, current streak, earned achievements, player-card ratings, league and Top 3 finishes. Your email, photo and private training notes stay private.",
    "Elige un nombre público y un nombre de usuario. Al unirte, compartes el avatar que elijas, tu XP total, racha actual, logros desbloqueados, puntuaciones de la tarjeta, liga y puestos entre los tres primeros. Tu correo, foto y notas privadas no se comparten.",
  ],
  aliasHint: [
    "Use a nickname; avoid your full name.",
    "Usa un apodo; evita tu nombre completo.",
  ],
  handleHint: [
    "3–24 letters, numbers or underscores.",
    "Entre 3 y 24 letras, números o guiones bajos.",
  ],
  updatePublic: ["Save public profile", "Guardar perfil público"],
  hideProfile: ["Hide public profile", "Ocultar perfil público"],
  hiddenProfile: [
    "Your profile is hidden from other players.",
    "Tu perfil está oculto para otros jugadores.",
  ],
  hiddenPlayer: [
    "This profile is private or unavailable.",
    "Este perfil es privado o no está disponible.",
  ],
  accountPrivate: [
    "Your account email is private. Public profiles use a name you choose.",
    "El correo de tu cuenta es privado. El perfil público usa un nombre que tú eliges.",
  ],
  profileSaved: ["Public profile saved.", "Perfil público guardado."],
  publicLoadError: [
    "Player details couldn't be loaded. Try again.",
    "No se pudieron cargar los datos del jugador. Inténtalo de nuevo.",
  ],
  syncingPractice: [
    "Syncing your saved practice…",
    "Sincronizando tu práctica guardada…",
  ],
  finishToSubmit: [
    "Your completed drill is in a saved session. Finish the session to submit it to League.",
    "Tu ejercicio completado está en una sesión guardada. Finaliza la sesión para enviarla a la Liga.",
  ],
  resumeSession: ["Resume saved session", "Continuar sesión guardada"],
  syncError: [
    "Practice XP hasn't synced yet. Retry when you're connected.",
    "La XP de práctica aún no se ha sincronizado. Reintenta cuando tengas conexión.",
  ],
  loadMore: ["Load more", "Cargar más"],
  emptyStandings: [
    "No shared results yet. Complete a drill after joining to get started.",
    "Aún no hay resultados compartidos. Completa un ejercicio después de unirte para empezar.",
  ],
  block: ["Block player", "Bloquear jugador"],
  unblock: ["Unblock player", "Desbloquear jugador"],
  blocked: [
    "Player blocked. Their profile and results are hidden from you.",
    "Jugador bloqueado. Su perfil y sus resultados se te han ocultado.",
  ],
  trainingStreak: ["Training streak", "Racha de entrenamiento"],
  currentStreak: ["Current streak", "Racha actual"],
  longestStreak: ["Longest streak", "Mejor racha"],
  streakExplanation: [
    "Completed practice days grow your streak. Rest days preserve it without adding a day. A missed scheduled training day resets the current streak after that day ends.",
    "Los días de práctica completada aumentan tu racha. Los días de descanso la conservan sin sumar. Si no entrenas en un día programado, la racha actual se reinicia cuando termina ese día.",
  ],
  practiceRecorded: ["Practice recorded", "Práctica registrada"],
  noPracticeRecorded: ["No completed practice", "Sin práctica completada"],
  streakSource: [
    "Only saved completed timed drills count. Your longest streak stays saved on this device.",
    "Solo cuentan los ejercicios cronometrados completados y guardados. Tu mejor racha se conserva en este dispositivo.",
  ],
  streakError: [
    "Your streak couldn't be saved. Try again.",
    "No se pudo guardar tu racha. Inténtalo de nuevo.",
  ],
  yourProfile: ["Your profile", "Tu perfil"],
  share: ["Share achievement", "Compartir logro"],
  sharing: ["Sharing…", "Compartiendo…"],
  shareError: [
    "This achievement couldn't be shared. Try again.",
    "No se pudo compartir este logro. Inténtalo de nuevo.",
  ],
  journey: ["Your league journey", "Tu camino en la liga"],
  cabinet: ["Your trophy cabinet", "Tu vitrina de trofeos"],
  currentLeague: ["Your current league", "Tu liga actual"],
  pastLeague: ["Part of your league journey", "Parte de tu camino en la liga"],
  reachLeague: [
    "Reach this league by finishing in the promotion zone.",
    "Llega a esta liga terminando en la zona de ascenso.",
  ],
  firstPodium: ["Your first podium is waiting.", "Tu primer podio te espera."],
  podiumBody: [
    "Podium trophies appear when completed shared league results are available.",
    "Los trofeos de podio aparecerán cuando haya resultados de ligas compartidas completadas.",
  ],
  recentWeeks: ["Recent weeks", "Semanas recientes"],
  close: ["Close", "Cerrar"],
  leagueDisclosure: [
    "Illustrative scores don’t affect rankings.",
    "Los puntos de ejemplo no afectan a la clasificación.",
  ],
  promotion: ["Top 11 advance", "Los 11 primeros ascienden"],
  demotion: ["Bottom 4 move down", "Los 4 últimos descienden"],
  promotionZone: ["Promotion zone", "Zona de ascenso"],
  demotionZone: ["Demotion zone", "Zona de descenso"],
  startWeeklyLeague: ["Train to join this week.", "Entrena para competir esta semana."],
  startTraining: ["Start training", "Empezar a entrenar"],
  trainAtYourPace: ["Train at your own pace.", "Entrena a tu ritmo."],
  weeklyProgress: ["Weekly progress", "Progreso semanal"],
  resets: ["Resets Monday at 00:00 UTC", "Se reinicia el lunes a las 00:00 UTC"],
  endsIn: ["Week ends in", "La semana termina en"],
  rank: ["Rank", "Posición"],
  searchHint: ["Search by name", "Buscar por nombre"],
  streak: ["Practice streak", "Racha de práctica"],
  awardSaveError: [
    "Trophies could not be saved. Tap to retry.",
    "No se pudieron guardar los trofeos. Toca para reintentar.",
  ],
  followers: ["Followers", "Seguidores"],
  following: ["Following", "Siguiendo"],
  league: ["League", "Liga"],
  achievements: ["Your trophy case", "Tus trofeos"],
  achievement: ["Achievement", "Logro"],
  achievementLevels: ["Levels", "Niveles"],
  nextLevel: ["Next level", "Siguiente nivel"],
  allLevelsComplete: ["All levels complete", "Todos los niveles completados"],
  achievementLevelBody: [
    "Each achievement grows with your saved completed practice. Reach the next target to level it up.",
    "Cada logro crece con tu práctica completada y guardada. Alcanza la siguiente meta para subir de nivel.",
  ],
  overview: ["Overview", "Resumen"],
  streakDay: ["day", "día"],
  streakDays: ["days", "días"],
  earned: ["Earned", "Conseguido"],
  locked: ["Locked", "Bloqueado"],
  practiceDays: ["Practice days", "Días de práctica"],
  lifetimeXP: ["Lifetime XP", "XP total"],
  totalXP: ["Total XP", "XP total"],
  topThreeFinishes: ["Top 3 finishes", "Veces en el top 3"],
  weeklyXP: ["Weekly XP", "XP semanal"],
  activeDays: ["Active days", "Días activos"],
  thisWeek: ["This week", "Esta semana"],
  standings: ["Standings", "Clasificación"],
  you: ["You", "Tú"],
  unranked: ["Unranked", "Sin clasificar"],
  local: ["On this device", "En este dispositivo"],
  networkUnavailable: [
    "Player connections are not available in this build.",
    "Las conexiones entre jugadores no están disponibles en esta versión.",
  ],
  followersUnavailable: [
    "Your follower count will appear when player connections are available.",
    "Tu número de seguidores aparecerá cuando las conexiones entre jugadores estén disponibles.",
  ],
  followingUnavailable: [
    "Find and follow real players when player connections are available.",
    "Busca y sigue a jugadores reales cuando las conexiones entre jugadores estén disponibles.",
  ],
  leaderboardUnavailable: [
    "Real-player standings are not connected yet. Your saved practice still counts toward your achievements.",
    "La clasificación de jugadores reales aún no está conectada. Tu práctica guardada sigue contando para tus logros.",
  ],
  noRank: ["No league placement yet", "Aún no hay posición en la liga"],
  rankingsBody: [
    "A league placement needs real shared results. No players or ranks are simulated here.",
    "Una posición en la liga requiere resultados reales compartidos. Aquí no se simulan jugadores ni posiciones.",
  ],
  practice: ["Go to Train", "Ir a Entrenar"],
  achievementBody: [
    "Complete timed drills to earn trophies. Progress comes from your saved completed practice.",
    "Completa ejercicios cronometrados para conseguir trofeos. El progreso proviene de tu práctica completada y guardada.",
  ],
  noFollowers: ["No followers yet", "Aún no tienes seguidores"],
  noFollowing: ["You aren't following anyone yet", "Aún no sigues a nadie"],
  findPlayers: ["Find players", "Buscar jugadores"],
  search: ["Search players", "Buscar jugadores"],
  retry: ["Try again", "Volver a intentar"],
  loading: ["Loading players…", "Cargando jugadores…"],
  loadError: [
    "Players couldn't be loaded. Try again.",
    "No se pudieron cargar los jugadores. Inténtalo de nuevo.",
  ],
  private: ["Private profile", "Perfil privado"],
  privateBody: [
    "This player hasn't shared their practice details.",
    "Este jugador no ha compartido sus datos de práctica.",
  ],
  follow: ["Follow", "Seguir"],
  unfollow: ["Unfollow", "Dejar de seguir"],
  saveError: [
    "Your change couldn't be saved. Try again.",
    "No se pudo guardar el cambio. Inténtalo de nuevo.",
  ],
  noResults: ["No players found", "No se encontraron jugadores"],
} as const;
export type SocialCopyKey = keyof typeof copy;
export function socialCopy(key: SocialCopyKey, locale: Locale) {
  return copy[key][locale === "es" ? 1 : 0];
}
export function achievementTitle(item: Achievement, locale: Locale) {
  const labels = {
    drills: ["Drill finisher", "Ejercicios completados"],
    days: ["Showing up", "Constancia"],
    minutes: ["Time on the ball", "Tiempo con el balón"],
    variety: ["Practice explorer", "Variedad de práctica"],
  };
  return labels[item.kind][locale === "es" ? 1 : 0];
}
export function achievementRequirement(item: Achievement, locale: Locale) {
  if (locale === "es")
    return {
      drills: `Completa ${item.target} ${item.target === 1 ? "ejercicio cronometrado" : "ejercicios cronometrados"}.`,
      days: `Practica en ${item.target} ${item.target === 1 ? "día" : "días distintos"}.`,
      minutes: `Completa ${item.target} minutos de ejercicios cronometrados.`,
      variety: `Completa ${item.target} ${item.target === 1 ? "ejercicio diferente" : "ejercicios diferentes"}.`,
    }[item.kind];
  return {
    drills: `Complete ${item.target} timed ${item.target === 1 ? "drill" : "drills"}.`,
    days: `Practice on ${item.target} different ${item.target === 1 ? "day" : "days"}.`,
    minutes: `Complete ${item.target} minutes of timed drills.`,
    variety: `Complete ${item.target} different ${item.target === 1 ? "drill" : "drills"}.`,
  }[item.kind];
}
export function achievementTier(tier: Achievement["tier"], locale: Locale) {
  const labels = {
    bronze: ["Bronze", "Bronce"],
    silver: ["Silver", "Plata"],
    gold: ["Gold", "Oro"],
    emerald: ["Emerald", "Esmeralda"],
    sapphire: ["Sapphire", "Zafiro"],
    diamond: ["Diamond", "Diamante"],
  };
  return labels[tier][locale === "es" ? 1 : 0];
}

export function achievementLevel(level: number, locale: Locale) {
  return `${locale === "es" ? "Nivel" : "Level"} ${level}`;
}

export function practicePlayerName(number: number, _locale: Locale) {
  return (
    [
      "Maya R.",
      "Theo K.",
      "Jordan B.",
      "Ari S.",
      "Luca M.",
      "Alex P.",
      "Sam D.",
      "Nico T.",
      "Charlie W.",
      "Dani L.",
      "Jamie C.",
      "Robin F.",
      "Ellis N.",
      "Casey H.",
      "Remy A.",
      "Taylor J.",
      "Morgan V.",
    ][number - 1] ?? ""
  );
}

export function leagueTierName(tier: string, locale: Locale) {
  const spanish: Record<string, string> = {
    Bronze: "Bronce",
    Silver: "Plata",
    Gold: "Oro",
    Sapphire: "Zafiro",
    Ruby: "Rubí",
    Emerald: "Esmeralda",
    Amethyst: "Amatista",
    Diamond: "Diamante",
    Summit: "Cumbre",
  };
  return locale === "es" ? (spanish[tier] ?? tier) : tier;
}

export function socialIssueKey(failure: unknown): SocialCopyKey {
  const message = (
    failure instanceof Error ? failure.message : String(failure ?? "")
  ).toLowerCase();
  const code =
    failure &&
    typeof failure === "object" &&
    "code" in failure &&
    typeof failure.code === "string"
      ? failure.code
      : "";
  if (
    code === "over_email_send_rate_limit" ||
    message.includes("too many email requests")
  )
    return "emailRateLimited";
  if (code === "over_request_rate_limit" || message.includes("too many account requests"))
    return "accountRateLimited";
  if (
    code === "email_not_confirmed" ||
    message.includes("verify your email, then sign in")
  )
    return "emailNotConfirmed";
  if (
    code === "email_address_not_authorized" ||
    /error sending (confirmation|recovery|magic link|email)/.test(message)
  )
    return "emailDelivery";
  if (
    message.includes("handle") &&
    (message.includes("taken") ||
      message.includes("unique") ||
      message.includes("exists"))
  )
    return "handleTaken";
  if (
    message.includes("email and password") ||
    message.includes("invalid login") ||
    message.includes("invalid_credentials")
  )
    return "wrongCredentials";
  if (
    message.includes("code") &&
    (message.includes("expired") || message.includes("invalid"))
  )
    return "invalidCode";
  if (
    message.includes("email delivery") ||
    message.includes("email_address_not_authorized")
  )
    return "emailDelivery";
  if (
    message.includes("network") ||
    message.includes("failed to fetch") ||
    message.includes("couldn't connect")
  )
    return "networkIssue";
  return "authError";
}

export function leagueTitle(tier: string, locale: Locale) {
  const name = leagueTierName(tier, locale);
  return locale === "es" ? `Liga ${name}` : `${name} League`;
}
