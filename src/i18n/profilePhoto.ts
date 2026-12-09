import type { Locale } from "./catalog";
import type { PhotoError } from "../profilePhoto/core";
export function profilePhotoCopy(
  key: "change" | "remove" | "title" | "removeError" | PhotoError,
  locale: Locale,
) {
  const copy = {
    change: ["Change profile photo", "Cambiar foto de perfil"],
    remove: ["Remove photo", "Eliminar foto"],
    title: ["Profile photo", "Foto de perfil"],
    read: [
      "Your saved photo could not be opened. Try again.",
      "No se pudo abrir tu foto guardada. Inténtalo de nuevo.",
    ],
    picker: [
      "The photo picker could not open. Try again.",
      "No se pudo abrir el selector de fotos. Inténtalo de nuevo.",
    ],
    permission: [
      "Photo access was not allowed. Choose a photo again, or check photo access in your device settings.",
      "No se permitió el acceso a las fotos. Elige una foto de nuevo o revisa el acceso en los ajustes del dispositivo.",
    ],
    invalid: [
      "Choose a JPEG, PNG, WebP or HEIC photo.",
      "Elige una foto JPEG, PNG, WebP o HEIC.",
    ],
    large: [
      "Choose a photo up to 10 MB and 64 megapixels.",
      "Elige una foto de hasta 10 MB y 64 megapíxeles.",
    ],
    save: [
      "Your photo could not be saved. Your previous photo is unchanged. Try again.",
      "No se pudo guardar tu foto. Tu foto anterior sigue igual. Inténtalo de nuevo.",
    ],
    removeError: [
      "Your photo could not be removed. Try again.",
      "No se pudo eliminar tu foto. Inténtalo de nuevo.",
    ],
    cleanup: [
      "Your new photo was saved. An older copy could not be cleared.",
      "Tu nueva foto se guardó. No se pudo borrar una copia anterior.",
    ],
    reset: [
      "Your photo could not be cleared. Try again.",
      "No se pudo eliminar tu foto. Inténtalo de nuevo.",
    ],
  } as const;
  return copy[key][locale === "es" ? 1 : 0];
}
