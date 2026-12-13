import type { Locale } from "./catalog";

export function accountEntryCopy(locale: Locale) {
  return locale === "es"
    ? {
        title: "Inicia sesión o regístrate",
        email: "Correo electrónico",
        clearEmail: "Borrar correo electrónico",
        continue: "Continuar",
        backToEmail: "Cambiar correo electrónico",
        codeTitle: "Revisa tu correo",
        codeRequest:
          "Si esta dirección puede recibir un código, lo encontrarás en tu correo.",
        resend: "Reenviar código",
        resendIn: (seconds: number) => `Reenviar en ${seconds} s`,
        recovery: "¿Problemas para iniciar sesión?",
        checking: "Espera…",
        sessionNotSaved:
          "Has iniciado sesión por ahora. No se pudo guardar la sesión en este dispositivo.",
      }
    : {
        title: "Log in or sign up",
        email: "Email",
        clearEmail: "Clear email",
        continue: "Continue",
        backToEmail: "Change email",
        codeTitle: "Check your email",
        codeRequest: "If this address can receive a code, check your inbox for it.",
        resend: "Resend code",
        resendIn: (seconds: number) => `Resend in ${seconds}s`,
        recovery: "Trouble signing in?",
        checking: "Please wait…",
        sessionNotSaved:
          "Signed in for now. Your session could not be saved on this device.",
      };
}
