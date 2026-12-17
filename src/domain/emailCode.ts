/** Matches the existing Supabase Email OTP length, verified read-only December 13, 2026. */
export const emailCodeLength = 8;

export function sanitizeEmailCode(value: string) {
  return value.replace(/\D/g, "").slice(0, emailCodeLength);
}

/** Display only a small part of the local name; never put the full address in the code screen. */
export function maskedCodeEmail(value: string) {
  const email = value.trim();
  const at = email.lastIndexOf("@");
  if (at < 1 || at === email.length - 1) return "****";
  const prefix = Array.from(email.slice(0, at)).slice(0, 3).join("");
  return `${prefix}****@${email.slice(at + 1)}`;
}
