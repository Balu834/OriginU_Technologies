/**
 * Tells the operator's own command centre what happened to each account: it
 * signed up, WhatsApp is connected, it paid, it left.
 *
 * Off unless CENTRE_URL and CENTRE_NEWS_KEY are both set. Everything is told
 * again every hour. The command centre knows each piece by its id and counts
 * it once, so an hour in which it was away loses nothing.
 *
 * The owner's email and phone number go along so that the command centre can
 * find the lead this account came from. It scrambles them on arrival and does
 * not keep them. No names, no customers' leads and no messages are sent.
 */
import crypto from "node:crypto";

const AT_ONCE = 200;
const TIMEOUT_MS = 10_000;

export const centreConfigured = (config) => Boolean(config?.CENTRE_URL && config?.CENTRE_NEWS_KEY);

/** What the command centre should know about one account. */
export function newsOf({ business, subscription, connected, connectedAt, emails = [] }, now = Date.now()) {
  const account = String(business.id);
  const contact = { ...(emails[0] ? { email: emails[0] } : {}), ...(business.ownerWhatsApp ? { phone: business.ownerWhatsApp } : {}) };
  const news = [{ id: `signed_up:${account}`, kind: "signed_up", account, at: business.createdAt ?? new Date(now).toISOString(), ...contact }];
  if (connected) news.push({ id: `works:${account}`, kind: "works", account, at: connectedAt ?? new Date(now).toISOString() });

  const paid = subscription?.provider === "razorpay" ? subscription.lastPayment : null;
  if (paid) {
    news.push({
      id: `paid:${paid.id}`, kind: "paid", account, at: paid.at,
      payment: paid.id, amount_paise: paid.amountPaise, subscription: subscription.providerSubscriptionId, plan: subscription.plan, every: "month",
    });
    if (["CANCELED", "EXPIRED"].includes(subscription.status)) {
      news.push({ id: `left:${subscription.providerSubscriptionId}`, kind: "left", account, at: subscription.updatedAt, why: subscription.status.toLowerCase() });
    }
  }
  return news;
}

/** Sends the news. Throws when the command centre does not take it; the message never holds the address or the key. */
export async function tellCentre(config, news, { fetchImpl = globalThis.fetch, now = Date.now() } = {}) {
  const told = { new: 0, refused: 0 };
  for (let i = 0; i < news.length; i += AT_ONCE) {
    const body = JSON.stringify({ source: "missedcall", news: news.slice(i, i + AT_ONCE) });
    const t = Math.floor(now / 1000);
    const signature = crypto.createHmac("sha256", config.CENTRE_NEWS_KEY).update(`${t}.${body}`).digest("hex");
    let res;
    try {
      res = await fetchImpl(`${config.CENTRE_URL}/api/events`, {
        method: "POST",
        headers: { "Content-Type": "application/json", "x-centre-signature": `t=${t},v1=${signature}` },
        body,
        signal: AbortSignal.timeout(TIMEOUT_MS),
      });
    } catch {
      throw new Error("the command centre did not answer");
    }
    if (!res.ok) throw new Error(`the command centre answered ${res.status}`);
    const answer = await res.json();
    told.new += answer.new;
    told.refused += answer.refused.length;
  }
  return told;
}
