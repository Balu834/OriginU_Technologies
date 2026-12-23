/**
 * Staff logins. The owner hands one person a secret link; that person joins
 * with a login of their own. Staff work on the leads; the owner alone
 * exports, deletes, changes the enquiry form and manages the people.
 */
import test from "node:test";
import assert from "node:assert/strict";
import crypto from "node:crypto";
import { makeApp, cookieOf, GOOD_PASSWORD } from "./helpers.mjs";

/** Makes an invite link for the owner's business and returns its token. */
async function invite(app, owner) {
  assert.equal((await app.post("/team/invite", { do: "make" }, { cookie: owner.cookie })).headers.Location, "/team?m=invited");
  return (await app.store.getWorkspace(owner.workspace.id)).invite.token;
}

/** Creates a login and joins the owner's business with it. Returns the login cookie and the user. */
async function staffOf(app, owner, email, name) {
  const k = await invite(app, owner);
  const cookie = cookieOf(await app.post("/signup", { email, password: GOOD_PASSWORD }));
  assert.equal((await app.post("/join", { b: owner.workspace.id, k, name }, { cookie })).headers.Location, "/dashboard");
  return { cookie, user: await app.store.getUserByEmail(email) };
}

test("the owner makes an invite link and one person joins with a login of their own", async () => {
  const app = makeApp();
  const owner = await app.owner("owner@clinic.test");
  const b = owner.workspace.id;

  const before = await app.get("/team", { cookie: owner.cookie });
  assert.equal(before.status, 200);
  assert.match(before.html, /Owner \(you\)/);
  assert.match(before.html, /Make an invite link/);
  assert.match((await app.get("/dashboard", { cookie: owner.cookie })).html, /href="\/team"/, "the Team page is linked from every page");

  const k = await invite(app, owner);
  assert.ok(k.length >= 32, "long enough that it cannot be guessed");
  const link = `${app.deps.config.PUBLIC_BASE_URL}/join?b=${b}&amp;k=${k}`;
  const withLink = await app.get("/team", { cookie: owner.cookie, query: { m: "invited" } });
  assert.ok(withLink.html.includes(`value="${link}"`) && withLink.html.includes(`data-copy="${link}"`), "the owner sees and can copy the link");
  assert.match(withLink.html, /works once/);

  // The person opens the link from WhatsApp: the first stop only remembers it and moves on inside the site.
  const first = await app.get("/join", { query: { b, k } });
  assert.equal(first.status, 200);
  assert.ok(first.html.includes(`/join?b=${b}&amp;k=${k}&amp;go=1`));
  const remembered = String(first.headers["Set-Cookie"]).split(";")[0];
  assert.match(remembered, /^cn_join=/);
  assert.match(String(first.headers["Set-Cookie"]), /HttpOnly; Secure/);

  const start = await app.get("/join", { query: { b, k, go: "1" } });
  assert.match(start.html, /Join City Dental Clinic/);
  assert.match(start.html, /href="\/signup"/);

  // They create their login, and land back on the invite instead of "tell us about your business".
  const signup = await app.post("/signup", { email: "staff@clinic.test", password: GOOD_PASSWORD }, { cookie: remembered });
  assert.equal(signup.headers.Location, "/onboarding");
  const cookie = cookieOf(signup);
  const both = `${cookie}; ${remembered}`;
  assert.equal((await app.get("/onboarding", { cookie: both })).headers.Location, `/join?b=${b}&k=${k}&go=1`);
  const confirm = await app.get("/join", { cookie: both, query: { b, k, go: "1" } });
  assert.match(confirm.html, /logged in as staff@clinic\.test/);

  const noName = await app.post("/join", { b, k, name: "   " }, { cookie: both });
  assert.equal(noName.status, 400);
  assert.match(noName.html, /Enter your name\./);

  const joined = await app.post("/join", { b, k, name: "Sana Begum" }, { cookie: both });
  assert.equal(joined.headers.Location, "/dashboard");
  assert.match(String(joined.headers["Set-Cookie"]), /^cn_join=; .*Max-Age=0/);
  assert.match((await app.get("/dashboard", { cookie })).html, /City Dental Clinic/);

  const workspace = await app.store.getWorkspace(b);
  assert.equal(workspace.invite, null, "the link is used up");
  assert.deepEqual(workspace.members.map((m) => [m.email, m.name]), [["staff@clinic.test", "Sana Begum"]]);
  assert.equal((await app.get("/join", { query: { b, k } })).status, 404, "a second person cannot use the same link");

  const after = await app.get("/team", { cookie: owner.cookie });
  assert.match(after.html, /Sana Begum/);
  assert.match(after.html, /Yes, remove Sana Begum/);
  assert.match(after.html, /Make an invite link/, "one link, one person: the next person needs a new link");
});

test("staff work on the leads under their own name; only the owner exports, deletes and manages", async () => {
  const app = makeApp();
  const owner = await app.owner("owner@clinic.test");
  const b = owner.workspace.id;
  await app.post("/leads/new", { name: "Ravi Kumar", phone: "98765 00041" }, { cookie: owner.cookie });
  const [{ id }] = await app.deps.leads.list(b);
  const staff = await staffOf(app, owner, "staff@clinic.test", "Sana Begum");

  // Staff see the business's leads and their notes carry their name.
  const list = await app.get("/leads", { cookie: staff.cookie });
  assert.match(list.html, /Ravi Kumar/);
  assert.doesNotMatch(list.html, /export\.csv/);
  assert.equal((await app.post("/lead/note", { id, note: "Will visit on Monday" }, { cookie: staff.cookie })).headers.Location, `/lead?id=${id}&m=noted`);
  const lead = await app.get("/lead", { cookie: staff.cookie, query: { id } });
  assert.match(lead.html, /Will visit on Monday/);
  assert.match(lead.html, /Sana Begum/);
  assert.doesNotMatch(lead.html, /Delete this lead/);
  assert.match((await app.get("/lead", { cookie: owner.cookie, query: { id } })).html, /Delete this lead/);

  // What only the owner may do is refused, not just hidden.
  assert.equal((await app.get("/leads/export.csv", { cookie: staff.cookie })).headers.Location, "/leads?m=owneronly");
  assert.match((await app.get("/leads", { cookie: staff.cookie, query: { m: "owneronly" } })).html, /Only the owner can do that\./);
  assert.equal((await app.post("/lead/delete", { id }, { cookie: staff.cookie })).headers.Location, `/lead?id=${id}&m=owneronly`);
  assert.equal((await app.deps.leads.list(b)).length, 1);
  assert.equal((await app.post("/leads/form", { on: "yes" }, { cookie: staff.cookie })).headers.Location, "/leads/form?m=owneronly");
  assert.equal((await app.post("/leads/form", { lang: "te" }, { cookie: staff.cookie })).headers.Location, "/leads/form?m=owneronly");
  const formPage = await app.get("/leads/form", { cookie: staff.cookie });
  assert.match(formPage.html, /Only the owner, Test Owner, can switch it on\./);
  assert.doesNotMatch(formPage.html, /Switch my form on/);

  const team = await app.get("/team", { cookie: staff.cookie });
  assert.match(team.html, /You are staff at City Dental Clinic/);
  assert.doesNotMatch(team.html, /Make an invite link|Yes, remove/);
  assert.equal((await app.post("/team/invite", { do: "make" }, { cookie: staff.cookie })).headers.Location, "/team");
  assert.equal((await app.post("/team/remove", { user: staff.user.id }, { cookie: staff.cookie })).headers.Location, "/team");
  const workspace = await app.store.getWorkspace(b);
  assert.equal(workspace.invite, null);
  assert.equal(workspace.members.length, 1);
  assert.ok(!workspace.enquiryForm && !workspace.enquiryLang);

  // Once the owner switches the form on, staff can see and share its link, and still not change it.
  await app.post("/leads/form", { on: "yes" }, { cookie: owner.cookie });
  const shared = await app.get("/leads/form", { cookie: staff.cookie });
  assert.match(shared.html, /Copy link/);
  assert.doesNotMatch(shared.html, /Switch the form off<\/button>|Save language/);

  // The owner still can.
  assert.equal((await app.get("/leads/export.csv", { cookie: owner.cookie })).status, 200);
  assert.equal((await app.post("/lead/delete", { id }, { cookie: owner.cookie })).headers.Location, "/leads?m=deleted");
});

test("a removed staff login is out at once, their notes stay, and another business cannot remove them", async () => {
  const app = makeApp();
  const owner = await app.owner("owner@clinic.test");
  const other = await app.owner("other@salon.test", "Glow Salon");
  const b = owner.workspace.id;
  await app.post("/leads/new", { name: "Ravi Kumar", phone: "98765 00041" }, { cookie: owner.cookie });
  const [{ id }] = await app.deps.leads.list(b);
  const staff = await staffOf(app, owner, "staff@clinic.test", "Sana Begum");
  await app.post("/lead/note", { id, note: "Will visit on Monday" }, { cookie: staff.cookie });

  assert.equal((await app.post("/team/remove", { user: staff.user.id }, { cookie: other.cookie })).headers.Location, "/team?m=problem");
  assert.equal((await app.store.getWorkspace(b)).members.length, 1);
  assert.doesNotMatch((await app.get("/team", { cookie: other.cookie })).html, /Sana Begum|staff@clinic\.test/);
  assert.equal((await app.post("/team/remove", { user: owner.user.id }, { cookie: owner.cookie })).headers.Location, "/team?m=problem", "the owner is not staff and cannot be removed");

  assert.equal((await app.post("/team/remove", { user: staff.user.id }, { cookie: owner.cookie })).headers.Location, "/team?m=removed");
  assert.equal((await app.store.getWorkspace(b)).members.length, 0);
  for (const path of ["/dashboard", "/leads", "/followups", "/team"]) {
    assert.equal((await app.get(path, { cookie: staff.cookie })).headers.Location, "/onboarding", `${path} is closed to them`);
  }
  assert.equal((await app.get("/lead", { cookie: staff.cookie, query: { id } })).headers.Location, "/onboarding");
  assert.match((await app.get("/lead", { cookie: owner.cookie, query: { id } })).html, /Will visit on Monday/);

  // The business's own list decides: a login that still points at it, but is not on the list, sees nothing.
  await app.store.saveUser({ ...(await app.store.getUser(staff.user.id)), workspaceId: b });
  assert.equal((await app.get("/leads", { cookie: staff.cookie })).headers.Location, "/onboarding");
});

test("an invite link that is wrong, cancelled, replaced or old opens nothing and names no business", async () => {
  const app = makeApp();
  const owner = await app.owner("owner@clinic.test");
  const b = owner.workspace.id;
  const k = await invite(app, owner);
  const dead = async (query) => {
    const res = await app.get("/join", { query });
    assert.equal(res.status, 404);
    assert.doesNotMatch(res.html, /City Dental Clinic|Test Owner/);
    assert.equal(res.headers?.["Set-Cookie"], undefined);
    return res.html;
  };
  const page = await dead({ b, k: `${k.slice(0, -1)}${k.endsWith("A") ? "B" : "A"}` });
  assert.equal(await dead({ b: crypto.randomUUID(), k }), page, "a wrong business looks the same as a wrong key");
  assert.equal(await dead({ b: "not-an-id", k, go: "1" }), page);
  assert.equal(await dead({ b }), page);
  assert.equal(await dead({}), page);

  const again = await invite(app, owner);
  assert.notEqual(again, k);
  await dead({ b, k });
  assert.equal((await app.get("/join", { query: { b, k: again } })).status, 200, "a new link replaces the one before it");

  assert.equal((await app.post("/team/invite", { do: "cancel" }, { cookie: owner.cookie })).headers.Location, "/team?m=uninvited");
  await dead({ b, k: again });

  const old = await invite(app, owner);
  const workspace = await app.store.getWorkspace(b);
  await app.store.saveWorkspace({ ...workspace, invite: { ...workspace.invite, expiresAt: new Date(Date.now() - 1000).toISOString() } });
  await dead({ b, k: old });
  assert.match((await app.get("/team", { cookie: owner.cookie })).html, /Make an invite link/);

  // A dead link lets nobody in, and a remembered dead link does not get in the way of a normal sign-up.
  const cookie = cookieOf(await app.post("/signup", { email: "someone@else.test", password: GOOD_PASSWORD }));
  assert.equal((await app.post("/join", { b, k: old, name: "Someone" }, { cookie })).status, 404);
  assert.equal((await app.store.getUserByEmail("someone@else.test")).workspaceId, null);
  const onboarding = await app.get("/onboarding", { cookie: `${cookie}; cn_join=${b}.${old}` });
  assert.equal(onboarding.status, 200);
  assert.match(onboarding.html, /Tell us about your business/);
  assert.equal((await app.get("/onboarding", { cookie: `${cookie}; cn_join=rubbish` })).status, 200);
});

test("a login that already has a business cannot join another, and nobody joins without logging in", async () => {
  const app = makeApp();
  const owner = await app.owner("owner@clinic.test");
  const other = await app.owner("other@salon.test", "Glow Salon");
  const b = owner.workspace.id;
  const k = await invite(app, owner);

  const taken = await app.get("/join", { cookie: other.cookie, query: { b, k, go: "1" } });
  assert.equal(taken.status, 409);
  assert.match(taken.html, /already has a business/);
  assert.equal((await app.post("/join", { b, k, name: "Other Owner" }, { cookie: other.cookie })).headers.Location, "/dashboard");
  assert.equal((await app.store.getUserByEmail("other@salon.test")).workspaceId, other.workspace.id);
  assert.match((await app.get("/dashboard", { cookie: other.cookie })).html, /Glow Salon/);

  assert.equal((await app.get("/join", { cookie: owner.cookie, query: { b, k, go: "1" } })).headers.Location, "/dashboard");
  assert.equal((await app.post("/join", { b, k, name: "Nobody" })).headers.Location, "/login");
  const cookie = cookieOf(await app.post("/signup", { email: "staff@clinic.test", password: GOOD_PASSWORD }));
  assert.equal((await app.post("/join", { b, k, name: "Sana" }, { cookie, headers: { origin: "https://evil.example" } })).status, 403);

  const workspace = await app.store.getWorkspace(b);
  assert.equal((workspace.members ?? []).length, 0);
  assert.equal(workspace.invite.token, k, "the link is still good for the person it was meant for");
});

test("a business has at most 10 staff logins", async () => {
  const app = makeApp();
  const owner = await app.owner("owner@clinic.test");
  const members = Array.from({ length: 10 }, (_, i) => ({ userId: `u${i}`, email: `s${i}@clinic.test`, name: `Staff ${i}`, joinedAt: new Date().toISOString() }));
  await app.store.saveWorkspace({ ...owner.workspace, members });
  assert.equal((await app.post("/team/invite", { do: "make" }, { cookie: owner.cookie })).headers.Location, "/team?m=teamfull");
  assert.equal((await app.store.getWorkspace(owner.workspace.id)).invite, undefined);
  assert.match((await app.get("/team", { cookie: owner.cookie, query: { m: "teamfull" } })).html, /Remove one to add another/);
});
