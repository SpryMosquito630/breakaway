/** Real browser download handoff; no claim that the user retained the file. */
export function downloadPackage(name: string, bytes: Uint8Array) {
  const url = URL.createObjectURL(
    new Blob([Uint8Array.from(bytes)], { type: "application/zip" }),
  );
  const link = document.createElement("a");
  try {
    link.href = url;
    link.download = name;
    document.body.appendChild(link);
    link.click();
  } finally {
    link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 60_000);
  }
}
