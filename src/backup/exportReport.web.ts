export async function exportProgressReport(html: string) {
  const url = URL.createObjectURL(new Blob([html], { type: "text/html;charset=utf-8" }));
  const link = document.createElement("a");
  try {
    link.href = url;
    link.download = "breakaway-practice-report.html";
    document.body.appendChild(link);
    link.click();
    return "Report download requested. Open the file to print or save as PDF.";
  } finally {
    link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }
}
