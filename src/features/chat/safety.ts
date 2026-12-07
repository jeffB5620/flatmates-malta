// Checks run on a message before it is sent. The spec's host rule: a host asking for a
// deposit or rent before a viewing in person gets a blocked message and the seeker is warned.
// The real check runs on the server too (an edge function), so it can't be skipped on the phone.

export type SafetyResult = { ok: true } | { ok: false; reason: string };

const MONEY_ASK =
  /\b(deposit|advance|upfront|up front|holding fee|reserve the room|transfer|revolut|western union|bank details|iban)\b/i;

export function checkOutgoing(text: string, senderIsHost: boolean): SafetyResult {
  if (senderIsHost && MONEY_ASK.test(text)) {
    return {
      ok: false,
      reason:
        'Messages asking for a deposit or rent before a viewing in person aren’t allowed. Show the room first, then agree payment.',
    };
  }
  return { ok: true };
}
