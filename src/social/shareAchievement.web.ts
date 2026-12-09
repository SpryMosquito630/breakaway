export async function shareAchievement(_title: string, message: string) {
  const url = URL.createObjectURL(
    new Blob([message], { type: "text/plain;charset=utf-8" }),
  );
  const link = document.createElement("a");
  try {
    link.href = url;
    link.download = "breakaway-achievement.txt";
    document.body.appendChild(link);
    link.click();
  } finally {
    link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }
}
