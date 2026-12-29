/**
 * GET /api/morning-report, called by the hosting platform's timer every ten
 * minutes from 7:30 to 8:20 AM in India (see `crons` in vercel.json, which
 * is in UTC).
 *
 * It sends the operator one Telegram message a day with yesterday's numbers.
 * The first call sends it; the later ones find the day already claimed and
 * do nothing, so they only matter as retries when the first one failed.
 *
 * It needs no secret: outside that hour it does nothing, inside it the claim
 * allows one message a day, and the answer never carries a number.
 *
 * Counts only. No names, phone numbers or email addresses leave for Telegram.
 */
import { log, logError } from "../lib/logger.mjs";
import { createFounderAlert } from "../lib/founderAlert.mjs";
import { integrationState } from "../lib/integrations.mjs";
import { scopedToBusiness } from "../lib/store.redis.mjs";

const MINUTE = 60 * 1000;
const DAY = 24 * 60 * MINUTE;
const INDIA_OFFSET = 330 * MINUTE; // UTC+5:30, no daylight saving
const OPENS = 7 * 60 + 30;
const CLOSES = 8 * 60 + 30;
/** An older setup request is no longer news; without this it would be listed for ever. */
const SETUP_REQUEST_DAYS = 14;
const WATCHER_TIMEOUT_MS = 5000;

export async function handleMorningReport(ctx, deps, { now = Date.now(), fetchImpl = globalThis.fetch } = {}) {
  const alert = deps.founderAlert ?? createFounderAlert(deps.config ?? {}, fetchImpl);
  const minute = Math.floor(((now + INDIA_OFFSET) % DAY) / MINUTE);
  if (!alert.configured || minute < OPENS || minute >= CLOSES) {
    return { status: 200, body: { ok: true, sent: false } };
  }

  const claim = `morning-report:${new Date(now + INDIA_OFFSET).toISOString().slice(0, 10)}`;
  let sent = false;
  try {
    if (!(await deps.store.claimOnce(claim, DAY / 1000))) {
      return { status: 200, body: { ok: true, sent: false } };
    }
    sent = await alert.send(await buildMorningReport(deps, now));
  } catch (err) {
    logError("morning_report_failed", err, {});
  }
  log("morning_report", { sent });
  if (sent) return { status: 200, body: { ok: true, sent: true } };

  // Give the day back for the next try, and let the watcher say it by email too.
  try {
    await deps.store.releaseClaim(claim);
  } catch (err) {
    logError("morning_report_release_failed", err, {});
  }
  const url = deps.config?.HEALTHCHECK_PING_URL ?? "";
  if (url) {
    try {
      await fetchImpl(`${url}/fail`, {
        method: "POST",
        body: "The morning report could not be sent.",
        signal: AbortSignal.timeout(WATCHER_TIMEOUT_MS),
      });
    } catch (err) {
      logError("morning_report_ping_failed", err, {});
    }
  }
  return { status: 503, body: { ok: false, sent: false } };
}

/**
 * Every customer account with its connection and its plan. Throws if any
 * record cannot be read. The hourly totals (accountTotals.mjs) use it too,
 * so the dashboard and this report cannot disagree.
 */
export async function readAccounts(store) {
  // "default" is our own demo line, not a customer.
  const businesses = (await store.listBusinesses()).filter((b) => b.id !== "default");
  return Promise.all(businesses.map(async (business) => {
    const [integration, subscription] = await Promise.all([
      store.getIntegrationByBusiness(business.id),
      store.getSubscription(business.id),
    ]);
    return { business, subscription, connected: integrationState(integration) === "CONNECTED", connectedAt: integration?.lastVerifiedAt ?? null };
  }));
}

export const onRazorpay = (a, status) => a.subscription?.provider === "razorpay" && a.subscription.plan !== "FREE" && a.subscription.status === status;

/** The message. Throws if any record cannot be read: no report beats a wrong one. */
export async function buildMorningReport({ store, config }, now) {
  const today = Math.floor((now + INDIA_OFFSET) / DAY) * DAY - INDIA_OFFSET;
  const isYesterday = (iso) => {
    const at = Date.parse(iso ?? "");
    return at >= today - DAY && at < today;
  };
  const leadsYesterday = async (businessId) =>
    (await scopedToBusiness(store, businessId).listLeads()).filter((l) => isYesterday(l.createdAt));

  const accounts = await readAccounts(store);
  const count = (test) => accounts.filter(test).length;
  const leads = (await Promise.all(accounts.map((a) => leadsYesterday(a.business.id)))).flat();

  const waiting = count((a) => !a.connected && Date.parse(a.business.setupRequest?.requestedAt ?? "") >= now - SETUP_REQUEST_DAYS * DAY);
  const paymentProblems = count((a) => onRazorpay(a, "PAST_DUE"));
  const unsent = leads.filter((l) => l.whatsappFailed).length;
  const untold = leads.filter((l) => l.ownerNotified === false).length;

  const needs = [
    waiting && `${plural(waiting, "setup request")} waiting`,
    paymentProblems && `${plural(paymentProblems, "account")} with a payment problem`,
    unsent && `${plural(unsent, "missed caller")} got no WhatsApp reply`,
    untold && `${plural(untold, "lead alert")} did not reach the owner`,
  ].filter(Boolean);

  const demo = config?.DEMO_WHATSAPP_NUMBER ? `, ${(await leadsYesterday("default")).length} from the demo` : "";
  const day = new Date(today - DAY).toLocaleDateString("en-GB", { weekday: "short", day: "numeric", month: "short", timeZone: "Asia/Kolkata" }).replace(",", "");

  return [
    `Good morning. MissedCall report for ${day}.`,
    "",
    ...(needs.length ? ["Needs you:", ...needs.map((n) => `- ${n}`)] : ["Needs you: nothing."]),
    "",
    `Money: ${plural(count((a) => onRazorpay(a, "ACTIVE")), "paying account")}.`,
    `Accounts: ${accounts.length} in all, ${count((a) => isYesterday(a.business.createdAt))} new, ${count((a) => a.connected)} connected to WhatsApp.`,
    `Leads: ${leads.length - unsent} for customers${demo}.`,
  ].join("\n");
}

const plural = (n, word) => `${n} ${word}${n === 1 ? "" : "s"}`;
