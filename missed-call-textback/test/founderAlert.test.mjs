/**
 * Alerts to the operator over Telegram, and the heartbeat for the outside
 * watcher. Both are extras: nothing a customer does may fail because of them.
 */
import test from "node:test";
import assert from "node:assert/strict";
import crypto from "node:crypto";

import { createStore } from "../lib/store.mjs";
import { createAccountService } from "../lib/users.mjs";
import { createIntegrationService } from "../lib/integrations.mjs";
import { createBillingService } from "../lib/billing.mjs";
import { createBusinessRegistry, loadBusinessRegistry, businessRecord } from "../lib/businesses.mjs";
import { createSession, COOKIE_NAME } from "../lib/auth.mjs";
import { createFounderAlert, notifyFounder, shortLabel } from "../lib/founderAlert.mjs";
import { handleOnboardingPost } from "../routes/accounts.mjs";
import { handleWhatsappAssistPost } from "../routes/whatsappAssist.mjs";
import { handleRazorpayWebhook } from "../routes/razorpayWebhook.mjs";
import { handleHeartbeat } from "../routes/heartbeat.mjs";
import { processInboundMessage } from "../lib/inbound.mjs";
import { DEMO_MESSAGE } from "../routes/demo.mjs";
import templates from "../templates.json" with { type: "json" };
import { TEST_CONFIG, createFakeWa } from "./helpers.mjs";

const TELEGRAM = { TELEGRAM_BOT_TOKEN: "FAKE-BOT-TOKEN", TELEGRAM_CHAT_ID: "12345" };
const form = (f) => Buffer.from(new URLSearchParams(f).toString());

/** A fetch that records calls and answers as told. */
function fakeFetch({ ok = true, fail = false } = {}) {
  const calls = [];
  const fetchImpl = async (url, options = {}) => {
    calls.push({ url: String(url), body: options.body ? JSON.parse(options.body) : null });
    if (fail) throw new Error("network down");
    return { ok };
  };
  return { calls, fetchImpl };
}

/** A stand-in for the Telegram sender that records the texts. */
function fakeAlert({ ok = true } = {}) {
  const texts = [];
  return { configured: true, texts, async send(text) { texts.push(text); return ok; } };
}

/** A signed "payment arrived" event from Razorpay, and the deps to handle it. */
async function paymentEvent({ id, founderAlert }) {
  const store = createStore(null);
  const accounts = createAccountService(store);
  const user = await accounts.signUp({ email: "payer@example.test", password: "payer-password-1" });
  await accounts.createBusinessFor(user, businessRecord({ id: "biz-pay", name: "Sample Electricals" }));
  const billing = createBillingService(store);
  await store.saveProviderSubscription("sub_FAKEALERT1", "biz-pay");
  await billing.beginCheckout({ businessId: "biz-pay", plan: "PRO", providerSubscriptionId: "sub_FAKEALERT1" });

  const secret = "FAKE-RAZORPAY-WEBHOOK-SECRET";
  const rawBody = Buffer.from(JSON.stringify({
    entity: "event", id, event: "subscription.charged",
    payload: { subscription: { entity: {
      id: "sub_FAKEALERT1", status: "active", current_start: 1790000000, current_end: 1792592000,
    } } },
  }));
  return {
    deps: { store, billing, founderAlert, razorpay: { webhookSecret: secret } },
    ctx: {
      method: "POST",
      headers: { "x-razorpay-signature": crypto.createHmac("sha256", secret).update(rawBody).digest("hex") },
      rawBody,
    },
  };
}

// ------------------------------------------------------------ the sender

test("without a bot token and a chat id nothing is sent", async () => {
  const net = fakeFetch();
  const alert = createFounderAlert({ TELEGRAM_BOT_TOKEN: "FAKE-BOT-TOKEN" }, net.fetchImpl);
  assert.equal(alert.configured, false);
  assert.equal(await alert.send("hello"), false);
  assert.equal(net.calls.length, 0);
});

test("a configured sender posts the text to the bot's chat", async () => {
  const net = fakeFetch();
  const alert = createFounderAlert(TELEGRAM, net.fetchImpl);
  assert.equal(await alert.send("a payment arrived"), true);
  assert.equal(net.calls.length, 1);
  assert.equal(net.calls[0].url, "https://api.telegram.org/botFAKE-BOT-TOKEN/sendMessage");
  assert.deepEqual(net.calls[0].body, { chat_id: "12345", text: "a payment arrived" });
});

test("a refused or failed send resolves false and never throws", async () => {
  assert.equal(await createFounderAlert(TELEGRAM, fakeFetch({ ok: false }).fetchImpl).send("x"), false);
  assert.equal(await createFounderAlert(TELEGRAM, fakeFetch({ fail: true }).fetchImpl).send("x"), false);
});

test("the same alert id buzzes once, and a failed send can be tried again", async () => {
  const store = createStore(null);
  const good = fakeAlert();
  assert.equal(await notifyFounder({ store, founderAlert: good }, { id: "a", text: "one" }), true);
  assert.equal(await notifyFounder({ store, founderAlert: good }, { id: "a", text: "one" }), false);
  assert.deepEqual(good.texts, ["one"]);

  const bad = fakeAlert({ ok: false });
  assert.equal(await notifyFounder({ store, founderAlert: bad }, { id: "b", text: "two" }), false);
  assert.equal(await notifyFounder({ store, founderAlert: good }, { id: "b", text: "two" }), true);
});

test("with no bot configured an alert is skipped without touching the store", async () => {
  assert.equal(await notifyFounder({ config: TEST_CONFIG, store: null }, { id: "a", text: "one" }), false);
});

test("a typed-in trade is trimmed before it goes into an alert", () => {
  assert.equal(shortLabel("  Dental \n clinic  "), "Dental clinic");
  assert.equal(shortLabel("x".repeat(90)).length, 40);
  assert.equal(shortLabel(undefined), "");
});

test("an answer slower than three seconds still counts as sent", async () => {
  // Seen in production: the message arrived, but the send was logged as failed.
  const slow = (url, { signal }) => new Promise((resolve, reject) => {
    signal.addEventListener("abort", () => reject(signal.reason));
    setTimeout(() => resolve({ ok: true }), 3300);
  });
  assert.equal(await createFounderAlert(TELEGRAM, slow).send("x"), true);
});

test("on Vercel a payment is answered before the alert has gone out", async (t) => {
  // Razorpay gives a webhook five seconds; Telegram can take longer.
  const kept = [];
  const CONTEXT = Symbol.for("@vercel/request-context");
  globalThis[CONTEXT] = { get: () => ({ waitUntil: (promise) => kept.push(promise) }) };
  t.after(() => { delete globalThis[CONTEXT]; });

  const texts = [];
  const founderAlert = {
    configured: true,
    async send(text) {
      await new Promise((r) => setTimeout(r, 100));
      texts.push(text);
      return true;
    },
  };
  const { ctx, deps } = await paymentEvent({ id: "evt_FAKESLOW1", founderAlert });

  const res = await handleRazorpayWebhook(ctx, deps);
  assert.equal(res.status, 200);
  assert.deepEqual(texts, [], "the answer must not wait for Telegram");
  assert.equal(kept.length, 1, "the platform is asked to keep running until the alert is out");

  assert.equal(await kept[0], true);
  assert.deepEqual(texts, ["MissedCall: a payment arrived. Plan: PRO."]);
});

// ------------------------------------------------------------ where it fires

test("a finished sign-up buzzes once and names nobody", async () => {
  const store = createStore(null);
  const config = { ...TEST_CONFIG };
  const founderAlert = fakeAlert();
  const d = {
    store, config, founderAlert,
    accounts: createAccountService(store),
    integrations: createIntegrationService(store, config),
    businesses: createBusinessRegistry([]),
  };
  const user = await d.accounts.signUp({ email: "new-owner@example.test", password: "a-long-enough-password" });
  const sid = await createSession(store, null, { userId: user.id });

  const res = await handleOnboardingPost({
    headers: { cookie: `${COOKIE_NAME}=${sid}` },
    rawBody: form({ name: "Sample Dental Care", ownerName: "Asha", ownerWhatsApp: "+919876543210", industry: "Dental clinic" }),
  }, d);

  assert.equal(res.status, 302);
  assert.equal(founderAlert.texts.length, 1);
  const text = founderAlert.texts[0];
  assert.match(text, /new business signed up \(Dental clinic\)/);
  assert.ok(!text.includes("Sample Dental Care") && !text.includes("Asha") && !text.includes("9876543210"),
    "the alert must not carry the business name, the owner or a number");
});

test("a setup request buzzes once an hour and carries no number", async () => {
  const store = createStore(null);
  const config = { ...TEST_CONFIG };
  const accounts = createAccountService(store);
  const owner = await accounts.signUp({ email: "assist-owner@example.test", password: "owner-password" });
  await accounts.createBusinessFor(owner, businessRecord({
    id: "biz-a", name: "Sample Beauty Parlour", ownerName: "Vanaja", businessPhone: "+919111111111",
  }));
  const founderAlert = fakeAlert();
  const d = {
    store, config, accounts, founderAlert,
    mailer: { configured: false },
    businesses: await loadBusinessRegistry(store, config),
  };
  const sid = await createSession(store, "biz-a", { userId: owner.id });
  const post = () => handleWhatsappAssistPost({
    headers: { cookie: `${COOKIE_NAME}=${sid}` },
    query: new URLSearchParams(""),
    rawBody: form({ number: "+919222222222", bestTime: "anytime", method: "whatsapp" }),
  }, d);

  assert.equal((await post()).status, 302);
  assert.equal((await post()).status, 302);

  assert.equal(founderAlert.texts.length, 1, "two requests in the same hour are one alert");
  const text = founderAlert.texts[0];
  assert.match(text, /asked you to set up WhatsApp/);
  assert.ok(!text.includes("9222222222") && !text.includes("Sample Beauty Parlour") && !text.includes("Vanaja"));
});

test("a payment buzzes once, even when Razorpay sends the event twice", async () => {
  const founderAlert = fakeAlert();
  const { ctx, deps: d } = await paymentEvent({ id: "evt_FAKEALERT1", founderAlert });

  assert.equal((await handleRazorpayWebhook(ctx, d)).body.handled, true);
  assert.equal((await handleRazorpayWebhook(ctx, d)).body.duplicate, true);
  assert.deepEqual(founderAlert.texts, ["MissedCall: a payment arrived. Plan: PRO."]);
});

test("a sign-up still works when Telegram is down", async () => {
  const store = createStore(null);
  const config = { ...TEST_CONFIG, ...TELEGRAM };
  const d = {
    store, config,
    founderAlert: createFounderAlert(config, fakeFetch({ fail: true }).fetchImpl),
    accounts: createAccountService(store),
    integrations: createIntegrationService(store, config),
    businesses: createBusinessRegistry([]),
  };
  const user = await d.accounts.signUp({ email: "still-works@example.test", password: "a-long-enough-password" });
  const sid = await createSession(store, null, { userId: user.id });

  const res = await handleOnboardingPost({
    headers: { cookie: `${COOKIE_NAME}=${sid}` },
    rawBody: form({ name: "Sample Clinic", ownerName: "Ravi", ownerWhatsApp: "+919876543210" }),
  }, d);

  assert.equal(res.status, 302);
  assert.equal((await d.accounts.membershipsOf(user.id)).length, 1);
});

/** Plays one visitor's whole chat; returns the last result. */
async function finishChat({ business, config, founderAlert, resendLast = false }) {
  const deps = { store: createStore(null), config, founderAlert, templates };
  const texts = [DEMO_MESSAGE, "Kothapet", "Ravi", "today"];
  const send = (text, i) => processInboundMessage(
    { id: `wamid.${i}`, type: "text", from: "+919000000009", text },
    { business, tenantStore: deps.store, tenantWa: createFakeWa(), tenantConfig: config, deps }
  );
  let last;
  for (const [i, text] of texts.entries()) last = await send(text, i);
  if (resendLast) await send(texts.at(-1), texts.length - 1);
  return last;
}
const DEMO_CONFIG = { ...TEST_CONFIG, DEMO_WHATSAPP_NUMBER: "+91 90000 00002" };
const DEMO_BUSINESS = { id: "default", name: "Demo", ownerName: "Asha", ownerWhatsApp: "+919000000001" };

test("a finished demo chat buzzes once and says nothing about the visitor", async () => {
  const alert = fakeAlert();
  const last = await finishChat({ business: DEMO_BUSINESS, config: DEMO_CONFIG, founderAlert: alert, resendLast: true });
  assert.equal(last.leadCompleted, true);
  assert.equal(alert.texts.length, 1);
  assert.match(alert.texts[0], /finished the demo chat/);
  assert.doesNotMatch(alert.texts[0], /Ravi|Kothapet|tooth|\d{5}/i);
});

test("a customer's own lead never buzzes, nor does the default business without a demo line", async () => {
  const alert = fakeAlert();
  await finishChat({ business: { ...DEMO_BUSINESS, id: "b2" }, config: DEMO_CONFIG, founderAlert: alert });
  await finishChat({ business: DEMO_BUSINESS, config: TEST_CONFIG, founderAlert: alert });
  assert.deepEqual(alert.texts, []);
});

test("a demo chat still finishes when Telegram cannot be reached", async () => {
  const founderAlert = createFounderAlert(TELEGRAM, fakeFetch({ fail: true }).fetchImpl);
  const last = await finishChat({ business: DEMO_BUSINESS, config: DEMO_CONFIG, founderAlert });
  assert.equal(last.leadCompleted, true);
});

// ------------------------------------------------------------ the heartbeat

const PING = "https://hc-ping.example/FAKE-CHECK-ID";

test("the heartbeat calls the watcher once per tick", async () => {
  const net = fakeFetch();
  const d = { store: createStore(null), config: { HEALTHCHECK_PING_URL: PING } };

  const first = await handleHeartbeat({}, d, net.fetchImpl);
  const second = await handleHeartbeat({}, d, net.fetchImpl);

  assert.deepEqual(first, { status: 200, body: { ok: true, pinged: true } });
  assert.deepEqual(second, { status: 200, body: { ok: true, pinged: false } });
  assert.deepEqual(net.calls.map((c) => c.url), [PING]);
});

test("a store that does not answer is reported to the watcher as a failure", async () => {
  const net = fakeFetch();
  const store = { async claimOnce() { throw new Error("store unreachable"); } };

  const res = await handleHeartbeat({}, { store, config: { HEALTHCHECK_PING_URL: PING } }, net.fetchImpl);

  assert.equal(res.status, 503);
  assert.equal(res.body.ok, false);
  assert.deepEqual(net.calls.map((c) => c.url), [`${PING}/fail`]);
});

test("with no watcher address the heartbeat answers and calls nobody", async () => {
  const net = fakeFetch();
  const res = await handleHeartbeat({}, { store: createStore(null), config: {} }, net.fetchImpl);
  assert.deepEqual(res, { status: 200, body: { ok: true, pinged: false } });
  assert.equal(net.calls.length, 0);
});

test("a watcher that cannot be reached does not break the heartbeat", async () => {
  const res = await handleHeartbeat({}, { store: createStore(null), config: { HEALTHCHECK_PING_URL: PING } }, fakeFetch({ fail: true }).fetchImpl);
  assert.deepEqual(res, { status: 200, body: { ok: true, pinged: false } });
});
