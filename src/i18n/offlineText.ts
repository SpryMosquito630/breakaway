import type { Locale } from "./catalog";
export const offlineCopyEs = {
  "Save a program for practice without internet.":
    "Guarda un programa para practicar sin internet.",
  "What is in the ZIP?": "¿Qué incluye el ZIP?",
  "Written guidance and all three practice stages are included for each program drill. Videos are licensed movement examples; missing examples stay marked. Credits and a SHA-256 file manifest travel with every package.":
    "Incluye instrucciones y las tres etapas de práctica de cada ejercicio del programa. Los vídeos son ejemplos de movimiento con licencia; se indican los ejemplos que faltan. Cada paquete incluye créditos y un manifiesto SHA-256 de archivos.",
  "Save the whole ZIP and extract it before opening index.html in a browser. Some phone file viewers cannot run HTML; use a desktop browser if needed. The package has its own timer and does not contain your personal history or schedule.":
    "Guarda el ZIP completo y extráelo antes de abrir index.html en un navegador. Algunos visores de archivos del móvil no pueden ejecutar HTML; usa un navegador de ordenador si hace falta. El paquete tiene su propio temporizador y no contiene tu historial ni horario personal.",
  "Files and your browser manage exported copies. Delete them there to reclaim their storage. Built-in app assets stay in the app.":
    "Archivos y tu navegador gestionan las copias exportadas. Elimínalas allí para recuperar espacio. El contenido incluido en la app permanece en ella.",
  "Written guidance and photos are included for every drill below. External video links need internet and do not fill these gaps.":
    "Cada ejercicio de abajo incluye instrucciones y fotos. Los enlaces externos a vídeos necesitan internet y no cubren estos ejemplos pendientes.",
  "Guide + photo · no bundled video": "Guía + foto · sin vídeo incluido",
  "All built-in drills": "Todos los ejercicios incluidos",
  "Guide + photo + video": "Guía + foto + vídeo",
  "Guide + photo": "Guía + foto",
  "Built-in content details": "Detalles del contenido incluido",
  "Built-in content is part of the app. Program ZIPs are separate exported copies. Video examples show a core movement; they do not demonstrate every program routine.":
    "El contenido incluido forma parte de la app. Los ZIP de programas son copias exportadas independientes. Los vídeos muestran un movimiento básico; no demuestran cada rutina del programa.",
  Videos: "Vídeos",
  "photos and posters": "fotos y portadas",
  ". Shared files counted once; text and app installation size excluded.":
    ". Los archivos compartidos se cuentan una vez; se excluyen el texto y el tamaño de instalación de la app.",
  "Program counts use unique drills across all four weeks. Shared media size by program:":
    "El recuento de programas usa ejercicios únicos de las cuatro semanas. Tamaño del contenido compartido por programa:",
  "Media ledger reviewed November 16, 2026. Native bundled assets are counted from their actual files. External source pages need internet.":
    "Inventario multimedia revisado el 16 de noviembre de 2026. Los archivos incluidos en la app nativa se cuentan según su tamaño real. Las páginas externas necesitan internet.",
  guides: "guías",
  "video examples": "ejemplos de vídeo",
  videos: "vídeos",
  media: "multimedia",
  "Preparing ZIP…": "Preparando ZIP…",
  Export: "Exportar",
  "Opening save options…": "Abriendo opciones para guardar…",
  "Writing the program and player…": "Escribiendo el programa y el reproductor…",
  "Preparing verified media": "Preparando contenido verificado",
  "Package media prepared": "Contenido del paquete preparado",
  "Cancel export": "Cancelar exportación",
  "Extract the ZIP, then open index.html. All four weeks, drill stages, photos and available videos work from that folder.":
    "Extrae el ZIP y abre index.html. Las cuatro semanas, las etapas de los ejercicios, las fotos y los vídeos disponibles funcionan desde esa carpeta.",
  "The exported program and player are in English.":
    "El programa y el reproductor exportados están en inglés.",
  "Package cancelled.": "Paquete cancelado.",
  "The package could not be exported. Try again.":
    "No se ha podido exportar el paquete. Inténtalo de nuevo.",
  "Try the export again when ready.": "Reintenta la exportación cuando estés listo.",
  "Share sheet closed. Save the ZIP in Files to keep your copy.":
    "Se ha cerrado el menú para compartir. Guarda el ZIP en Archivos para conservar tu copia.",
  "ZIP download requested. Your browser manages the downloaded copy.":
    "Se ha solicitado la descarga del ZIP. Tu navegador gestiona la copia descargada.",
  "File sharing is unavailable on this device.":
    "No se pueden compartir archivos en este dispositivo.",
  "There is not enough free storage for the temporary ZIP. Free some device storage, then try again.":
    "No hay espacio libre suficiente para el ZIP temporal. Libera espacio en el dispositivo e inténtalo de nuevo.",
  "A bundled asset is unavailable. Update the app, then retry.":
    "Falta un archivo incluido. Actualiza la app y reinténtalo.",
  "A bundled file has the wrong size. Update the app, then retry.":
    "Un archivo incluido tiene un tamaño incorrecto. Actualiza la app y reinténtalo.",
  "The ZIP could not be saved completely. Free device storage, then retry.":
    "No se ha podido guardar el ZIP completo. Libera espacio en el dispositivo y reinténtalo.",
  "A bundled asset is unavailable. Reload the app, then retry.":
    "Falta un archivo incluido. Recarga la app y reinténtalo.",
  "A bundled asset is outside this app. Reload the app, then retry.":
    "Un archivo incluido está fuera de esta app. Recarga la app y reinténtalo.",
  "A bundled file could not be read. Reload the app, then retry.":
    "No se ha podido leer un archivo incluido. Recarga la app y reinténtalo.",
  "Invalid bundled file size.": "El tamaño de un archivo incluido no es válido.",
  "A bundled file has the wrong size. Reload the app, then retry.":
    "Un archivo incluido tiene un tamaño incorrecto. Recarga la app y reinténtalo.",
  "This browser cannot stream the package files. Try a current browser.":
    "Este navegador no puede leer los archivos del paquete progresivamente. Prueba un navegador actualizado.",
  "A bundled file exceeded its allowed size.":
    "Un archivo incluido ha superado su tamaño permitido.",
  "A bundled file was incomplete. Reload the app, then retry.":
    "Un archivo incluido está incompleto. Recarga la app y reinténtalo.",
  "This package exceeds the 32 MB media limit.":
    "Este paquete supera el límite multimedia de 32 MB.",
  "Invalid package asset paths.": "Las rutas de los archivos del paquete no son válidas.",
} as const;
export function offlineText(key: keyof typeof offlineCopyEs, locale: Locale) {
  return locale === "es" ? offlineCopyEs[key] : key;
}
/** Known export results/errors only; never inspect program or player content. */
export function offlineStatus(value: string, locale: Locale, error = false) {
  if (locale === "en") return value;
  const suffix = " Try the export again when ready.";
  if (error && value.endsWith(suffix)) {
    const source = value.slice(0, -suffix.length);
    const translated = offlineCopyEs[source as keyof typeof offlineCopyEs];
    if (translated)
      return `${translated} ${offlineCopyEs["Try the export again when ready."]}`;
  }
  return (
    offlineCopyEs[value as keyof typeof offlineCopyEs] ??
    (error
      ? offlineCopyEs["The package could not be exported. Try again."]
      : offlineCopyEs[
          "ZIP download requested. Your browser manages the downloaded copy."
        ])
  );
}
