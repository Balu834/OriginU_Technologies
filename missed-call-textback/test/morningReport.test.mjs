/**
 * The morning report: one Telegram message a day with yesterday's numbers.
 * Counts only, and no message at all rather than a wrong number.
 */
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";

import { createStore } from "../lib/store.mjs";
import { businessRecord } from "../lib/businesses.mjs";
import { subscriptionRecord } from "../lib/billing.mjs";
import { scopedToBusiness } from "../lib/store.redis.mjs";
import { buildMorningReport, handleMorningReport } from "../routes/morningReport.mjs";

/** Fri 25 Dec 2026, 7:30 AM in India. "Yesterday" is Thu 24 Dec there. */
const NOW = Date.parse("2026-12-25T07:30:00+05:30");
const at = (time) => new Date(`2026-12-${time}:00+05:30`).toISOString();
const PING = "https://hc-ping.example/FAKE-CHECK-ID";

function fakeAlert({ ok = true } = {}) {
  const texts = [];
  return { configured: true, texts, async send(text) { texts.push(text); return ok; } };
}

function fakeWatcher() {
  const urls = [];
  return { urls, fetchImpl: async (url) => { urls.push(String(url)); return { ok: true }; } };
}

async function addAccount(store, id, { createdAt = at("01T10:00"), connected = false, plan = null, status = "ACTIVE", ...extra } = {}) {
  await store.saveBusiness({ ...businessRecord({ id, name: `Sample Clinic ${id}`, ownerName: "Asha", ownerWhatsApp: "+919876543210", createdAt }), ...extra });
  if (connected) await store.saveIntegration({ id: `int-${id}`, businessId: id, phoneNumberId: `pn-${id}`, status: "CONNECTED" });
  if (plan) await store.saveSubscription(subscriptionRecord({ businessId: id, plan, status, provider: "razorpay" }));
}
const addLead = (store, businessId, id, createdAt, extra = {}) =>
  scopedToBusiness(store, businessId).saveLead({ id, callerNumber: "+919111111111", name: "Ravi", createdAt, ...extra });

test("a quiet day is short and says nothing needs you", async () => {
  assert.equal(await buildMorningReport({ store: createStore(null), config: {} }, NOW), [
    "Good morning. MissedCall report for Thu 24 Dec.",
    "",
    "Needs you: nothing.",
    "",
    "Money: 0 paying accounts.",
    "Accounts: 0 in all, 0 new, 0 connected to WhatsApp.",
    "Leads: 0 for customers.",
  ].join("\n"));
});

test("a busy day counts yesterday in India time and names nobody", async () => {
  const store = createStore(null);
  await addAccount(store, "a", { connected: true, plan: "PRO" });
  await addAccount(store, "b", { connected: true, plan: "PRO", status: "PAST_DUE" });
  await addAccount(store, "c", { createdAt: at("24T00:00"), setupRequest: { requestedAt: at("24T11:00") } });
  await addAccount(store, "d", { createdAt: at("25T00:00") });

  await addLead(store, "a", "before", at("23T23:59"));
  await addLead(store, "a", "first-minute", at("24T00:00"), { ownerNotified: true });
  await addLead(store, "a", "last-minute", at("24T23:59"), { ownerNotified: false });
  await addLead(store, "a", "today", at("25T00:00"));
  await addLead(store, "b", "unsent", at("24T12:00"), { whatsappFailed: true });
  await addLead(store, "default", "demo", at("24T16:00"), { ownerNotified: false });

  const text = await buildMorningReport({ store, config: { DEMO_WHATSAPP_NUMBER: "+919000000001" } }, NOW);
  assert.equal(text, [
    "Good morning. MissedCall report for Thu 24 Dec.",
    "",
    "Needs you:",
    "- 1 setup request waiting",
    "- 1 account with a payment problem",
    "- 1 missed caller got no WhatsApp reply",
    "- 1 lead alert did not reach the owner",
    "",
    "Money: 1 paying account.",
    "Accounts: 4 in all, 1 new, 2 connected to WhatsApp.",
    "Leads: 2 for customers, 1 from the demo.",
  ].join("\n"));
  assert.ok(!/Sample Clinic|Asha|Ravi|\+91|\d{10}/.test(text), "no names and no numbers of people");
});

test("a setup request stops counting once connected, or after two weeks", async () => {
  const store = createStore(null);
  await addAccount(store, "done", { connected: true, setupRequest: { requestedAt: at("24T11:00") } });
  await addAccount(store, "old", { setupRequest: { requestedAt: at("10T11:00") } });
  assert.match(await buildMorningReport({ store, config: {} }, NOW), /Needs you: nothing\./);
});

test("it is sent once a day, and only between 7:30 and 8:30 AM in India", async () => {
  const store = createStore(null);
  const founderAlert = fakeAlert();
  const run = (time) => handleMorningReport({}, { store, config: {}, founderAlert }, { now: Date.parse(at(time)) });

  for (const early of ["25T00:05", "25T07:29"]) assert.deepEqual((await run(early)).body, { ok: true, sent: false });
  assert.deepEqual(await run("25T07:30"), { status: 200, body: { ok: true, sent: true } });
  assert.deepEqual(await run("25T07:40"), { status: 200, body: { ok: true, sent: false } });
  assert.deepEqual((await run("26T08:30")).body, { ok: true, sent: false });
  assert.equal(founderAlert.texts.length, 1);
  assert.equal((await run("26T07:30")).body.sent, true, "the next day has its own report");
});

test("when Telegram fails the watcher is told, and the next try sends it", async () => {
  const store = createStore(null);
  const config = { HEALTHCHECK_PING_URL: PING };
  const watcher = fakeWatcher();
  const run = (founderAlert) => handleMorningReport({}, { store, config, founderAlert }, { now: NOW, fetchImpl: watcher.fetchImpl });

  assert.deepEqual(await run(fakeAlert({ ok: false })), { status: 503, body: { ok: false, sent: false } });
  assert.deepEqual(watcher.urls, [`${PING}/fail`]);
  assert.equal((await run(fakeAlert())).body.sent, true);
  assert.equal(watcher.urls.length, 1, "a good run does not call the watcher");
});

test("if the records cannot be read, no numbers are sent", async () => {
  const store = { ...createStore(null), async listBusinesses() { throw new Error("store unreachable"); } };
  const founderAlert = fakeAlert();
  const watcher = fakeWatcher();
  const res = await handleMorningReport({}, { store, config: { HEALTHCHECK_PING_URL: PING }, founderAlert }, { now: NOW, fetchImpl: watcher.fetchImpl });
  assert.equal(res.status, 503);
  assert.equal(founderAlert.texts.length, 0);
  assert.deepEqual(watcher.urls, [`${PING}/fail`]);
});

test("with no bot configured it answers and reads nothing", async () => {
  assert.deepEqual(await handleMorningReport({}, { store: null, config: {} }, { now: NOW }), { status: 200, body: { ok: true, sent: false } });
});

test("the timer in vercel.json, which is in UTC, fires inside the hour", async () => {
  const { crons } = JSON.parse(fs.readFileSync(new URL("../vercel.json", import.meta.url), "utf8"));
  const [minute, hour] = crons.find((c) => c.path === "/api/morning-report").schedule.split(" ");
  assert.equal(minute, "*/10");
  assert.ok(fs.existsSync(new URL("../api/morning-report.js", import.meta.url)));

  const first = Date.parse(`2026-12-25T0${hour}:00:00Z`);
  const run = async (now) => (await handleMorningReport({}, { store: createStore(null), config: {}, founderAlert: fakeAlert() }, { now })).body.sent;
  assert.equal(await run(first), true);
  assert.equal(await run(first + 50 * 60 * 1000), true, "the last retry is still in time");
});
