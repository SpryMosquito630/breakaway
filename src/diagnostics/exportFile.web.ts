export async function exportDiagnosticFile(content: string) {
  const url = URL.createObjectURL(new Blob([content], { type: "application/json" }));
  const link = document.createElement("a");
  try {
    link.href = url;
    link.download = "breakaway-local-diagnostics.json";
    document.body.appendChild(link);
    link.click();
    return "Counts download requested.";
  } finally {
    link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }
}
