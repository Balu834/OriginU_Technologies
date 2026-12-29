/**
 * What the hourly job tells the operator's command centre: each account once,
 * signed, and nothing at all unless it is configured.
 */
import test from "node:test";
import assert from "node:assert/strict";
import crypto from "node:crypto";

import { createStore } from "../lib/store.mjs";
import { businessRecord } from "../lib/businesses.mjs";
import { createBillingService, subscriptionRecord } from "../lib/billing.mjs";
import { newsOf } from "../lib/centreNews.mjs";
import { handleAccountTotals } from "../routes/accountTotals.mjs";

const CONFIG = { CENTRE_URL: "https://centre.example.test", CENTRE_NEWS_KEY: "a-made-up-key" };
const PAID = { id: "pay_1", amountPaise: 29900, at: "2026-12-20T10:00:00.000Z" };

async function sampleStore() {
  const store = createStore(null);
  for (const id of ["default", "a", "b"]) {
    await store.saveBusiness(businessRecord({ id, name: `Sample Clinic ${id}`, ownerName: "Asha", ownerWhatsApp: "+919876543210", createdAt: "2026-12-01T10:00:00.000Z" }));
  }
  await store.saveUser({ id: "u-a", email: "asha@example.test" });
  await store.saveMembership({ id: "m-a", userId: "u-a", businessId: "a", role: "OWNER" });
  await store.saveIntegration({ id: "int-a", businessId: "a", phoneNumberId: "pn-a", status: "CONNECTED", lastVerifiedAt: "2026-12-02T10:00:00.000Z" });
  await store.saveSubscription(subscriptionRecord({ businessId: "a", plan: "PRO", provider: "razorpay", providerSubscriptionId: "sub_1", lastPayment: PAID }));
  return store;
}

/** Runs the hourly job and gives every line it logged and every request it made. */
async function run(t, config, answer = async () => Response.json({ new: 3, known: 1, refused: [] })) {
  const lines = [];
  const asked = [];
  const out = t.mock.method(console, "log", (l) => lines.push(l));
  const err = t.mock.method(console, "error", (l) => lines.push(l));
  try {
    const res = await handleAccountTotals({}, { store: await sampleStore(), config }, { fetchImpl: async (url, init) => { asked.push({ url, ...init }); return answer(); } });
    return { res, lines, asked };
  } finally {
    out.mock.restore();
    err.mock.restore();
  }
}

test("nothing is told unless both settings are there", async (t) => {
  for (const config of [undefined, {}, { CENTRE_URL: CONFIG.CENTRE_URL }, { CENTRE_NEWS_KEY: "x" }]) {
    const { res, asked, lines } = await run(t, config);
    assert.deepEqual([res.status, asked.length, lines.length], [200, 0, 1]);
  }
});

test("each account is told, without our demo line and without names, and the text is signed", async (t) => {
  const { asked, lines } = await run(t, CONFIG);
  assert.equal(asked.length, 1);
  assert.equal(asked[0].url, "https://centre.example.test/api/events");
  const [, at, sign] = /^t=(\d{10}),v1=([0-9a-f]{64})$/.exec(asked[0].headers["x-centre-signature"]);
  assert.equal(sign, crypto.createHmac("sha256", CONFIG.CENTRE_NEWS_KEY).update(`${at}.${asked[0].body}`).digest("hex"));

  const { source, news } = JSON.parse(asked[0].body);
  assert.equal(source, "missedcall");
  assert.deepEqual(news.map((n) => n.id), ["signed_up:a", "works:a", "paid:pay_1", "signed_up:b"]);
  assert.deepEqual(news[0], { id: "signed_up:a", kind: "signed_up", account: "a", at: "2026-12-01T10:00:00.000Z", email: "asha@example.test", phone: "+919876543210" });
  assert.deepEqual(news[2], { id: "paid:pay_1", kind: "paid", account: "a", at: PAID.at, payment: "pay_1", amount_paise: 29900, subscription: "sub_1", plan: "PRO", every: "month" });
  assert.ok(!asked[0].body.includes("Sample Clinic"));

  assert.deepEqual(lines.map((l) => JSON.parse(l).event), ["account_totals", "centre_told"]);
  for (const secret of [CONFIG.CENTRE_NEWS_KEY, "asha@example.test", "9876543210"]) assert.ok(!lines.join().includes(secret), secret);
});

test("a command centre that is away or says no changes nothing here, and the log names neither its address nor the key", async (t) => {
  for (const answer of [async () => { throw new TypeError("fetch failed https://centre.example.test"); }, async () => new Response("closed", { status: 401 })]) {
    const { res, lines } = await run(t, CONFIG, answer);
    assert.equal(res.status, 200);
    assert.deepEqual(lines.map((l) => JSON.parse(l).event), ["account_totals", "centre_not_told"]);
    assert.ok(!/centre\.example|made-up-key/.test(lines.join()));
  }
});

test("who cancels after paying has left; who never paid has not", () => {
  const business = { id: "a", createdAt: "2026-12-01T10:00:00.000Z" };
  const of = (more) => newsOf({ business, subscription: { provider: "razorpay", providerSubscriptionId: "sub_1", plan: "PRO", status: "CANCELED", updatedAt: "2026-12-25T10:00:00.000Z", ...more } }).map((n) => n.kind);
  assert.deepEqual(of({ lastPayment: PAID }), ["signed_up", "paid", "left"]);
  assert.deepEqual(of({ lastPayment: PAID, status: "PAST_DUE" }), ["signed_up", "paid"]);
  assert.deepEqual(of({}), ["signed_up"]);
});

test("the last payment stays when a later event changes the plan or the status", async () => {
  const store = await sampleStore();
  const billing = createBillingService(store);
  await billing.changePlan({ businessId: "a", plan: "PRO", status: "CANCELED", provider: "razorpay" });
  assert.deepEqual((await store.getSubscription("a")).lastPayment, PAID);
});
