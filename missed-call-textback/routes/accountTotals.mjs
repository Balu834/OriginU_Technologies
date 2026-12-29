/**
 * GET /api/account-totals, called by the hosting platform's timer once an
 * hour (see `crons` in vercel.json).
 *
 * It writes one log line with three counts: accounts, accounts connected to
 * WhatsApp, and accounts paying. The operator's private dashboard reads that
 * line, because it has no way to read the store.
 *
 * Then it tells the operator's command centre the news of each account, when
 * that is configured (lib/centreNews.mjs).
 *
 * It needs no secret: the claim allows one count an hour however often the
 * address is called, and the answer never carries a number. The line holds
 * counts only, no names, phone numbers or email addresses.
 */
import { centreConfigured, newsOf, tellCentre } from "../lib/centreNews.mjs";
import { log, logError } from "../lib/logger.mjs";
import { onRazorpay, readAccounts } from "./morningReport.mjs";

/** Under an hour, so the next run is never refused for starting a little early. */
const CLAIM_SECONDS = 50 * 60;

export async function handleAccountTotals(ctx, { store, config }, { fetchImpl } = {}) {
  try {
    if (await store.claimOnce("account-totals:hour", CLAIM_SECONDS)) {
      const accounts = await readAccounts(store);
      log("account_totals", {
        accounts: accounts.length,
        connected: accounts.filter((a) => a.connected).length,
        paying: accounts.filter((a) => onRazorpay(a, "ACTIVE")).length,
      });
      if (centreConfigured(config)) await tellNews(store, config, accounts, fetchImpl);
    }
    return { status: 200, body: { ok: true } };
  } catch (err) {
    // No line at all rather than a wrong count: the dashboard shows the age of the last one.
    logError("account_totals_failed", err, {});
    return { status: 503, body: { ok: false } };
  }
}

/** The counts above are already written: a command centre that is away changes nothing here. */
async function tellNews(store, config, accounts, fetchImpl) {
  try {
    const news = await Promise.all(accounts.map(async (a) => {
      const people = await store.listMembershipsByBusiness(a.business.id);
      const owner = people.find((m) => m.role === "OWNER") ?? people[0];
      const email = owner && (await store.getUser(owner.userId))?.email;
      return newsOf({ ...a, emails: email ? [email] : [] });
    }));
    log("centre_told", await tellCentre(config, news.flat(), { fetchImpl }));
  } catch (err) {
    logError("centre_not_told", err, {});
  }
}
