import type { Locale } from "./catalog";
/** Fixed local I/O outcomes only. Never use for notes, imported labels or AI replies. */
const notices = {
  "Video unavailable. Check your connection and retry.":
    "Vídeo no disponible. Comprueba la conexión y vuelve a intentarlo.",
  "File sharing is unavailable on this device.":
    "Este dispositivo no permite compartir archivos.",
  "Share sheet closed. Save the file to keep a backup.":
    "Se ha cerrado la ventana de compartir. Guarda el archivo para conservar una copia.",
  "Backup download requested.": "Descarga de la copia solicitada.",
  "Share sheet closed. Save the PDF to keep your report.":
    "Se ha cerrado la ventana de compartir. Guarda el PDF para conservar el informe.",
  "Report download requested. Open the file to print or save as PDF.":
    "Descarga del informe solicitada. Abre el archivo para imprimirlo o guardarlo como PDF.",
  "Share sheet closed. Save or send the file to share it.":
    "Se ha cerrado la ventana de compartir. Guarda o envía el archivo para compartirlo.",
  "File download requested.": "Descarga del archivo solicitada.",
  "Counts download requested.": "Descarga de los recuentos solicitada.",
  "Share sheet closed. Save the file to keep your counts.":
    "Se ha cerrado la ventana de compartir. Guarda el archivo para conservar los recuentos.",
  "Saved data could not be read. Your other training data is unchanged.":
    "No se han podido leer los datos guardados. El resto de tu entrenamiento se conserva.",
  "Changes could not be saved. Keep the app open and try again.":
    "No se han podido guardar los cambios. Mantén abierta la aplicación e inténtalo de nuevo.",
  "Appearance could not be loaded.": "No se ha podido cargar la apariencia.",
  "Appearance could not be saved.": "No se ha podido guardar la apariencia.",
  "Choose a backup under 5 MB.": "Elige una copia de menos de 5 MB.",
  "Choose a training backup under 5 MB.":
    "Elige una copia del entrenamiento de menos de 5 MB.",
  "This file is not valid JSON.": "Este archivo no contiene JSON válido.",
  "Choose a Breakaway training backup, version 1.":
    "Elige una copia de entrenamiento de Breakaway, versión 1.",
  "The backup has incomplete training preferences. Your current training is unchanged.":
    "La copia tiene preferencias incompletas. Tu entrenamiento actual se conserva.",
  "This file could not be read.": "No se ha podido leer este archivo.",
  "Choose an exchange file under 128 KB.":
    "Elige un archivo de intercambio de menos de 128 KB.",
  "Choose a Coach exchange file under 128 KB.":
    "Elige un archivo de intercambio con el entrenador de menos de 128 KB.",
  "This exchange file could not be read.":
    "No se ha podido leer el archivo de intercambio.",
  "Choose a Breakaway progress-sharing file, version 1.":
    "Elige un archivo de progreso compartido de Breakaway, versión 1.",
  "The shared session history is invalid.": "El historial compartido no es válido.",
  "The shared test results are invalid.": "Los resultados compartidos no son válidos.",
  "The shared plan is invalid.": "El plan compartido no es válido.",
  "Choose at least one type of progress to share.":
    "Elige al menos un tipo de progreso para compartir.",
  "Choose a Breakaway session file with 1–8 unique drills and a supported duration.":
    "Elige un archivo de sesión de Breakaway con 1–8 ejercicios distintos y una duración admitida.",
  "Finish your current session before using another plan.":
    "Finaliza la sesión actual antes de usar otro plan.",
  "Write a note or a next step before saving.":
    "Escribe una nota o un siguiente paso antes de guardar.",
  "This practice session is no longer available.":
    "Esta sesión de práctica ya no está disponible.",
  "Your notebook has 200 entries. Delete an old note before adding another.":
    "Tu cuaderno tiene 200 notas. Borra una antes de añadir otra.",
  "Download requested. If you cancelled it, choose Export my data again. Your saved data is unchanged.":
    "Descarga solicitada. Si la cancelaste, elige Exportar mis datos de nuevo. Tus datos guardados se conservan.",
  "Share sheet closed. If you cancelled or did not save a copy, choose Export my data again. Your saved data is unchanged.":
    "Se ha cerrado la ventana de compartir. Si cancelaste o no guardaste la copia, elige Exportar mis datos de nuevo. Tus datos se conservan.",
  "Could not export raw data. Try again. Your saved data is unchanged.":
    "No se han podido exportar los datos originales. Inténtalo de nuevo. Los datos guardados se conservan.",
  "Cancelled. Your saved data is unchanged.":
    "Cancelado. Tus datos guardados se conservan.",
  "Could not start fresh safely. Try again.":
    "No se ha podido empezar de nuevo de forma segura. Inténtalo de nuevo.",
  "Demo unavailable. Follow the instructions and movement diagram below.":
    "Ejemplo no disponible. Sigue las instrucciones y el esquema de movimiento.",
  "Could not load the demo. Retry or follow the written steps.":
    "No se ha podido cargar el ejemplo. Reinténtalo o sigue los pasos escritos.",
  "YouTube demo unavailable. Try again or open the original.":
    "El ejemplo de YouTube no está disponible. Reinténtalo o abre el original.",
  "Could not open YouTube. Check your connection and try again.":
    "No se ha podido abrir YouTube. Comprueba la conexión e inténtalo de nuevo.",
} as const;
export function presentLocalNotice(value: string, locale: Locale) {
  return locale === "es" && Object.prototype.hasOwnProperty.call(notices, value)
    ? notices[value as keyof typeof notices]
    : value;
}
