export async function exportExchangeFile(content: string, kind: "progress" | "session") {
  const url = URL.createObjectURL(new Blob([content], { type: "application/json" }));
  const link = document.createElement("a");
  try {
    link.href = url;
    link.download = `breakaway-${kind}-${Date.now()}.json`;
    document.body.appendChild(link);
    link.click();
    return "File download requested.";
  } finally {
    link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }
}
