import type { Locale } from "./catalog";

export function guardianCoachCopy(locale: Locale) {
  return locale === "es"
    ? {
        handToParent: "Entrega el teléfono a tu madre, padre o tutor.",
        declaration:
          "Soy la madre, el padre o tutor de este jugador y permito su uso del Coach con OpenAI.",
        sharing:
          "OpenAI recibe las preguntas, respuestas recientes, posición y enfoque de entrenamiento para responder.",
        saved: "Incluir entrenamiento guardado",
        savedSummary: "Plan guardado y progreso reciente del entrenamiento. Opcional.",
        savedDetails:
          "Plan actual, 8 sesiones recientes y 12 pruebas autodeclaradas. Opcional.",
        localOnly:
          "Este permiso se guardará en la cuenta al iniciar sesión. No verifica la identidad del tutor.",
        accountDeclaration:
          "Se guarda una declaración en esta cuenta; no se verifica la identidad del tutor.",
        parentNeeded: "Un padre o tutor debe aprobar el Coach en línea.",
        review: "Revisar permiso del tutor",
        signIn: "Inicia sesión para guardar el permiso del tutor en esta cuenta.",
        accountOnly:
          "El permiso del tutor requiere una cuenta de jugador. No está disponible con una conexión de prueba privada.",
        unavailable: "El permiso del tutor no está disponible. Inténtalo más tarde.",
        approved: "Permiso del tutor guardado",
        notApproved: "Sin permiso del tutor",
        revoke: "Retirar permiso del tutor",
        revoked: "Permiso del tutor retirado",
        revokeFailed:
          "No se pudo retirar el permiso de la cuenta. Inténtalo de nuevo antes de usar el Coach.",
        savedNotAllowed: "El tutor no ha permitido compartir el entrenamiento guardado.",
      }
    : {
        handToParent: "Hand the phone to your parent or guardian.",
        declaration:
          "I am this player's parent or guardian and I approve their use of OpenAI Coach.",
        sharing:
          "OpenAI receives questions, recent replies, position and training focus to answer.",
        saved: "Include saved training",
        savedSummary: "Saved plan and recent training progress. Optional.",
        savedDetails:
          "Current plan, 8 recent sessions and 12 self-reported tests. Optional.",
        localOnly:
          "This permission will be saved to the account after sign-in. Guardian identity is not verified.",
        accountDeclaration:
          "A declaration is saved to this account; guardian identity is not verified.",
        parentNeeded: "A parent or guardian needs to approve online Coach.",
        review: "Review parent permission",
        signIn: "Sign in to save parent permission to this account.",
        accountOnly:
          "Parent permission needs a player account. It is unavailable through private test pairing.",
        unavailable: "Parent permission is unavailable. Try again later.",
        approved: "Parent permission saved",
        notApproved: "No parent permission",
        revoke: "Revoke parent permission",
        revoked: "Parent permission revoked",
        revokeFailed:
          "Account permission could not be revoked. Retry before using Coach again.",
        savedNotAllowed: "The parent has not allowed saved-training sharing.",
      };
}
