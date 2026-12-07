// Checks run on the phone before anything is sent to Supabase.

export const MIN_PASSWORD_LENGTH = 8;

export function isEmail(value: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(value.trim());
}

/** Returns what is wrong with a new password, or null if it is fine. */
export function passwordProblem(password: string): string | null {
  if (password.length < MIN_PASSWORD_LENGTH) return `Use at least ${MIN_PASSWORD_LENGTH} characters.`;
  if (!/[A-Za-z]/.test(password) || !/[0-9]/.test(password)) return 'Use at least one letter and one number.';
  return null;
}

/** The 6-digit code Supabase emails for confirming an account or resetting a password. */
export function isEmailCode(value: string): boolean {
  return /^\d{6}$/.test(value.trim());
}

/** Turns Supabase auth errors into plain sentences. */
export function friendlyAuthError(message: string): string {
  const m = message.toLowerCase();
  if (m.includes('invalid login credentials')) return 'That email and password don’t match an account.';
  if (m.includes('email not confirmed')) return 'Confirm your email first. We sent you a code when you signed up.';
  if (m.includes('already registered') || m.includes('already been registered'))
    return 'There’s already an account with that email. Sign in instead.';
  if (m.includes('token has expired') || m.includes('otp') || m.includes('invalid token'))
    return 'That code is wrong or has expired. Ask for a new one.';
  if (m.includes('rate limit') || m.includes('too many')) return 'Too many tries. Wait a minute and try again.';
  if (m.includes('network') || m.includes('fetch')) return 'Can’t reach the server. Check your connection.';
  return 'Something went wrong. Try again.';
}
