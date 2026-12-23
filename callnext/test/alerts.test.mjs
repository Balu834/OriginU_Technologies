/**
 * Alerts on a phone or computer. The push carries no words, goes only to a
 * browser's push service, and only to the devices of the business it is for.
 */
import test from "node:test";
import assert from "node:assert/strict";
import crypto from "node:crypto";
import { makeApp, cookieOf, incomingCall, GOOD_PASSWORD } from "./helpers.mjs";
import { newServerKeys, vapidHeader, isPushEndpoint, createPusher } from "../lib/push.mjs";

const PHONE = "https://fcm.googleapis.com/fcm/send/owner-phone";
const LAPTOP = "https://updates.push.services.mozilla.com/wpush/v2/owner-laptop";
const OTHER = "https://web.push.apple.com/other-business-phone";

/** Stands in for the push services: remembers where a push went and answers as told. */
function fakePusher(app, answers = {}) {
  const pushed = [];
  app.deps.pusher = { send: async (endpoint) => { pushed.push(endpoint); return answers[endpoint] ?? "sent"; } };
  return pushed;
}

test("the header that signs a push is one a push service can check", () => {
  const keys = newServerKeys();
  const now = Date.now();
  const header = vapidHeader(PHONE, keys, "https://callnext.test", now);
  const [, token, publicKey] = /^vapid t=([\w.-]+), k=([\w-]+)$/.exec(header);
  assert.equal(publicKey, keys.publicKey);
  const raw = Buffer.from(publicKey, "base64url");
  assert.equal(raw.length, 65, "the public key in the form browsers ask for");

  const [head, claims, signature] = token.split(".");
  assert.deepEqual(JSON.parse(Buffer.from(head, "base64url")), { typ: "JWT", alg: "ES256" });
  const said = JSON.parse(Buffer.from(claims, "base64url"));
  assert.equal(said.aud, "https://fcm.googleapis.com");
  assert.equal(said.sub, "https://callnext.test");
  assert.ok(said.exp > now / 1000 && said.exp <= now / 1000 + 24 * 3600, "push services refuse a token good for more than a day");

  const key = crypto.createPublicKey({ format: "jwk", key: { kty: "EC", crv: "P-256", x: raw.subarray(1, 33).toString("base64url"), y: raw.subarray(33).toString("base64url") } });
  assert.ok(crypto.verify("sha256", Buffer.from(`${head}.${claims}`), { key, dsaEncoding: "ieee-p1363" }, Buffer.from(signature, "base64url")));
});

test("a push carries no words and its result is read plainly", async () => {
  const keys = newServerKeys();
  const calls = [];
  const pusher = (status) => createPusher({ fetchFn: async (url, options) => { calls.push([url, options]); return { status, ok: status >= 200 && status < 300 }; } });
  assert.equal(await pusher(201).send(PHONE, keys, "https://callnext.test"), "sent");
  assert.equal(await pusher(410).send(PHONE, keys, "https://callnext.test"), "gone");
  assert.equal(await pusher(404).send(PHONE, keys, "https://callnext.test"), "gone");
  assert.equal(await pusher(500).send(PHONE, keys, "https://callnext.test"), "failed");
  assert.equal(await createPusher({ fetchFn: async () => { throw new Error("offline"); } }).send(PHONE, keys, "x"), "failed");
  const [url, options] = calls[0];
  assert.equal(url, PHONE);
  assert.equal(options.method, "POST");
  assert.equal(options.body, undefined, "nothing about a lead is sent");
  assert.equal(options.headers.TTL, "86400");
  assert.match(options.headers.Authorization, /^vapid t=/);
});

test("only a browser's push service is ever posted to", () => {
  for (const good of [PHONE, LAPTOP, OTHER, "https://wns2-pn1p.notify.windows.com/w/?token=abc"]) assert.equal(isPushEndpoint(good), true, good);
  for (const bad of [
    "", null, "not a url", "http://fcm.googleapis.com/fcm/send/x", "https://evil.example/fcm.googleapis.com",
    "https://fcm.googleapis.com.evil.example/x", "https://localhost/x", "https://169.254.169.254/latest", "https://user@fcm.googleapis.com/x",
    "https://fcm.googleapis.com:8443/x", `https://fcm.googleapis.com/${"x".repeat(1000)}`,
  ]) assert.equal(isPushEndpoint(bad), false, String(bad));
});

test("each person switches alerts on for their own device, and only when logged in", async () => {
  const app = makeApp();
  const owner = await app.owner("owner@clinic.test");
  const b = owner.workspace.id;
  const pushed = fakePusher(app);

  for (const path of ["/alerts/on", "/alerts/off", "/alerts/test"]) {
    const res = await app.post(path, { endpoint: PHONE });
    assert.equal(res.status, 401);
    assert.deepEqual(res.body, { ok: false });
  }
  assert.equal((await app.get("/alerts")).headers.Location, "/login");

  const page = await app.get("/alerts", { cookie: owner.cookie });
  assert.equal(page.status, 200);
  const key = /data-key="([\w-]+)"/.exec(page.html)[1];
  assert.equal(Buffer.from(key, "base64url").length, 65);
  assert.ok((await app.get("/alerts", { cookie: owner.cookie })).html.includes(`data-key="${key}"`), "the server's key is made once and stays");
  assert.match(page.html, /Switch alerts on/);
  assert.match(page.html, /shows no name or number/);
  assert.match((await app.get("/dashboard", { cookie: owner.cookie })).html, /href="\/alerts"/);
  assert.match(page.html, /rel="manifest" href="\/manifest\.webmanifest"/);

  const bad = await app.post("/alerts/on", { endpoint: "https://evil.example/collect" }, { cookie: owner.cookie });
  assert.equal(bad.status, 400);
  assert.equal(((await app.store.getWorkspace(b)).alertDevices ?? []).length, 0);

  assert.deepEqual((await app.post("/alerts/on", { endpoint: PHONE }, { cookie: owner.cookie })).body, { ok: true });
  await app.post("/alerts/on", { endpoint: PHONE }, { cookie: owner.cookie });
  await app.post("/alerts/on", { endpoint: LAPTOP }, { cookie: owner.cookie });
  const devices = (await app.store.getWorkspace(b)).alertDevices;
  assert.deepEqual(devices.map((d) => [d.endpoint, d.userId]), [[PHONE, owner.user.id], [LAPTOP, owner.user.id]], "a device is kept once");

  const tested = await app.post("/alerts/test", {}, { cookie: owner.cookie });
  assert.deepEqual(tested.body, { ok: true, sent: 2 });
  assert.deepEqual(pushed.sort(), [PHONE, LAPTOP].sort());

  await app.post("/alerts/off", { endpoint: PHONE }, { cookie: owner.cookie });
  assert.deepEqual((await app.store.getWorkspace(b)).alertDevices.map((d) => d.endpoint), [LAPTOP]);
  assert.equal((await app.post("/alerts/on", { endpoint: PHONE }, { cookie: owner.cookie, headers: { origin: "https://evil.example" } })).status, 403);
});

test("an enquiry alerts the business it is for, and nobody else", async () => {
  const app = makeApp();
  const owner = await app.owner("owner@clinic.test");
  const other = await app.owner("other@salon.test", "Glow Salon");
  const b = owner.workspace.id;
  await app.post("/leads/form", { on: "yes" }, { cookie: owner.cookie });
  await app.post("/alerts/on", { endpoint: PHONE }, { cookie: owner.cookie });
  await app.post("/alerts/on", { endpoint: LAPTOP }, { cookie: owner.cookie });
  await app.post("/alerts/on", { endpoint: OTHER }, { cookie: other.cookie });
  const pushed = fakePusher(app, { [LAPTOP]: "gone" });

  assert.equal((await app.post("/enquiry", { b, name: "Ravi Kumar", phone: "98765 00051", need: "Tooth pain" })).status, 200);
  assert.deepEqual(pushed.sort(), [PHONE, LAPTOP].sort(), "both of the clinic's devices, and not the salon's");
  assert.deepEqual((await app.store.getWorkspace(b)).alertDevices.map((d) => d.endpoint), [PHONE], "a device that no longer takes alerts is forgotten");
  assert.equal((await app.store.getWorkspace(other.workspace.id)).alertDevices.length, 1);

  // Nothing is sent for an enquiry that was not saved.
  pushed.length = 0;
  await app.post("/enquiry", { b, name: "Bot", phone: "98765 00052", website: "http://spam.example" });
  await app.post("/enquiry", { b, name: "Ravi", phone: "12" });
  assert.deepEqual(pushed, []);

  // The same person asking again is worth an alert too.
  await app.post("/enquiry", { b, name: "Ravi Kumar", phone: "98765 00051" });
  assert.deepEqual(pushed, [PHONE]);

  // A push service that is down never breaks the form.
  app.deps.pusher = { send: () => { throw new Error("push service down"); } };
  const still = await app.post("/enquiry", { b, name: "Sana", phone: "98765 00053" });
  assert.equal(still.status, 200);
  assert.match(still.html, /Thank you, Sana/);
  assert.equal((await app.deps.leads.list(b)).length, 2);
  assert.equal((await app.store.getWorkspace(b)).alertDevices.length, 1, "a failed push does not forget the device");
});

test("a call alerts the owner only when somebody is interested or asks for a call back", async () => {
  const app = makeApp();
  const owner = await app.owner("owner@clinic.test");
  const b = owner.workspace.id;
  await app.post("/alerts/on", { endpoint: PHONE }, { cookie: owner.cookie });
  const pushed = fakePusher(app);
  const call = (id, interest, more = {}) => app.deliver(incomingCall(b, {
    interaction_id: id, final_agent_variables: { call_summary: "Spoke.", interest_level: interest, need: "Cleaning", do_not_call: "no" }, ...more,
  }));

  assert.equal((await call("20261223/a", "interested")).status, 200);
  assert.deepEqual(pushed, [PHONE]);
  await call("20261223/b", "call back later", { user_phone_number: "+919876500061" });
  assert.equal(pushed.length, 2);
  await call("20261223/c", "not interested", { user_phone_number: "+919876500062" });
  await call("20261223/d", "", { user_phone_number: "+919876500063" });
  assert.equal(pushed.length, 2, "an ordinary call or a no does not ring the owner's phone");
});

test("a removed staff login stops getting the business's alerts", async () => {
  const app = makeApp();
  const owner = await app.owner("owner@clinic.test");
  const b = owner.workspace.id;
  await app.post("/team/invite", { do: "make" }, { cookie: owner.cookie });
  const k = (await app.store.getWorkspace(b)).invite.token;
  const staffCookie = cookieOf(await app.post("/signup", { email: "staff@clinic.test", password: GOOD_PASSWORD }));
  await app.post("/join", { b, k, name: "Sana Begum" }, { cookie: staffCookie });
  const staff = await app.store.getUserByEmail("staff@clinic.test");

  await app.post("/alerts/on", { endpoint: PHONE }, { cookie: owner.cookie });
  await app.post("/alerts/on", { endpoint: LAPTOP }, { cookie: staffCookie });
  const pushed = fakePusher(app);
  assert.deepEqual((await app.post("/alerts/test", {}, { cookie: staffCookie })).body, { ok: true, sent: 1 });
  assert.deepEqual(pushed, [LAPTOP], "a test alert goes only to your own devices");
  // One person cannot switch off another person's device.
  await app.post("/alerts/off", { endpoint: PHONE }, { cookie: staffCookie });
  assert.equal((await app.store.getWorkspace(b)).alertDevices.length, 2);

  await app.post("/team/remove", { user: staff.id }, { cookie: owner.cookie });
  assert.deepEqual((await app.store.getWorkspace(b)).alertDevices.map((d) => d.endpoint), [PHONE]);
  assert.equal((await app.post("/alerts/on", { endpoint: LAPTOP }, { cookie: staffCookie })).status, 401);
});

test("the service worker and the home-screen file are served, and say nothing about anyone", async () => {
  const app = makeApp();
  const worker = await app.get("/sw.js");
  assert.equal(worker.status, 200);
  assert.match(worker.contentType, /^text\/javascript/);
  assert.match(worker.rawText, /addEventListener\('push'/);
  assert.match(worker.rawText, /A new lead or call needs you\./);
  assert.doesNotMatch(worker.rawText, /fetch\(/, "it asks the server for nothing");
  new Function(worker.rawText.replace(/\bself\b/g, "({ addEventListener() {} })"));

  const manifest = await app.get("/manifest.webmanifest");
  assert.equal(manifest.status, 200);
  const parsed = JSON.parse(manifest.rawText);
  assert.equal(parsed.display, "standalone");
  assert.equal(parsed.start_url, "/dashboard");
});
