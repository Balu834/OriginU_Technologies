/**
 * Alerts to the person who runs this service, over a Telegram bot.
 *
 * Not ownerAlert.mjs: that one tells a customer's business owner about a
 * lead. This one tells the operator that something happened on the service
 * itself: a sign-up, a setup request, a payment.
 *
 * Three rules hold wherever it is used:
 *  - It is off unless TELEGRAM_BOT_TOKEN and TELEGRAM_CHAT_ID are both set.
 *  - It never throws and, on Vercel, never holds up the answer: a sign-up or
 *    a payment webhook must not fail or wait because of an alert.
 *  - The text says what happened, never who. No names, phone numbers or
 *    email addresses leave for Telegram.
 */
import { log, logError } from "./logger.mjs";

/** Telegram has taken over three seconds to answer a message it did deliver. */
const SEND_TIMEOUT_MS = 10_000;
/** Long enough to swallow a double click or a provider's retries. */
const ONCE_TTL_SECONDS = 24 * 60 * 60;

/** `fetchImpl` is injectable for tests. */
export function createFounderAlert(config = {}, fetchImpl = globalThis.fetch) {
  const token = config.TELEGRAM_BOT_TOKEN ?? "";
  const chatId = config.TELEGRAM_CHAT_ID ?? "";
  const configured = Boolean(token && chatId);

  return {
    configured,
    /** Resolves true when Telegram accepted the message, false otherwise. Never throws. */
    async send(text) {
      if (!configured) return false;
      try {
        const res = await fetchImpl(`https://api.telegram.org/bot${token}/sendMessage`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ chat_id: chatId, text }),
          signal: AbortSignal.timeout(SEND_TIMEOUT_MS),
        });
        return res.ok;
      } catch {
        return false;
      }
    },
  };
}

/**
 * Sends one alert, at most once per `id`, after the response has gone out.
 *
 * Vercel keeps a function running for a promise handed to waitUntil. This is
 * the same lookup waitUntil in @vercel/functions does, written out because
 * this app installs no packages. Anywhere else (the local server, tests)
 * there is no such hook, and the caller waits for the send instead.
 */
export async function notifyFounder(deps, alert) {
  const sending = sendOnce(deps, alert);
  const platform = globalThis[Symbol.for("@vercel/request-context")]?.get?.();
  if (!platform?.waitUntil) return sending;
  platform.waitUntil(sending);
}

/**
 * The id is claimed before sending, so a retried webhook or a double-clicked
 * form buzzes the phone once. A send that fails gives the claim back, so the
 * next attempt can still get through.
 */
async function sendOnce(deps, { id, text }) {
  const alert = deps.founderAlert ?? createFounderAlert(deps.config ?? {});
  if (!alert.configured) return false;
  const claim = `founder-alert:${id}`;
  try {
    if (!(await deps.store.claimOnce(claim, ONCE_TTL_SECONDS))) return false;
    const ok = await alert.send(text);
    if (!ok) await deps.store.releaseClaim?.(claim);
    log("founder_alert", { alert: id, ok });
    return ok;
  } catch (err) {
    logError("founder_alert_failed", err, { alert: id });
    return false;
  }
}

/** A typed-in word such as a trade, made safe to put in an alert. */
export function shortLabel(value, max = 40) {
  return String(value ?? "").replace(/\s+/g, " ").trim().slice(0, max);
}
