/**
 * GET /api/account-totals, called by the hosting platform's timer once an
 * hour (see `crons` in vercel.json).
 *
 * It writes one log line with three counts: accounts, accounts connected to
 * WhatsApp, and accounts paying. The operator's private dashboard reads that
 * line, because it has no way to read the store.
 *
 * It needs no secret: the claim allows one count an hour however often the
 * address is called, and the answer never carries a number. The line holds
 * counts only, no names, phone numbers or email addresses.
 */
import { log, logError } from "../lib/logger.mjs";
import { onRazorpay, readAccounts } from "./morningReport.mjs";

/** Under an hour, so the next run is never refused for starting a little early. */
const CLAIM_SECONDS = 50 * 60;

export async function handleAccountTotals(ctx, { store }) {
  try {
    if (await store.claimOnce("account-totals:hour", CLAIM_SECONDS)) {
      const accounts = await readAccounts(store);
      log("account_totals", {
        accounts: accounts.length,
        connected: accounts.filter((a) => a.connected).length,
        paying: accounts.filter((a) => onRazorpay(a, "ACTIVE")).length,
      });
    }
    return { status: 200, body: { ok: true } };
  } catch (err) {
    // No line at all rather than a wrong count: the dashboard shows the age of the last one.
    logError("account_totals_failed", err, {});
    return { status: 503, body: { ok: false } };
  }
}
