/**
 * Leads from Facebook and Instagram lead ads, arriving by themselves: the
 * owner connects a Page, Meta tells us about each new lead, and we read it
 * and add it. Facebook itself is played by `fakeFacebook`; every name,
 * number and token here is made up.
 */
import test from "node:test";
import assert from "node:assert/strict";
import { makeApp, cookieOf, GOOD_PASSWORD, META } from "./helpers.mjs";
import { seal, unseal, leadFromMeta, newLeadsIn, SCOPES } from "../lib/meta.mjs";

const PAGE = { id: "1010101010", name: "City Dental Clinic", access_token: "page-token-AAA" };
const OTHER = { id: "2020202020", name: "City Dental Kids", access_token: "page-token-BBB" };

const answer = (status, body) => ({ ok: status < 400, status, json: async () => body });

/**
 * Facebook, as far as these pages talk to it. It remembers every request it
 * got. `webhooks` is where the app's lead news is sent: like Meta, it calls
 * the address with our word before it agrees to send anything there.
 */
function fakeFacebook({ pages = [PAGE, OTHER], leads = {}, subscribes = true, hears = true } = {}) {
  const calls = [];
  const webhooks = [];
  const facebook = { calls, leads, webhooks, app: null, readsOf: (id) => calls.filter((call) => call.path === `/${id}`).length };
  facebook.fetchImpl = async (url, options = {}) => {
    const at = new URL(url);
    const call = { method: options.method ?? "GET", path: at.pathname.replace(/^\/v[\d.]+/, ""), params: options.body ? new URLSearchParams(options.body) : at.searchParams };
    calls.push(call);
    if (call.path === `/${META.META_APP_ID}/subscriptions`) {
      if (call.params.get("access_token") !== `${META.META_APP_ID}|${META.META_APP_SECRET}`) return answer(400, { error: { code: 190 } });
      if (call.method === "GET") return answer(200, { data: webhooks });
      const check = hears && facebook.app
        ? await facebook.app.get("/meta/webhook", { query: { "hub.mode": "subscribe", "hub.verify_token": call.params.get("verify_token"), "hub.challenge": "424242" } })
        : null;
      if (check?.status !== 200 || check.rawText !== "424242") return answer(400, { error: { code: 2200 } });
      webhooks.push({ object: call.params.get("object"), callback_url: call.params.get("callback_url"), fields: [{ name: call.params.get("fields"), version: "v27.0" }], active: true });
      return answer(200, { success: true });
    }
    if (call.path === "/oauth/access_token") return answer(200, { access_token: call.params.get("code") ? "user-token-short" : "user-token-long" });
    if (call.path === "/me/accounts") return answer(200, { data: pages });
    if (call.path.endsWith("/subscribed_apps")) return subscribes ? answer(200, { success: true }) : answer(403, { error: { code: 200 } });
    const lead = leads[call.path.slice(1)];
    return typeof lead === "function" ? lead() : (lead ? answer(200, lead) : answer(404, { error: { code: 100 } }));
  };
  return facebook;
}

/** From here on, this app talks to this Facebook. */
function meet(app, facebook) {
  facebook.app = app;
  app.deps.fetchImpl = facebook.fetchImpl;
}

/** A lead the way Meta's Graph API describes one. */
const metaLead = (overrides = {}) => ({
  id: "777001", created_time: "2026-01-05T05:30:00+0000", platform: "fb", campaign_name: "Braces offer",
  field_data: [
    { name: "full_name", values: ["Ravi Kumar"] }, { name: "phone_number", values: ["+919876511111"] },
    { name: "email", values: ["Ravi@Example.test"] }, { name: "city", values: ["Hyderabad"] },
    { name: "which_treatment_do_you_need?", values: ["Braces"] },
  ],
  ...overrides,
});

/** What Meta posts to the webhook for these lead ids on one Page. */
const delivery = (leadIds, pageId = PAGE.id) => ({
  object: "page",
  entry: [{ id: pageId, time: 1766500000, changes: leadIds.map((id) => ({ field: "leadgen", value: { leadgen_id: id, page_id: pageId, form_id: "55", created_time: 1766500000 } })) }],
});

/** Goes to Facebook and back. Returns Facebook's answer page and the state used. */
async function toFacebookAndBack(app, owner, query = {}) {
  const start = await app.get("/meta/connect", { cookie: owner.cookie });
  const state = new URL(start.headers.Location).searchParams.get("state");
  // Coming back from facebook.com the browser sends the Lax state cookie, not the Strict login cookie.
  const back = await app.get("/meta/callback", { cookie: start.headers["Set-Cookie"].split(";")[0], query: { code: "code-from-facebook", state, ...query } });
  return { start, state, back };
}

/** The whole connection: Facebook, back, pick the Page. */
async function connect(app, owner, facebook, pageId = PAGE.id) {
  meet(app, facebook);
  await toFacebookAndBack(app, owner);
  return app.post("/leads/meta", { page: pageId }, { cookie: owner.cookie });
}

const leadsOf = (app, owner) => app.deps.leads.list(owner.workspace.id);

test("the lead news is set up with Meta by itself, with a word nobody has to type", async () => {
  // No word in the settings: the only one that works is the one we make when a Page is connected.
  const app = makeApp({ ...META, META_VERIFY_TOKEN: "" });
  const owner = await app.owner("owner@clinic.test");
  const ask = (word) => app.get("/meta/webhook", { query: { "hub.mode": "subscribe", "hub.verify_token": word, "hub.challenge": "99" } });
  assert.equal((await ask("")).status, 403, "an empty word is not a word");
  assert.equal((await ask("0".repeat(64))).status, 403, "a word we never made");

  const facebook = fakeFacebook();
  assert.equal((await connect(app, owner, facebook)).headers.Location, "/leads/meta?m=metaon");
  assert.deepEqual(facebook.webhooks, [{ object: "page", callback_url: "https://callnext.test/meta/webhook", fields: [{ name: "leadgen", version: "v27.0" }], active: true }]);
  const asked = facebook.calls.find((call) => call.method === "POST" && call.path.endsWith("/subscriptions"));
  assert.match(asked.params.get("verify_token"), /^[0-9a-f]{64}$/, "a fresh random word");
  const html = (await app.get("/leads/meta", { cookie: owner.cookie })).html;
  assert.ok(!html.includes(asked.params.get("verify_token")), "the word is on no page");

  // Once Meta is sending the news here, it is not asked again.
  await toFacebookAndBack(app, owner);
  await app.post("/leads/meta", { page: OTHER.id }, { cookie: owner.cookie });
  assert.equal(facebook.calls.filter((call) => call.method === "POST" && call.path.endsWith("/subscriptions")).length, 1);

  // Meta cannot reach our address, or will not agree: nothing is connected.
  const deaf = makeApp({ ...META, META_VERIFY_TOKEN: "" });
  const other = await deaf.owner("owner@clinic.test");
  assert.equal((await connect(deaf, other, fakeFacebook({ hears: false }))).headers.Location, "/leads/meta?m=metafailed");
  assert.equal((await deaf.store.getWorkspace(other.workspace.id)).metaPageId, undefined);
  assert.equal(await deaf.store.getMetaPage(PAGE.id), null);
});

test("a webhook set up by hand in Meta's dashboard is checked with the word in the settings", async () => {
  const app = makeApp(META);
  const ask = (query) => app.get("/meta/webhook", { query });
  const good = { "hub.mode": "subscribe", "hub.verify_token": META.META_VERIFY_TOKEN, "hub.challenge": "1158201444" };

  const ok = await ask(good);
  assert.equal(ok.status, 200);
  assert.equal(ok.rawText, "1158201444");
  assert.equal((await ask({ ...good, "hub.verify_token": "a guess" })).status, 403);
  assert.equal((await ask({ ...good, "hub.mode": "unsubscribe" })).status, 403);
  assert.equal((await ask({ ...good, "hub.challenge": "<script>alert(1)</script>" })).status, 403, "only a plain number or word is ever sent back");
  assert.equal((await ask({})).status, 403);
  assert.equal((await makeApp().get("/meta/webhook", { query: good })).status, 403, "off until the settings are there");
});

test("a delivery is believed only when Meta signed it with the app secret", async () => {
  const app = makeApp(META);
  const owner = await app.owner("owner@clinic.test");
  const facebook = fakeFacebook({ leads: { 777001: metaLead() } });
  await connect(app, owner, facebook);
  const readsBefore = facebook.calls.length;

  assert.equal((await app.metaDeliver(delivery(["777001"]), { signature: "sha256=" + "0".repeat(64) })).status, 401);
  assert.equal((await app.metaDeliver(delivery(["777001"]), { secret: "somebody else's secret" })).status, 401);
  assert.equal((await app.metaDeliver(delivery(["777001"]), { signature: "" })).status, 401);
  assert.equal((await app.metaDeliver("{not json")).status, 400);
  assert.equal(facebook.calls.length, readsBefore, "nothing is asked of Facebook for a delivery we do not believe");
  assert.equal((await leadsOf(app, owner)).length, 0);

  assert.equal((await makeApp().metaDeliver(delivery(["777001"]))).status, 503, "off until the settings are there");
});

test("a new lead on a connected Page becomes a lead here, once, with what the person filled in", async () => {
  const app = makeApp(META);
  const owner = await app.owner("owner@clinic.test");
  const facebook = fakeFacebook({ leads: { 777001: metaLead(), 777002: metaLead({ id: "777002", campaign_name: "Cleaning camp", platform: "ig" }) } });
  await connect(app, owner, facebook);

  assert.equal((await app.metaDeliver(delivery(["777001"]))).status, 200);
  const [lead] = await leadsOf(app, owner);
  assert.equal((await leadsOf(app, owner)).length, 1);
  assert.deepEqual(
    { name: lead.name, phone: lead.phone, email: lead.email, area: lead.area, need: lead.need, source: lead.source, enquiredOn: lead.enquiredOn, stage: lead.stage, via: lead.createdVia },
    { name: "Ravi Kumar", phone: "+919876511111", email: "ravi@example.test", area: "Hyderabad", need: "which treatment do you need?: Braces",
      source: "Facebook ad: Braces offer", enquiredOn: "2026-01-05", stage: "new", via: "meta" });

  const read = facebook.calls.find((call) => call.path === "/777001");
  assert.equal(read.params.get("access_token"), PAGE.access_token, "the lead is read with the Page's own token");
  assert.match(read.params.get("appsecret_proof"), /^[0-9a-f]{64}$/);
  assert.match(read.params.get("fields"), /field_data/);

  const history = await app.deps.leads.history(owner.workspace.id, lead.id);
  assert.deepEqual(history.map((item) => [item.type, item.text, item.by]),
    [["note", "Sent an enquiry through your Facebook or Instagram form: which treatment do you need?: Braces", "Meta lead form"]]);

  // Meta sends a delivery again when it is not sure we got it.
  assert.equal((await app.metaDeliver(delivery(["777001"]))).status, 200);
  assert.equal((await app.metaDeliver(delivery(["777001", "777001"]))).status, 200);
  assert.equal(facebook.readsOf("777001"), 1, "a lead already added is not even read again");
  assert.equal((await app.deps.leads.history(owner.workspace.id, lead.id)).length, 1);

  // The same person fills in another ad's form: one lead still, with a follow-up for today.
  assert.equal((await app.metaDeliver(delivery(["777002"]))).status, 200);
  const after = await leadsOf(app, owner);
  assert.equal(after.length, 1);
  assert.equal(after[0].source, "Facebook ad: Braces offer", "where they first came from is kept");
  assert.equal(after[0].tasks.filter((task) => !task.done).length, 1);
  assert.match((await app.deps.leads.history(owner.workspace.id, lead.id))[1].text, /^Enquired again through your Facebook or Instagram form/);

  const page = await app.get("/lead", { cookie: owner.cookie, query: { id: lead.id } });
  assert.match(page.html, /Sent an enquiry through your Facebook or Instagram form/);
  assert.match(page.html, /Meta lead form/);
  assert.match(page.html, /Came in from your Facebook or Instagram form/);
});

test("what a person wrote is kept, even when it does not fit our boxes", async () => {
  const fields = (field_data, more = {}) => leadFromMeta({ created_time: "2026-01-05T05:30:00+0000", field_data, ...more });

  const split = fields([{ name: "first_name", values: ["Sita"] }, { name: "last_name", values: ["Devi"] }, { name: "phone_number", values: ["98765 22222"] }], { platform: "ig" });
  assert.deepEqual([split.name, split.phone, split.source], ["Sita Devi", "+919876522222", "Instagram ad"]);

  const odd = fields([{ name: "full_name", values: ["Kiran"] }, { name: "phone_number", values: ["call my shop"] }, { name: "budget", values: ["5 to 10 lakhs"] }, { name: "message", values: ["2 BHK"] }]);
  assert.equal(odd.phone, "");
  assert.equal(odd.need, "2 BHK; Phone as typed: call my shop; budget: 5 to 10 lakhs", "a number we cannot read, and an answer that is not a rupee amount, stay as words");
  assert.equal(odd.value, undefined);
  assert.equal(odd.source, "Meta lead form", "Meta did not say which ad");

  assert.equal(fields([{ name: "email", values: ["lata@example.test"] }]).name, "lata@example.test", "a form that asked only for an email still gives a lead with a name on it");
  assert.equal(fields([{ name: "email", values: ["not an email"] }]).email, "");
  assert.equal(fields([], { created_time: "2999-01-01T00:00:00+0000" }).enquiredOn, undefined, "a day that has not happened yet is not believed");
  assert.equal(fields([{ name: "full_name", values: ["x".repeat(500)] }]).name.length, 120);

  // Through the webhook: no phone number is still a lead, and each delivery of it adds it once.
  const app = makeApp(META);
  const owner = await app.owner("owner@clinic.test");
  const facebook = fakeFacebook({ leads: { 777003: metaLead({ id: "777003", field_data: [{ name: "full_name", values: ["Lata"] }, { name: "email", values: ["lata@example.test"] }] }) } });
  await connect(app, owner, facebook);
  await app.metaDeliver(delivery(["777003"]));
  await app.metaDeliver(delivery(["777003"]));
  assert.deepEqual((await leadsOf(app, owner)).map((lead) => [lead.name, lead.phone, lead.email]), [["Lata", "", "lata@example.test"]]);
});

test("a Page nobody here connected, and news that is not a lead, are answered and left alone", async () => {
  const app = makeApp(META);
  const owner = await app.owner("owner@clinic.test");
  const facebook = fakeFacebook({ leads: { 777001: metaLead() } });
  await connect(app, owner, facebook);
  const before = facebook.calls.length;

  assert.equal((await app.metaDeliver(delivery(["777001"], "9999999999"))).status, 200, "another Page");
  assert.equal((await app.metaDeliver({ object: "user", entry: [] })).status, 200);
  assert.equal((await app.metaDeliver({ object: "page", entry: [{ id: PAGE.id, changes: [{ field: "feed", value: { leadgen_id: "777001", page_id: PAGE.id } }] }] })).status, 200);
  assert.equal((await app.metaDeliver({ object: "page", entry: [{ id: PAGE.id, changes: [{ field: "leadgen", value: { leadgen_id: "../me", page_id: PAGE.id } }] }] })).status, 200);
  assert.equal((await app.metaDeliver({ object: "page" })).status, 200);
  assert.equal(facebook.calls.length, before, "Facebook is not asked about any of them");
  assert.equal((await leadsOf(app, owner)).length, 0);

  assert.deepEqual(newLeadsIn(delivery(["1", "2"])), [{ leadId: "1", pageId: PAGE.id }, { leadId: "2", pageId: PAGE.id }]);
});

test("when Facebook is down the lead is asked for again; when it refuses, the owner is told", async () => {
  const app = makeApp(META);
  const owner = await app.owner("owner@clinic.test");
  const facebook = fakeFacebook({ leads: { 777001: () => answer(500, {}) } });
  await connect(app, owner, facebook);

  assert.equal((await app.metaDeliver(delivery(["777001"]))).status, 503, "Meta sends it again");
  facebook.leads[777001] = () => answer(400, { error: { code: 4, message: "too many calls" } });
  assert.equal((await app.metaDeliver(delivery(["777001"]))).status, 503);
  facebook.leads[777001] = () => { throw new Error("no network"); };
  assert.equal((await app.metaDeliver(delivery(["777001"]))).status, 503);
  assert.equal((await leadsOf(app, owner)).length, 0);
  assert.doesNotMatch((await app.get("/leads/meta", { cookie: owner.cookie })).html, /stopped giving us/);

  facebook.leads[777001] = metaLead();
  assert.equal((await app.metaDeliver(delivery(["777001"]))).status, 200);
  assert.equal((await leadsOf(app, owner)).length, 1, "nothing was lost");

  // The owner removed our access on Facebook: trying again will not help, so Meta is not asked to resend.
  facebook.leads[777004] = () => answer(400, { error: { code: 190, message: "token is no longer valid" } });
  assert.equal((await app.metaDeliver(delivery(["777004"]))).status, 200);
  const told = await app.get("/leads/meta", { cookie: owner.cookie });
  assert.match(told.html, /Facebook has stopped giving us this Page&#39;s leads|Facebook has stopped giving us this Page's leads/);
  assert.match(told.html, /Connect again/);

  facebook.leads[777005] = metaLead({ id: "777005", field_data: [{ name: "phone_number", values: ["98765 33333"] }] });
  assert.equal((await app.metaDeliver(delivery(["777005"]))).status, 200);
  assert.doesNotMatch((await app.get("/leads/meta", { cookie: owner.cookie })).html, /stopped giving us/, "it works again, so the warning goes");
});

test("a very large delivery is taken in parts", async () => {
  const app = makeApp(META);
  const owner = await app.owner("owner@clinic.test");
  const ids = Array.from({ length: 60 }, (_, i) => String(880000 + i));
  const facebook = fakeFacebook({ leads: Object.fromEntries(ids.map((id, i) => [id, metaLead({ id, field_data: [{ name: "phone_number", values: [`98760${String(i).padStart(5, "0")}`] }] })])) });
  await connect(app, owner, facebook);

  assert.equal((await app.metaDeliver(delivery(ids))).status, 503, "the rest is asked for again");
  assert.equal((await leadsOf(app, owner)).length, 50);
  assert.equal((await app.metaDeliver(delivery(ids))).status, 200);
  assert.equal((await leadsOf(app, owner)).length, 60);
  assert.equal(facebook.readsOf(ids[0]), 1);
});

test("connecting is offered only where it is switched on, and only the owner can do it", async () => {
  const off = makeApp();
  const offOwner = await off.owner("owner@clinic.test");
  assert.equal((await off.get("/leads/meta", { cookie: offOwner.cookie })).headers.Location, "/leads");
  assert.equal((await off.get("/meta/connect", { cookie: offOwner.cookie })).headers.Location, "/leads");
  assert.equal((await off.post("/leads/meta", { do: "disconnect" }, { cookie: offOwner.cookie })).headers.Location, "/leads");
  assert.equal((await off.get("/meta/callback", { query: { code: "x", state: "y" } })).headers.Location, "/leads");
  assert.doesNotMatch((await off.get("/leads", { cookie: offOwner.cookie })).html, /\/leads\/meta/);

  // While Meta has not approved the app for everyone, it is offered to named businesses only.
  const some = makeApp({ ...META, META_LEADS_FOR: "" });
  const first = await some.owner("first@clinic.test");
  const second = await some.owner("second@clinic.test", "Second Clinic");
  some.deps.config.META_LEADS_FOR = ` ${first.workspace.id} , another-id`;
  assert.equal((await some.get("/leads/meta", { cookie: first.cookie })).status, 200);
  assert.match((await some.get("/leads", { cookie: first.cookie })).html, /href="\/leads\/meta"/);
  assert.equal((await some.get("/leads/meta", { cookie: second.cookie })).headers.Location, "/leads");
  assert.doesNotMatch((await some.get("/leads", { cookie: second.cookie })).html, /\/leads\/meta/);

  assert.equal((await some.get("/leads/meta")).headers.Location, "/login");
  assert.equal((await some.get("/meta/connect")).headers.Location, "/login");

  // Staff see what is connected and cannot change it.
  const app = makeApp(META);
  const owner = await app.owner("owner@clinic.test");
  await app.post("/team/invite", { do: "make" }, { cookie: owner.cookie });
  const k = (await app.store.getWorkspace(owner.workspace.id)).invite.token;
  const staff = cookieOf(await app.post("/signup", { email: "staff@clinic.test", password: GOOD_PASSWORD }));
  await app.post("/join", { b: owner.workspace.id, k, name: "Sana Begum" }, { cookie: staff });
  const facebook = fakeFacebook();
  await connect(app, owner, facebook);

  const seen = await app.get("/leads/meta", { cookie: staff });
  assert.match(seen.html, /Connected to City Dental Clinic/);
  assert.match(seen.html, /Only the owner, Test Owner, can connect or disconnect the Page/);
  assert.doesNotMatch(seen.html, /\/meta\/connect|value="disconnect"/);
  assert.equal((await app.get("/meta/connect", { cookie: staff })).headers.Location, "/leads/meta?m=owneronly");
  assert.equal((await app.post("/leads/meta", { do: "disconnect" }, { cookie: staff })).headers.Location, "/leads/meta?m=owneronly");
  assert.equal((await app.store.getWorkspace(owner.workspace.id)).metaPageId, PAGE.id, "still connected");
});

test("the owner goes to Facebook and back, picks the Page, and its token is never shown", async () => {
  const app = makeApp(META);
  const owner = await app.owner("owner@clinic.test");
  const facebook = fakeFacebook();
  meet(app, facebook);

  const before = await app.get("/leads/meta", { cookie: owner.cookie });
  assert.match(before.html, /Connect your Facebook Page/);
  assert.match(before.html, /href="\/meta\/connect"/);

  const { start, state, back } = await toFacebookAndBack(app, owner);
  const dialog = new URL(start.headers.Location);
  assert.equal(`${dialog.origin}${dialog.pathname}`.replace(/\/v[\d.]+\//, "/"), "https://www.facebook.com/dialog/oauth");
  assert.equal(dialog.searchParams.get("client_id"), META.META_APP_ID);
  assert.equal(dialog.searchParams.get("redirect_uri"), "https://callnext.test/meta/callback", "built from our own setting, never from the request");
  assert.deepEqual(dialog.searchParams.get("scope").split(","), SCOPES);
  assert.ok(SCOPES.includes("leads_retrieval") && !SCOPES.some((scope) => /publish|messag|instagram/.test(scope)), "nothing that posts or messages is asked for");
  assert.match(state, /^[0-9a-f]{64}$/);
  // A Meta app with a saved login configuration sends its id, and the permissions come from the configuration.
  const configured = makeApp({ ...META, META_LOGIN_CONFIG_ID: "9988776655" });
  const asked = new URL((await configured.get("/meta/connect", { cookie: (await configured.owner("owner@clinic.test")).cookie })).headers.Location).searchParams;
  assert.deepEqual([asked.get("config_id"), asked.get("scope"), asked.get("response_type")], ["9988776655", null, "code"]);
  assert.match(start.headers["Set-Cookie"], /^cn_mstate=[0-9a-f]{64}; HttpOnly; Secure; SameSite=Lax; Path=\/meta;/);

  assert.equal(back.status, 200);
  assert.match(back.html, /url=\/leads\/meta"/, "a small page moves on, so the login cookie is sent again");
  assert.match([back.headers["Set-Cookie"]].flat().join(), /cn_mstate=; /);
  const exchange = facebook.calls.filter((call) => call.path === "/oauth/access_token");
  assert.equal(exchange[0].params.get("code"), "code-from-facebook");
  assert.equal(exchange[1].params.get("grant_type"), "fb_exchange_token", "a long-lived token, so the Page's token does not run out");
  assert.equal(facebook.calls.find((call) => call.path === "/me/accounts").params.get("access_token"), "user-token-long");
  assert.equal((await app.store.getWorkspace(owner.workspace.id)).metaPageId, undefined, "nothing is connected until the owner picks");

  const pick = await app.get("/leads/meta", { cookie: owner.cookie });
  assert.match(pick.html, /Pick your Page/);
  assert.match(pick.html, new RegExp(`value="${PAGE.id}" checked>City Dental Clinic`));
  assert.match(pick.html, new RegExp(`value="${OTHER.id}">City Dental Kids`));

  assert.equal((await app.post("/leads/meta", { page: "3030303030" }, { cookie: owner.cookie })).headers.Location, "/leads/meta?m=metaexpired", "only a Page Facebook gave us");
  assert.equal((await app.post("/leads/meta", { page: PAGE.id }, { cookie: owner.cookie })).headers.Location, "/leads/meta?m=metaon");

  const subscribe = facebook.calls.find((call) => call.path === `/${PAGE.id}/subscribed_apps`);
  assert.deepEqual([subscribe.method, subscribe.params.get("subscribed_fields"), subscribe.params.get("access_token")], ["POST", "leadgen", PAGE.access_token]);
  assert.equal((await app.store.getWorkspace(owner.workspace.id)).metaPageId, PAGE.id);

  const kept = await app.store.getMetaPage(PAGE.id);
  assert.equal(kept.workspaceId, owner.workspace.id);
  assert.ok(!JSON.stringify(kept).includes(PAGE.access_token), "the token is not kept as it is");
  assert.equal(unseal(kept.token, META.META_APP_SECRET), PAGE.access_token);

  const done = await app.get("/leads/meta", { cookie: owner.cookie, query: { m: "metaon" } });
  assert.match(done.html, /Connected to City Dental Clinic/);
  assert.match(done.html, /Connected\. New leads from this Page now arrive here by themselves\./);
  assert.doesNotMatch(done.html, /Pick your Page/);
  for (const html of [before.html, back.html, pick.html, done.html]) {
    assert.ok(![PAGE.access_token, OTHER.access_token, kept.token, "user-token", META.META_APP_SECRET].some((secret) => html.includes(secret)), "no token or secret on any page");
  }
});

test("an attempt that is cancelled, old, forged or refused connects nothing", async () => {
  const app = makeApp(META);
  const owner = await app.owner("owner@clinic.test");
  const facebook = fakeFacebook();
  meet(app, facebook);
  const landsOn = (res) => /url=([^"]+)"/.exec(res.html)[1];

  assert.equal(landsOn((await toFacebookAndBack(app, owner, { error: "access_denied" })).back), "/leads/meta?m=metacancel");

  const start = await app.get("/meta/connect", { cookie: owner.cookie });
  const state = new URL(start.headers.Location).searchParams.get("state");
  const stateCookie = start.headers["Set-Cookie"].split(";")[0];
  const back = (cookie, query) => app.get("/meta/callback", { cookie, query: { code: "code-from-facebook", ...query } });
  assert.equal(landsOn(await back("", { state })), "/leads/meta?m=metaexpired", "another browser cannot finish it");
  assert.equal(landsOn(await back(stateCookie, { state: "0".repeat(64) })), "/leads/meta?m=metaexpired");
  assert.equal(landsOn(await back(`cn_mstate=${"0".repeat(64)}`, { state: "0".repeat(64) })), "/leads/meta?m=metaexpired", "a state we never made");
  assert.equal(facebook.calls.length, 0, "Facebook is not asked anything for an attempt we do not believe");
  assert.equal(landsOn(await back(stateCookie, { state })), "/leads/meta", "the real one works");
  assert.equal(landsOn(await back(stateCookie, { state })), "/leads/meta?m=metaexpired", "and only once");

  await app.post("/leads/meta", { do: "forget" }, { cookie: owner.cookie });
  assert.doesNotMatch((await app.get("/leads/meta", { cookie: owner.cookie })).html, /Pick your Page/, "Start again clears the Pages");

  app.deps.fetchImpl = fakeFacebook({ pages: [] }).fetchImpl;
  assert.equal(landsOn((await toFacebookAndBack(app, owner)).back), "/leads/meta?m=metanopages");
  app.deps.fetchImpl = async () => answer(400, { error: { code: 100 } });
  assert.equal(landsOn((await toFacebookAndBack(app, owner)).back), "/leads/meta?m=metafailed");

  // Facebook gives the Pages, then will not let us hear about the one picked.
  const refusing = fakeFacebook({ subscribes: false });
  assert.equal((await connect(app, owner, refusing)).headers.Location, "/leads/meta?m=metarefused");
  assert.equal((await app.store.getWorkspace(owner.workspace.id)).metaPageId, undefined);
  assert.equal(await app.store.getMetaPage(PAGE.id), null);
  for (const m of ["metacancel", "metaexpired", "metafailed", "metanopages", "metarefused", "metataken"]) {
    assert.match((await app.get("/leads/meta", { cookie: owner.cookie, query: { m } })).html, /class="note note-error"/, `${m} is shown as a problem`);
  }
});

test("one Page feeds one business, and disconnecting stops it", async () => {
  const app = makeApp(META);
  const owner = await app.owner("owner@clinic.test");
  const rival = await app.owner("rival@clinic.test", "Rival Clinic");
  const facebook = fakeFacebook({ leads: { 777001: metaLead(), 777002: metaLead({ id: "777002" }) } });
  assert.equal((await connect(app, owner, facebook)).headers.Location, "/leads/meta?m=metaon");

  assert.equal((await connect(app, rival, facebook)).headers.Location, "/leads/meta?m=metataken");
  assert.equal((await app.store.getWorkspace(rival.workspace.id)).metaPageId, undefined);
  await app.metaDeliver(delivery(["777001"]));
  assert.equal((await leadsOf(app, owner)).length, 1);
  assert.equal((await leadsOf(app, rival)).length, 0, "the lead goes to the business that connected the Page, and to nobody else");

  // Picking another Page lets go of the first.
  await toFacebookAndBack(app, owner);
  assert.equal((await app.post("/leads/meta", { page: OTHER.id }, { cookie: owner.cookie })).headers.Location, "/leads/meta?m=metaon");
  assert.equal(await app.store.getMetaPage(PAGE.id), null);
  assert.ok(facebook.calls.some((call) => call.method === "DELETE" && call.path === `/${PAGE.id}/subscribed_apps` && call.params.get("access_token") === PAGE.access_token));
  assert.equal((await app.metaDeliver(delivery(["777002"]))).status, 200);
  assert.equal(facebook.readsOf("777002"), 0, "a Page that was let go is not read");

  assert.equal((await app.post("/leads/meta", { do: "disconnect" }, { cookie: owner.cookie })).headers.Location, "/leads/meta?m=metaoff");
  assert.equal(await app.store.getMetaPage(OTHER.id), null);
  assert.ok(!("metaPageId" in (await app.store.getWorkspace(owner.workspace.id))));
  assert.ok(facebook.calls.some((call) => call.method === "DELETE" && call.path === `/${OTHER.id}/subscribed_apps`));
  assert.match((await app.get("/leads/meta", { cookie: owner.cookie })).html, /Connect your Facebook Page/);
  assert.equal((await leadsOf(app, owner)).length, 1, "the leads already here stay");

  assert.equal((await connect(app, rival, facebook)).headers.Location, "/leads/meta?m=metaon", "a Page that was let go can be connected by someone else");
});

test("a Page's token is sealed with the app secret, and opens with nothing else", () => {
  const sealed = seal("page-token-AAA", "secret one");
  assert.ok(!sealed.includes("page-token-AAA"));
  assert.notEqual(seal("page-token-AAA", "secret one"), sealed, "sealed differently every time");
  assert.equal(unseal(sealed, "secret one"), "page-token-AAA");
  assert.equal(unseal(sealed, "secret two"), "");
  assert.equal(unseal(`${sealed.slice(0, -2)}AA`, "secret one"), "", "changed in keeping");
  assert.equal(unseal("", "secret one"), "");
  assert.equal(unseal(undefined, "secret one"), "");
});
