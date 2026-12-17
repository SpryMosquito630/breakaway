import type { Locale } from "./catalog";

export function accountEntryCopy(locale: Locale) {
  return locale === "es"
    ? {
        appleInstalled:
          "Para iniciar sesión con Apple, usa la app instalada de Breakaway en iPhone. Aquí puedes continuar con tu correo electrónico.",
        appleUnavailable:
          "El inicio de sesión con Apple no está disponible en este dispositivo. Continúa con tu correo electrónico.",
        password: "Contraseña",
        passwordTitle: "Inicia sesión con contraseña",
        passwordSignIn: "Iniciar sesión",
        passwordAlternative: "Iniciar sesión con contraseña",
        emailCodeInstead: "Usar un código por correo",
        passwordNote: "Si no has creado una contraseña, usa un código por correo.",
        or: "o",
        google: "Continuar con Google",
        apple: "Continuar con Apple",
        providerUnavailable: (provider: string) =>
          `${provider} todavía no está configurado en Breakaway. Continúa con tu correo electrónico.`,
        providerBuild:
          "Google y Apple necesitan la app instalada de Breakaway. Aquí, continúa con tu correo electrónico.",
        providerCancelled: "Inicio de sesión cancelado. Tu plan sigue aquí.",
        providerFailed:
          "No se pudo completar el inicio de sesión. Vuelve a intentarlo o usa tu correo electrónico.",
        required: "Inicia sesión para continuar con tu plan.",
        title: "Inicia sesión o regístrate",
        email: "Correo electrónico",
        clearEmail: "Borrar correo electrónico",
        continue: "Continuar",
        codeTitle: "Introduce el código de 8 dígitos",
        codeField: "Código de 8 dígitos",
        codeSentTo: (email: string) => `Tu código se envió a ${email}`,
        resend: "Reenviar código",
        resendIn: (seconds: number) => `Reenviar en ${seconds} s`,
        checking: "Espera…",
        sessionNotSaved:
          "Has iniciado sesión por ahora. No se pudo guardar la sesión en este dispositivo.",
      }
    : {
        appleInstalled:
          "For Apple sign-in, use the installed Breakaway iPhone app. Here, continue with email.",
        appleUnavailable:
          "Apple sign-in is unavailable on this device. Continue with email.",
        password: "Password",
        passwordTitle: "Sign in with password",
        passwordSignIn: "Sign in",
        passwordAlternative: "Sign in with password",
        emailCodeInstead: "Use an email code",
        passwordNote: "If you haven't set a password, use an email code.",
        or: "or",
        google: "Continue with Google",
        apple: "Continue with Apple",
        providerUnavailable: (provider: string) =>
          `${provider} is not set up in Breakaway yet. Continue with email.`,
        providerBuild:
          "Google and Apple need the installed Breakaway app. Here, continue with email.",
        providerCancelled: "Sign-in cancelled. Your plan is still here.",
        providerFailed: "Sign-in could not finish. Try again or continue with email.",
        required: "Sign in to continue with your plan.",
        title: "Log in or sign up",
        email: "Email",
        clearEmail: "Clear email",
        continue: "Continue",
        codeTitle: "Enter 8-digit code",
        codeField: "8-digit code",
        codeSentTo: (email: string) => `Your code was sent to ${email}`,
        resend: "Resend code",
        resendIn: (seconds: number) => `Resend in ${seconds}s`,
        checking: "Please wait…",
        sessionNotSaved:
          "Signed in for now. Your session could not be saved on this device.",
      };
}
