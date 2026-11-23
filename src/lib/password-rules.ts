// Shared by /set-password and /profile — AU-13: 12+ characters, not a common/known-breached
// password. The common-password list here is illustrative, not the real deny-list (that
// belongs behind a breached-password check at M8 hardening, per NFR/security pass).
const COMMON = new Set(["password123", "123456789012", "qwertyuiopas", "letmeinletmein"]);

export function passwordRuleProblem(pw: string): string | null {
  if (pw.length < 12) return "At least 12 characters";
  if (COMMON.has(pw.toLowerCase())) return "That password is too common — pick another";
  return null;
}
