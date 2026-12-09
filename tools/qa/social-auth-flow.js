// Run only with Playwright CLI run-code --filename in an isolated headless context.
// Preview: EXPO_NO_DOTENV=1 EXPO_PUBLIC_SOCIAL_SUPABASE_URL=https://social-qa.invalid
// EXPO_PUBLIC_SOCIAL_SUPABASE_PUBLISHABLE_KEY=sb_publishable_test_for_local_qa
// npx expo start --web --port 8088 --localhost
// All account/profile responses below are local fixtures, never actual public users.
// prettier-ignore
async (page) => {
  const fullRegression = false; // Enable only for the complete follow/block/recovery run.
  page.setDefaultTimeout(15000);
  if (new URL(page.url()).port !== "8088")
    throw Error("QA requires its own preview on 8088");
  await page.routeWebSocket("**/*", (route) => route.close());
  const fixture = {
    verified: false,
    own: null,
    following: false,
    blocked: false,
    calls: [],
    unexpected: [],
  };
  page.__socialFixture = fixture;
  const meId = "11111111-1111-4111-8111-111111111111";
  const otherId = "22222222-2222-4222-8222-222222222222";
  const email = "social-fixture@example.invalid";
  const user = () => ({
    id: meId,
    email,
    ...(fixture.verified ? { email_confirmed_at: "2026-12-01T00:00:00Z" } : {}),
  });
  const session = () => ({
    user: user(),
    access_token: "fixture-access-token",
    refresh_token: "fixture-refresh-token",
    expires_in: 3600,
  });
  const own = () =>
    fixture.own && { ...fixture.own, followingCount: fixture.following ? 1 : 0 };
  const other = () => ({
    kind: "real",
    id: otherId,
    name: "Fixture River",
    handle: "fixture_river",
    avatarSeed: "qa-river",
    listed: true,
    followerCount: fixture.following ? 1 : 0,
    followingCount: 0,
    isFollowing: fixture.following,
    weeklyXp: 75,
    achievementCount: 0,
  });
  const list = (items) => ({ items, nextCursor: null });
  await page.unroute("**/*");
  await page.route("**/*", async (route) => {
    const request = route.request(),
      url = new URL(request.url());
    if (url.hostname === "localhost" && url.port === "8088") return route.continue();
    if (url.hostname !== "social-qa.invalid") {
      fixture.unexpected.push(url.origin);
      return route.abort();
    }
    const body = request.postDataJSON() ?? {};
    fixture.calls.push({
      path: url.pathname,
      method: request.method(),
      action: body.action,
      body,
    });
    let result = {},
      status = 200;
    if (url.pathname === "/auth/v1/signup") result = { user: user() };
    else if (url.pathname === "/auth/v1/token") {
      fixture.verified = true;
      result = session();
    } else if (url.pathname === "/auth/v1/verify") {
      fixture.verified = true;
      result = session();
    } else if (url.pathname === "/auth/v1/user") result = user();
    else if (["/auth/v1/recover", "/auth/v1/resend"].includes(url.pathname)) result = {};
    else if (url.pathname === "/rest/v1/rpc/breakaway_social_call") {
      const b = body.body ?? {};
      switch (body.action) {
        case "getPlayer":
          result = b.id === meId ? own() : fixture.blocked ? null : other();
          break;
        case "savePublicProfile":
          fixture.own = {
            kind: "real",
            id: meId,
            avatarSeed: "qa-me",
            followerCount: 0,
            followingCount: 0,
            isFollowing: false,
            weeklyXp: 20,
            achievementCount: 0,
            ...b,
          };
          result = own();
          break;
        case "getWeeklyLeaderboard":
          result = {
            ...list(
              fixture.own?.listed
                ? [
                    ...(!fixture.blocked ? [{ player: other(), xp: 75, rank: 1 }] : []),
                    { player: own(), xp: 20, rank: fixture.blocked ? 1 : 2 },
                  ]
                : [],
            ),
            start: "2026-11-30T00:00:00Z",
            end: "2026-12-07T00:00:00Z",
          };
          break;
        case "getFollowers":
          result = list(b.id === otherId && fixture.following ? [own()] : []);
          break;
        case "getFollowing":
          result = list((!b.id || b.id === meId) && fixture.following ? [other()] : []);
          break;
        case "setFollowing":
          fixture.following = b.desired;
          result = other();
          break;
        case "blockPlayer":
          fixture.blocked = true;
          fixture.following = false;
          result = null;
          break;
        case "unblockPlayer":
          fixture.blocked = false;
          result = null;
          break;
        case "getBlocked":
          result = list(fixture.blocked ? [other()] : []);
          break;
        case "listAchievements":
          result = [{id:"drills:1",kind:"drills",target:1,value:1,earnedAt:"2026-12-01T00:00:00Z"}];
          break;
        case "syncPractice":
          result = { accepted: b.events?.length ?? 0, weeklyXp: 20 };
          break;
        case "searchPlayers":
          result = list(fixture.blocked ? [] : [other()]);
          break;
        default:
          status = 400;
          result = { message: "Unexpected fixture action" };
          fixture.unexpected.push(body.action);
      }
    } else {
      status = 404;
      fixture.unexpected.push(url.pathname);
    }
    await route.fulfill({
      status,
      contentType: "application/json",
      headers: { "access-control-allow-origin": "*" },
      body: JSON.stringify(result),
    });
  });
  await page.setViewportSize({ width: 390, height: 844 });
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.evaluate(() => {
    localStorage.clear();
    sessionStorage.clear();
    localStorage.setItem(
      "breakaway-language-v1",
      JSON.stringify({ version: 1, locale: "en" }),
    );
    localStorage.setItem(
      "player-accelerator-v1",
      JSON.stringify({
        version: 1,
        onboarded: true,
        profile: {
          goal: "Passing",
          experience: "Some experience",
          days: ["Mon", "Wed", "Fri"],
          minutes: 15,
          gear: ["markers"],
          space: "Open space",
          ageBand: "adult",
        },
        onboardingAnswers: { name: "Alex" },
        plan: ["sole"],
        planCustomized: true,
        active: null,
        history: [],
        benchmarks: [],
      }),
    );
  });
  await page.reload();
  await page.getByRole("tab", { name: "League", exact: true }).waitFor();
  const results = [];
  for (const locale of ["en", "es"]) {
    const es = locale === "es",
      width = es ? 320 : 390;
    const t = (en, spanish) => (es ? spanish : en);
    const button = (name) => page.getByRole("button", { name, exact: true });
    const click = async (name) => {
      await button(name).click();
    };
    const snap = async (state) => {
      if (await page.evaluate(() => document.documentElement.scrollWidth > innerWidth))
        throw Error("Horizontal overflow: " + state + " " + locale);
      await page.screenshot({
        path: `output/playwright/social-auth-${state}-${locale}-${width}.png`,
        fullPage: true,
      });
    };
    if (es) {
      fixture.verified = false;
      fixture.own = null;
      fixture.following = false;
      fixture.blocked = false;
      await page.evaluate(() => {
        sessionStorage.clear();
        localStorage.setItem(
          "breakaway-language-v1",
          JSON.stringify({ version: 1, locale: "es" }),
        );
      });
      await page.setViewportSize({ width, height: 760 });
      await page.reload();
    }
    const profileSavesBefore = fixture.calls.filter(c=>c.action==="savePublicProfile").length;
    await page.getByRole("tab", { name: t("League", "Liga"), exact: true }).click();
    await click(t("Connect with players", "Conectar con jugadores"));
    await snap("signin");
    await click(t("Create account", "Crear cuenta"));
    await page
      .getByRole("textbox", { name: t("Email", "Correo electrónico"), exact: true })
      .fill(email);
    await page
      .getByRole("textbox", { name: t("Password", "Contraseña"), exact: true })
      .fill("FixturePassword123");
    await click(t("Create account", "Crear cuenta"));
    await page
      .getByRole("heading", {
        name: t(
          "Verify your email to connect with players.",
          "Verifica tu correo electrónico para conectar con jugadores.",
        ),
        exact: true,
      })
      .waitFor();
    if (
      fixture.calls.filter((c) => c.action === "savePublicProfile").length !==
      profileSavesBefore
    )
      throw Error("Unexpected automatic profile opt-in");
    await snap("pending-verification");
    if(await page.evaluate(()=>sessionStorage.getItem("breakaway-social-account-v1"))) throw Error("Pending signup unexpectedly persisted a session");
    await page.reload();
    await page.getByRole("tab", { name: t("League", "Liga"), exact: true }).click();
    await click(t("Connect with players", "Conectar con jugadores"));
    await button(t("Continue email verification", "Continuar verificación del correo")).waitFor();
    await click(t("Continue email verification", "Continuar verificación del correo"));
    const resumeEmail = page.getByRole("textbox", { name: t("Email", "Correo electrónico"), exact: true });
    if(await resumeEmail.inputValue() !== "") throw Error("Restarted anonymous verification should start with a blank email");
    await resumeEmail.fill(email);
    await click(t("Send verification email", "Enviar correo de verificación"));
    await page.getByText(t("Verification email requested. Check your inbox and enter the code.", "Se ha solicitado un correo de verificación. Revisa tu bandeja e introduce el código."),{exact:true}).waitFor();
    const resend = fixture.calls.filter(c=>c.path==="/auth/v1/resend").at(-1);
    if(resend?.body?.email !== email || resend?.body?.type !== "signup") throw Error("Resume resend did not use the explicit email");
    await snap("resume-email-code");
    await page
      .getByRole("textbox", { name: t("Email code", "Código del correo"), exact: true })
      .fill("123456");
    await click(t("Verify code", "Verificar código"));
    const alias = page.getByRole("textbox", {
      name: t("Public name", "Nombre público"),
      exact: true,
    });
    await alias.waitFor();
    if ((await alias.inputValue()) !== "")
      throw Error("Public alias copied from local Alex");
    if (
      (await page
        .getByRole("textbox", { name: t("Username", "Nombre de usuario"), exact: true })
        .inputValue()) !== ""
    )
      throw Error("Username was autofilled");
    await snap("public-opt-in");
    await alias.fill("Fixture Sprout");
    await page
      .getByRole("textbox", { name: t("Username", "Nombre de usuario"), exact: true })
      .fill("fixture_sprout");
    await click(t("Join the leaderboard", "Unirse a la clasificación"));
    await button(t("Hide public profile", "Ocultar perfil público")).waitFor();
    await snap("account");
    await click(t("League", "Liga"));
    await button("1, Fixture River, 75 XP").waitFor();
    if (
      (await page
        .getByRole("button", { name: es ? /^Práctica,/ : /^Practice,/ })
        .count()) !== 10
    )
      throw Error("Demo cohort not ten");
    await snap("league");
    await click(t("Bronze, League tier preview", "Bronce, Vista previa de la liga"));
    await page.getByRole("heading",{name:t("Your league journey", "Tu camino en la liga"),exact:true}).waitFor();
    await page.getByText(t("League tier preview", "Vista previa de la liga"),{exact:true}).waitFor();
    if(await page.getByText(t("Your current league", "Tu liga actual"),{exact:true}).count()) throw Error("Joined profile incorrectly claims a current Bronze tier");
    await snap("joined-tier-preview");
    await click(t("Close", "Cerrar"));
    if(!fullRegression) {
      await page.getByRole("tab", {name:t("Progress", "Progreso"), exact:true}).click();
      await page.getByRole("button",{name:t("Drill finisher, Bronze, Earned, 1/1", "Ejercicios completados, Bronce, Conseguido, 1/1"),exact:true}).click();
      const body = t("Complete timed drills to earn trophies. Progress comes from your saved completed practice.", "Completa ejercicios cronometrados para conseguir trofeos. El progreso proviene de tu práctica completada y guardada.");
      await page.getByText(body,{exact:true}).waitFor();
      await snap("cloud-earned");
      results.push({locale,width,resumedVerificationAfterReload:true,explicitEmailResend:true,aliasInitiallyBlank:true,explicitPublicOptIn:true,joinedBronzeIsPreview:true,cloudEarnedNeutralCopy:true});
      continue;
    }
    await page
      .getByRole("button", { name: es ? /^Práctica,/ : /^Practice,/ })
      .first()
      .click();
    if (await page.getByRole("button", { name: es ? /^Seguir / : /^Follow / }).count())
      throw Error("Demo exposes follow");
    await click(t("Back", "Atrás"));
    await click("1, Fixture River, 75 XP");
    await button(t("Follow Fixture River", "Seguir Fixture River")).waitFor();
    await snap("profile");
    await click(t("Follow Fixture River", "Seguir Fixture River"));
    await button(t("1 Followers", "1 Seguidores")).waitFor();
    await button(t("Unfollow Fixture River", "Dejar de seguir Fixture River")).waitFor();
    await snap("following");
    await click(t("1 Followers", "1 Seguidores"));
    await button("Fixture Sprout").waitFor();
    await snap("followers-list");
    await click(t("Back", "Atrás"));
    await click(t("Back", "Atrás"));
    await page.getByRole("tab", { name: t("Progress", "Progreso"), exact: true }).click();
    await button(t("1 Following", "1 Siguiendo")).waitFor();
    await click(t("1 Following", "1 Siguiendo"));
    await button("Fixture River").waitFor();
    await snap("following-list");
    await click("Fixture River");
    await click(t("Unfollow Fixture River", "Dejar de seguir Fixture River"));
    await button(t("0 Followers", "0 Seguidores")).waitFor();
    await click(t("Block player", "Bloquear jugador"));
    await button(t("Unblock player", "Desbloquear jugador")).waitFor();
    await snap("blocked-profile");
    await click(t("Back", "Atrás"));
    await click(t("Back", "Atrás"));
    await click(t("Settings", "Ajustes"));
    await click(t("Player account", "Cuenta de jugador"));
    await click(t("Blocked players", "Jugadores bloqueados"));
    await button(
      t("Unblock player Fixture River", "Desbloquear jugador Fixture River"),
    ).waitFor();
    await snap("blocked-list");
    await click(t("Unblock player Fixture River", "Desbloquear jugador Fixture River"));
    await page
      .getByText(t("You have no blocked players.", "No tienes jugadores bloqueados."), {
        exact: true,
      })
      .waitFor();
    await click(t("Back", "Atrás"));
    await click(t("Hide public profile", "Ocultar perfil público"));
    await page
      .getByText(
        t(
          "Your profile is hidden from other players.",
          "Tu perfil está oculto para otros jugadores.",
        ),
        { exact: true },
      )
      .last()
      .waitFor();
    await snap("hidden");
    await click(t("Sign out", "Cerrar sesión"));
    await button(t("Create account", "Crear cuenta")).waitFor();
    if (
      await page
        .getByRole("heading", { name: t("Create account", "Crear cuenta"), exact: true })
        .count()
    )
      await click(t("Sign in", "Iniciar sesión"));
    await page
      .getByRole("textbox", { name: t("Email", "Correo electrónico"), exact: true })
      .fill(email);
    await page
      .getByRole("textbox", { name: t("Password", "Contraseña"), exact: true })
      .fill("FixturePassword123");
    await click(t("Sign in", "Iniciar sesión"));
    await button(t("Sign out", "Cerrar sesión")).waitFor();
    await click(t("Sign out", "Cerrar sesión"));
    await click(t("Reset password", "Restablecer contraseña"));
    await page
      .getByRole("textbox", { name: t("Email", "Correo electrónico"), exact: true })
      .fill(email);
    await click(t("Send reset code", "Enviar código de recuperación"));
    await page
      .getByRole("textbox", { name: t("Email code", "Código del correo"), exact: true })
      .waitFor();
    await snap("reset-code");
    await page
      .getByRole("textbox", { name: t("Email code", "Código del correo"), exact: true })
      .fill("654321");
    await page
      .getByRole("textbox", { name: t("New password", "Nueva contraseña"), exact: true })
      .fill("ReplacementFixture123");
    await click(t("Save new password", "Guardar nueva contraseña"));
    await button(t("Sign out", "Cerrar sesión")).waitFor();
    await click(t("Sign out", "Cerrar sesión"));
    results.push({
      locale,
      width,
      aliasInitiallyBlank: true,
      signupVerification: true,
      followCountsAndList: true,
      unfollow: true,
      blockListUnblock: true,
      hide: true,
      signIn: true,
      passwordRecovery: true,
    });
  }
  if (fixture.unexpected.length)
    throw Error(
      "Unexpected external calls/actions: " + JSON.stringify(fixture.unexpected),
    );
  return {
    results,
    requestCount: fixture.calls.length,
    actions: [...new Set(fixture.calls.map((c) => c.action || c.path))],
    allCloudRequestsIntercepted: true,
  };
}
