/**
 * The dashboard and the call page: each business sees only its own calls,
 * example data is always labelled, and nothing typed by an outsider can run
 * as code on the page.
 */
import test from "node:test";
import assert from "node:assert/strict";
import { makeApp, incomingCall } from "./helpers.mjs";
import { callFromSarvam } from "../lib/calls.mjs";
import { createStore, CALL_LIST_LIMIT } from "../lib/store.mjs";
import { createRedisStore } from "../lib/store.redis.mjs";

const textOf = (html) => html.replace(/<style>[\s\S]*?<\/style>|<script>[\s\S]*?<\/script>/g, "").replace(/<[^>]+>/g, " ").replace(/\s+/g, " ");

test("a new dashboard shows example calls, says so on every panel, and offers set-up", async () => {
  const app = makeApp({ SUPPORT_WHATSAPP_NUMBER: "+91 90000 00001" });
  const { cookie, workspace } = await app.owner("clinic@example.test");
  const html = (await app.get("/dashboard", { cookie })).html;

  assert.match(html, /You have no calls yet\. Everything below is made up/);
  assert.equal(html.match(/<span class="tag">Example<\/span>/g).length, 4, "the banner and each of the three panels");
  assert.match(html, /Get your AI caller/);
  const setup = html.match(/<a class="btn btn-wa btn-sm" href="([^"]+)">Set up on WhatsApp<\/a>/)[1].replaceAll("&amp;", "&");
  assert.ok(setup.startsWith("https://wa.me/919000000001?text="));
  assert.ok(decodeURIComponent(setup).includes(`Account ID: ${workspace.id}`));

  // An example call opens, says it is made up, and has no buttons to ring its made-up number.
  const call = await app.get("/call", { cookie, query: { id: "example-1" } });
  assert.equal(call.status, 200);
  assert.match(call.html, /This call is made up/);
  assert.doesNotMatch(call.html, /href="tel:|href="https:\/\/wa\.me\//);
});

test("once a real call arrives the examples are gone, from the dashboard and from their addresses", async () => {
  const app = makeApp();
  const { cookie, workspace } = await app.owner("clinic@example.test");
  await app.deliver(incomingCall(workspace.id));

  const html = (await app.get("/dashboard", { cookie })).html;
  assert.doesNotMatch(html, /class="tag">Example|made up|Get your AI caller/);
  assert.match(html, /\+91 98765 00001/);
  assert.match(html, /Wants a cleaning on Saturday\./);
  assert.match(textOf(html), /Calls 1 call so far Picked up 1 100% of all calls Interested 1/);
  assert.equal((await app.get("/call", { cookie, query: { id: "example-1" } })).status, 404);
});

test("the call page shows the summary, the notes and what was said, with buttons to reach the lead", async () => {
  const app = makeApp();
  const { cookie, workspace } = await app.owner("clinic@example.test");
  await app.deliver(incomingCall(workspace.id));
  const { id } = (await app.store.listCalls(workspace.id))[0];

  const html = (await app.get("/call", { cookie, query: { id } })).html;
  assert.match(html, /<p class="summary">Wants a cleaning on Saturday\.<\/p>/);
  assert.match(html, /<dt>Need<\/dt><dd>Cleaning<\/dd>/);
  assert.match(html, /<p lang="te">నమస్తే, నేను AI అసిస్టెంట్‌ని\.<\/p>/);
  assert.match(html, /<p class="en" lang="en">Hello, I am an AI assistant\.<\/p>/);
  assert.match(html, /href="tel:\+919876500001"/);
  assert.match(html, /href="https:\/\/wa\.me\/919876500001"/);
});

test("someone who asked not to be called gets a flag, and no button to call them", async () => {
  const app = makeApp();
  const { cookie, workspace } = await app.owner("clinic@example.test");
  await app.deliver(incomingCall(workspace.id, {
    final_agent_variables: { call_summary: "Asked not to be called again.", interest_level: "not_interested", do_not_call: "yes" },
  }));
  const { id } = (await app.store.listCalls(workspace.id))[0];
  assert.match((await app.get("/dashboard", { cookie })).html, /<span class="dnc">Asked not to be called<\/span>/);
  const html = (await app.get("/call", { cookie, query: { id } })).html;
  assert.match(html, /Asked not to be called/);
  assert.doesNotMatch(html, /href="tel:|href="https:\/\/wa\.me\//);
});

test("one business cannot open another's call, even with its exact id", async () => {
  const app = makeApp();
  const clinic = await app.owner("clinic@example.test", "City Dental Clinic");
  const gym = await app.owner("gym@example.test", "Iron Gym");
  await app.deliver(incomingCall(clinic.workspace.id));
  await app.deliver(incomingCall(gym.workspace.id, { interaction_id: "20261222/gym", user_phone_number: "+919876511111" }));
  const clinicCall = (await app.store.listCalls(clinic.workspace.id))[0].id;

  assert.equal((await app.get("/call", { cookie: clinic.cookie, query: { id: clinicCall } })).status, 200);
  const peek = await app.get("/call", { cookie: gym.cookie, query: { id: clinicCall } });
  assert.equal(peek.status, 404);
  assert.doesNotMatch(peek.html, /98765 00001|cleaning/i);

  const gymDashboard = (await app.get("/dashboard", { cookie: gym.cookie })).html;
  assert.match(gymDashboard, /\+91 98765 11111/);
  assert.doesNotMatch(gymDashboard, /98765 00001/);
});

test("text from outside is shown as text: a name or a transcript cannot run as code", async () => {
  const app = makeApp();
  const { cookie, workspace } = await app.owner("clinic@example.test", '<script>alert("name")</script>');
  await app.deliver(incomingCall(workspace.id, {
    user_phone_number: '"><img src=x onerror=alert(1)>',
    final_agent_variables: { call_summary: "<script>alert('summary')</script>", "<b>key</b>": "<i>value</i>" },
    interaction_transcript: [{ role: "user", en_text: "<script>alert('said')</script>" }],
  }));
  const { id } = (await app.store.listCalls(workspace.id))[0];
  for (const html of [(await app.get("/dashboard", { cookie })).html, (await app.get("/call", { cookie, query: { id } })).html]) {
    assert.doesNotMatch(html, /<script>alert|<img src=x|<b>key<\/b>|<i>value<\/i>/);
    assert.match(html, /&lt;script&gt;alert/);
  }
});

test("the signed-in pages are not for search engines, and use CallNext's purple, not the sister product's green", async () => {
  const app = makeApp();
  const { cookie } = await app.owner("clinic@example.test");
  for (const html of [(await app.get("/dashboard", { cookie })).html, (await app.get("/login")).html, (await app.get("/privacy")).html]) {
    assert.match(html, /<meta name="robots" content="noindex, nofollow">/);
    assert.match(html, /--accent:#8a1fc4;/);
    const ours = html.replace(/\.btn-wa[^{]*\{[^}]*\}/g, "");
    for (const green of [/#25d366/i, /#0c7f57/i, /#2ee07a/i, /#1fbf62/i, /#e1f4ea/i]) assert.doesNotMatch(ours, green);
  }
});

test("the dashboard promises nothing it cannot keep: no response times, results or customer counts", async () => {
  const app = makeApp();
  const { cookie } = await app.owner("clinic@example.test");
  for (const path of ["/dashboard", "/login", "/signup", "/terms", "/privacy"]) {
    const res = await app.get(path, { cookie: path === "/dashboard" ? cookie : "" });
    const text = textOf(res.html).replace(/\d+ sec\b|\d+ min \d+ sec\b/g, ""); // how long a call lasted is a fact, not a promise
    assert.doesNotMatch(text, /within (a|one|\d+) (seconds?|minutes?)/i, path);
    assert.doesNotMatch(text, /guarantee|more customers|more sales|\d+\s*(businesses|customers|clients)\b/i, path);
  }
});

// ------------------------------------------------- the two places calls are kept

/** Enough of Upstash's REST API to run the store against: the commands it uses, over a Map. */
function fakeRedis() {
  const strings = new Map();
  const sets = new Map();
  const run = ([name, key, ...args]) => {
    switch (name) {
      case "SET":
        if (args.includes("NX") && strings.has(key)) return null;
        strings.set(key, args[0]);
        return "OK";
      case "GET": return strings.get(key) ?? null;
      case "DEL": return Number(strings.delete(key));
      case "MGET": return [key, ...args].map((k) => strings.get(k) ?? null);
      case "INCR": strings.set(key, String(Number(strings.get(key) ?? 0) + 1)); return Number(strings.get(key));
      case "EXPIRE": return 1;
      case "ZADD": (sets.get(key) ?? sets.set(key, new Map()).get(key)).set(args[1], Number(args[0])); return 1;
      case "ZRANGE": {
        const sorted = [...(sets.get(key) ?? new Map())].sort((a, b) => b[1] - a[1]).map(([member]) => member);
        assert.equal(args[2], "REV");
        return sorted.slice(Number(args[0]), Number(args[1]) + 1);
      }
      default: throw new Error(`the fake has no ${name}`);
    }
  };
  return async (url, init) => ({ json: async () => ({ result: run(JSON.parse(init.body)) }) });
}

test("the file store and the Redis store keep accounts and calls the same way", async () => {
  const stores = {
    file: createStore(null),
    redis: createRedisStore({ KV_REST_API_URL: "https://redis.test", KV_REST_API_TOKEN: "token" }, fakeRedis()),
  };
  for (const [name, store] of Object.entries(stores)) {
    const user = { id: "u1", email: "a@example.test", passwordHash: "x", workspaceId: null };
    assert.equal(await store.createUser(user), true, name);
    assert.equal(await store.createUser({ ...user, id: "u2" }), false, `${name}: one account per email`);
    assert.equal((await store.getUserByEmail("a@example.test")).id, "u1", name);
    await store.saveUser({ ...user, workspaceId: "w1" });
    assert.equal((await store.getUser("u1")).workspaceId, "w1", name);

    await store.saveWorkspace({ id: "w1", name: "One" });
    assert.equal((await store.getWorkspace("w1")).name, "One", name);
    assert.equal(await store.getWorkspace("w2"), null, name);

    await store.saveSession("s1", { userId: "u1" }, 60);
    assert.deepEqual(await store.getSession("s1"), { userId: "u1" }, name);
    await store.deleteSession("s1");
    assert.equal(await store.getSession("s1"), null, name);
    assert.deepEqual([await store.bumpRateLimit("k", 60), await store.bumpRateLimit("k", 60)], [1, 2], name);

    const older = callFromSarvam(incomingCall("0b7f5a0e-52c1-4f52-9d5f-0a4f8f0f7f11", { interaction_id: "old", start_datetime: "2026-12-20T08:00:00Z" })).call;
    const newer = callFromSarvam(incomingCall("0b7f5a0e-52c1-4f52-9d5f-0a4f8f0f7f11", { interaction_id: "new", start_datetime: "2026-12-22T08:00:00Z" })).call;
    await store.saveCall("w1", older);
    await store.saveCall("w1", newer);
    await store.saveCall("w1", newer);
    const list = await store.listCalls("w1");
    assert.deepEqual(list.map((c) => c.id), [newer.id, older.id], `${name}: newest first, each once`);
    assert.equal(list[0].transcript, undefined, `${name}: the list leaves out what was said`);
    assert.equal((await store.getCall("w1", newer.id)).transcript.length, 2, `${name}: the call's own page has it`);
    assert.equal(await store.getCall("w2", newer.id), null, `${name}: not under another business`);
    assert.deepEqual(await store.listCalls("w2"), [], name);
    assert.equal((await store.listCalls("w1", 1)).length, 1, name);
  }
  assert.ok(CALL_LIST_LIMIT >= 100);
});

test("without its two settings the Redis store says the database is not connected", () => {
  assert.throws(() => createRedisStore({}), /database is not connected/);
});
