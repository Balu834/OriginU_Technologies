/**
 * Getting in: create an account, log in and out, Google sign-in, and
 * forgot / reset password. And who is kept out.
 */
import test from "node:test";
import assert from "node:assert/strict";
import { makeApp, cookieOf, GOOD_PASSWORD } from "./helpers.mjs";
import { COOKIE_NAME } from "../lib/auth.mjs";

const GOOGLE = { GOOGLE_CLIENT_ID: "client-id", GOOGLE_CLIENT_SECRET: "client-secret", PUBLIC_BASE_URL: "https://callnext.test" };

/** Walks the Google flow with a token endpoint that says the email belongs to `sub`. */
async function googleSignIn(app, { email, sub }) {
  const start = await app.get("/auth/google");
  const state = new URL(start.headers.Location).searchParams.get("state");
  const nonce = new URL(start.headers.Location).searchParams.get("nonce");
  const claims = { iss: "https://accounts.google.com", aud: "client-id", exp: Math.floor(Date.now() / 1000) + 600, nonce, email, email_verified: true, sub };
  const idToken = ["e30", Buffer.from(JSON.stringify(claims)).toString("base64url"), "sig"].join(".");
  app.deps.fetchImpl = async () => ({ ok: true, json: async () => ({ id_token: idToken }) });
  return app.get("/auth/google/callback", { query: { state, code: "a-code" }, cookie: start.headers["Set-Cookie"].split(";")[0] });
}

test("a new person signs up, tells us about their business, and reaches their dashboard", async () => {
  const app = makeApp();
  const signup = await app.post("/signup", { email: "Owner@Example.Test", password: GOOD_PASSWORD });
  assert.deepEqual([signup.status, signup.headers.Location], [303, "/onboarding"]);
  const cookie = cookieOf(signup);
  assert.match(signup.headers["Set-Cookie"], /HttpOnly; Secure; SameSite=Strict/);

  // No business yet: the dashboard sends them to the form.
  assert.equal((await app.get("/dashboard", { cookie })).headers.Location, "/onboarding");

  const bad = await app.post("/onboarding", { name: "City Dental Clinic", ownerName: "Asha", whatsapp: "12" }, { cookie });
  assert.equal(bad.status, 400);
  assert.match(bad.html, /That WhatsApp number doesn&#39;t look right/);
  assert.match(bad.html, /value="City Dental Clinic"/, "what they typed is kept");

  const done = await app.post("/onboarding", { name: "City Dental Clinic", ownerName: "Asha", whatsapp: "98765 00000" }, { cookie });
  assert.deepEqual([done.status, done.headers.Location], [303, "/dashboard"]);
  const dashboard = await app.get("/dashboard", { cookie });
  assert.equal(dashboard.status, 200);
  assert.match(dashboard.html, /<h1>City Dental Clinic<\/h1>/);

  const user = await app.store.getUserByEmail("owner@example.test");
  assert.notEqual(user.passwordHash, GOOD_PASSWORD);
  assert.ok(!JSON.stringify(user).includes(GOOD_PASSWORD), "the password is never stored as typed");
});

test("we are emailed about a new sign-up, with what we need to set up their caller", async () => {
  const app = makeApp({ SUPPORT_EMAIL: "us@example.test" });
  const { workspace } = await app.owner("clinic@example.test", "City Dental Clinic");
  assert.equal(app.sent.length, 1);
  assert.equal(app.sent[0].to, "us@example.test");
  assert.match(app.sent[0].subject, /New CallNext sign-up: City Dental Clinic/);
  assert.ok(app.sent[0].text.includes(`Account ID: ${workspace.id}`));
  assert.ok(app.sent[0].text.includes("WhatsApp: +91 98765 00000"));
});

test("the business id is made by us: nothing a browser sends can choose it", async () => {
  const app = makeApp();
  const signup = await app.post("/signup", { email: "a@example.test", password: GOOD_PASSWORD });
  await app.post("/onboarding", { name: "A", ownerName: "A", whatsapp: "9876500000", id: "chosen-id", workspaceId: "chosen-id" }, { cookie: cookieOf(signup) });
  const user = await app.store.getUserByEmail("a@example.test");
  assert.match(user.workspaceId, /^[0-9a-f-]{36}$/);
  assert.equal(await app.store.getWorkspace("chosen-id"), null);
});

test("an email that is taken, not an email, or a short password all get the same answer", async () => {
  const app = makeApp();
  await app.owner("taken@example.test");
  const answers = [];
  for (const form of [
    { email: "taken@example.test", password: GOOD_PASSWORD },
    { email: "not-an-email", password: GOOD_PASSWORD },
    { email: "new@example.test", password: "short" },
  ]) {
    const res = await app.post("/signup", form);
    assert.equal(res.status, 400);
    assert.equal(cookieOf(res), "");
    answers.push(res.html.match(/<p class="note note-error"[^>]*>(.*?)<\/p>/)[1]);
  }
  assert.equal(new Set(answers).size, 1);
});

test("logging in needs the right password; a wrong one and an unknown email look the same", async () => {
  const app = makeApp();
  await app.owner("clinic@example.test");

  const wrong = await app.post("/login", { email: "clinic@example.test", password: "not-the-password" });
  const nobody = await app.post("/login", { email: "nobody@example.test", password: GOOD_PASSWORD });
  assert.deepEqual([wrong.status, nobody.status], [401, 401]);
  assert.equal(cookieOf(wrong), "");
  const message = (res) => res.html.match(/<p class="note note-error"[^>]*>(.*?)<\/p>/)[1];
  assert.equal(message(wrong), message(nobody));

  const right = await app.post("/login", { email: "CLINIC@example.test", password: GOOD_PASSWORD });
  assert.deepEqual([right.status, right.headers.Location], [303, "/dashboard"]);
  assert.equal((await app.get("/dashboard", { cookie: cookieOf(right) })).status, 200);
});

test("after ten tries from one address, logging in is paused", async () => {
  const app = makeApp();
  await app.owner("clinic@example.test");
  const from = { headers: { "x-forwarded-for": "203.0.113.9" } };
  for (let i = 0; i < 10; i += 1) await app.post("/login", { email: "clinic@example.test", password: "wrong-wrong" }, from);
  const blocked = await app.post("/login", { email: "clinic@example.test", password: GOOD_PASSWORD }, from);
  assert.equal(blocked.status, 429);
  assert.equal(cookieOf(blocked), "");
  // Someone else, somewhere else, is not affected.
  assert.equal((await app.post("/login", { email: "clinic@example.test", password: GOOD_PASSWORD }, { headers: { "x-forwarded-for": "198.51.100.4" } })).status, 303);
});

test("logging out ends the login, so the old cookie opens nothing", async () => {
  const app = makeApp();
  const { cookie } = await app.owner("clinic@example.test");
  const out = await app.post("/logout", {}, { cookie });
  assert.equal(out.headers.Location, "/login");
  assert.match(out.headers["Set-Cookie"], new RegExp(`^${COOKIE_NAME}=; .*Max-Age=0`));
  assert.equal((await app.get("/dashboard", { cookie })).headers.Location, "/login");
});

test("the private pages send anyone who is not logged in to the login page", async () => {
  const app = makeApp();
  for (const path of ["/dashboard", "/call", "/onboarding"]) {
    const res = await app.get(path, { cookie: `${COOKIE_NAME}=${"f".repeat(64)}` });
    assert.deepEqual([res.status, res.headers.Location], [303, "/login"], path);
  }
});

test("a form sent from another website is refused, but the signed webhook is not a form", async () => {
  const app = makeApp();
  const { cookie } = await app.owner("clinic@example.test");
  const res = await app.post("/logout", {}, { cookie, headers: { origin: "https://evil.example" } });
  assert.equal(res.status, 403);
  assert.equal((await app.get("/dashboard", { cookie })).status, 200, "still logged in");
  assert.equal((await app.post("/logout", {}, { cookie, headers: { origin: "https://callnext.test" } })).status, 303);
});

test("the Google button is shown only when Google sign-in is set up", async () => {
  const off = makeApp();
  assert.doesNotMatch((await off.get("/login")).html, /href="\/auth\/google"/);
  assert.equal((await off.get("/auth/google")).status, 404);

  const on = makeApp(GOOGLE);
  assert.match((await on.get("/login")).html, /<a class="google-btn" href="\/auth\/google">/);
  assert.match((await on.get("/signup")).html, /Sign up with Google/);
  const start = await on.get("/auth/google");
  const to = new URL(start.headers.Location);
  assert.equal(to.origin + to.pathname, "https://accounts.google.com/o/oauth2/v2/auth");
  assert.equal(to.searchParams.get("redirect_uri"), "https://callnext.test/auth/google/callback");
});

test("signing in with Google makes an account the first time and finds it the next time", async () => {
  const app = makeApp(GOOGLE);
  const first = await googleSignIn(app, { email: "new@example.test", sub: "google-1" });
  assert.equal(first.status, 200);
  assert.match(first.html, /url=\/onboarding"/);
  const cookie = cookieOf(first);
  await app.post("/onboarding", { name: "Iron Gym", ownerName: "Ravi", whatsapp: "9876500000" }, { cookie });

  const again = await googleSignIn(app, { email: "new@example.test", sub: "google-1" });
  assert.match(again.html, /url=\/dashboard"/);
  // A different Google account claiming the same email is turned away.
  const other = await googleSignIn(app, { email: "new@example.test", sub: "google-2" });
  assert.equal(other.status, 403);
  assert.equal(cookieOf(other), "");
});

test("a Google callback with a state this browser did not start is refused", async () => {
  const app = makeApp(GOOGLE);
  const start = await app.get("/auth/google");
  const state = new URL(start.headers.Location).searchParams.get("state");
  const noCookie = await app.get("/auth/google/callback", { query: { state, code: "a-code" } });
  assert.equal(noCookie.status, 400);
  assert.equal(cookieOf(noCookie), "");
});

test("when the real owner of an email signs in with Google, whoever set a password on it first is shut out", async () => {
  const app = makeApp(GOOGLE);
  // Someone signs up with an email that is not theirs. Sign-up cannot tell.
  const squatter = await app.owner("victim@example.test", "Squatter");
  assert.equal((await app.get("/dashboard", { cookie: squatter.cookie })).status, 200);

  const owner = await googleSignIn(app, { email: "victim@example.test", sub: "google-victim" });
  assert.equal(owner.status, 200);

  await new Promise((resolve) => setTimeout(resolve, 5));
  assert.equal((await app.get("/dashboard", { cookie: squatter.cookie })).headers.Location, "/login", "the earlier login is ended");
  assert.equal((await app.post("/login", { email: "victim@example.test", password: GOOD_PASSWORD })).status, 401, "the old password no longer works");
  assert.equal((await app.get("/dashboard", { cookie: cookieOf(owner) })).status, 200);
});

test("forgot password emails a link that works once, and says the same for an unknown email", async () => {
  const app = makeApp({ PUBLIC_BASE_URL: "https://callnext.test" });
  const { cookie: oldCookie } = await app.owner("clinic@example.test");
  app.sent.length = 0;

  const unknown = await app.post("/forgot-password", { email: "nobody@example.test" });
  const known = await app.post("/forgot-password", { email: "clinic@example.test" });
  assert.deepEqual([unknown.status, known.status], [200, 200]);
  assert.equal(unknown.html, known.html);
  assert.equal(app.sent.length, 1);
  assert.equal(app.sent[0].subject, "Reset your CallNext password");

  const link = app.sent[0].text.match(/https:\/\/callnext\.test\/reset-password\?token=([0-9a-f]{64})/);
  assert.ok(link, "the link is on our own address");
  const token = link[1];
  assert.equal(await app.store.getSession(`pwreset-${token}`), null, "the token itself is not what is stored");

  assert.equal((await app.get("/reset-password", { query: { token } })).status, 200);
  const mismatch = await app.post("/reset-password", { token, password: "a-brand-new-password", confirm: "something-else-here" });
  assert.equal(mismatch.status, 400);

  await new Promise((resolve) => setTimeout(resolve, 5));
  const saved = await app.post("/reset-password", { token, password: "a-brand-new-password", confirm: "a-brand-new-password" });
  assert.equal(saved.status, 200);
  assert.match(saved.html, /Password saved\. Log in with your new password\./);

  assert.equal((await app.post("/reset-password", { token, password: "another-password-1", confirm: "another-password-1" })).status, 400, "the link works once");
  assert.equal((await app.post("/login", { email: "clinic@example.test", password: GOOD_PASSWORD })).status, 401);
  assert.equal((await app.post("/login", { email: "clinic@example.test", password: "a-brand-new-password" })).status, 303);
  assert.equal((await app.get("/dashboard", { cookie: oldCookie })).headers.Location, "/login", "logins made with the old password are ended");
});

test("without email set up, forgot password says so plainly instead of pretending to send", async () => {
  const app = makeApp();
  app.deps.mailer = { configured: false, send: async () => false };
  const res = await app.post("/forgot-password", { email: "clinic@example.test" });
  assert.equal(res.status, 503);
  assert.match(res.html, /Reset by email isn&#39;t available right now/);
});
