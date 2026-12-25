/**
 * The hourly totals for the operator's dashboard: one log line, counts only,
 * and no line at all rather than a wrong number.
 */
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";

import { createStore } from "../lib/store.mjs";
import { businessRecord } from "../lib/businesses.mjs";
import { subscriptionRecord } from "../lib/billing.mjs";
import { handleAccountTotals } from "../routes/accountTotals.mjs";
import { buildMorningReport } from "../routes/morningReport.mjs";

async function addAccount(store, id, { connected = false, plan = null, status = "ACTIVE" } = {}) {
  await store.saveBusiness(businessRecord({ id, name: `Sample Clinic ${id}`, ownerName: "Asha", ownerWhatsApp: "+919876543210", createdAt: "2026-12-01T10:00:00.000Z" }));
  if (connected) await store.saveIntegration({ id: `int-${id}`, businessId: id, phoneNumberId: `pn-${id}`, status: "CONNECTED" });
  if (plan) await store.saveSubscription(subscriptionRecord({ businessId: id, plan, status, provider: "razorpay" }));
}

/** Runs the route and gives its answer with every line it logged. */
async function run(t, store) {
  const lines = [];
  const keep = (line) => { lines.push(line); };
  const out = t.mock.method(console, "log", keep);
  const err = t.mock.method(console, "error", keep);
  try {
    return { res: await handleAccountTotals({}, { store }), lines };
  } finally {
    out.mock.restore();
    err.mock.restore();
  }
}

async function sampleStore() {
  const store = createStore(null);
  await addAccount(store, "default", { connected: true, plan: "PRO" });
  await addAccount(store, "a", { connected: true, plan: "PRO" });
  await addAccount(store, "b", { connected: true, plan: "PRO", status: "PAST_DUE" });
  await addAccount(store, "c", { plan: "FREE" });
  await addAccount(store, "d");
  return store;
}

test("it logs three counts, without our demo line, and names nobody", async (t) => {
  const { res, lines } = await run(t, await sampleStore());
  assert.deepEqual(res, { status: 200, body: { ok: true } }, "the answer carries no number");
  assert.equal(lines.length, 1);
  const { ts, ...line } = JSON.parse(lines[0]);
  assert.ok(Date.parse(ts));
  assert.deepEqual(line, { event: "account_totals", accounts: 4, connected: 2, paying: 1 });
});

test("the counts are the ones the morning report sends", async (t) => {
  const store = await sampleStore();
  const { accounts, connected, paying } = JSON.parse((await run(t, store)).lines[0]);
  const report = await buildMorningReport({ store, config: {} }, Date.parse("2026-12-25T07:30:00+05:30"));
  assert.ok(report.includes(`Money: ${paying} paying account.`));
  assert.ok(report.includes(`Accounts: ${accounts} in all, 0 new, ${connected} connected to WhatsApp.`));
});

test("calling the address again within the hour counts nothing", async (t) => {
  const store = await sampleStore();
  await run(t, store);
  let reads = 0;
  const { res, lines } = await run(t, { ...store, async listBusinesses() { reads += 1; return []; } });
  assert.equal(res.status, 200);
  assert.deepEqual([lines.length, reads], [0, 0]);
});

test("if the records cannot be read, no counts are logged", async (t) => {
  const store = { ...createStore(null), async listBusinesses() { throw new Error("store unreachable"); } };
  const { res, lines } = await run(t, store);
  assert.deepEqual(res, { status: 503, body: { ok: false } });
  assert.deepEqual(lines.map((l) => JSON.parse(l).event), ["account_totals_failed"]);
});

test("vercel.json calls it once an hour", () => {
  const { crons } = JSON.parse(fs.readFileSync(new URL("../vercel.json", import.meta.url), "utf8"));
  assert.match(crons.find((c) => c.path === "/api/account-totals").schedule, /^\d+ \* \* \* \*$/);
  assert.ok(fs.existsSync(new URL("../api/account-totals.js", import.meta.url)));
});
