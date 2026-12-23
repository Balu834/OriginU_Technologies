/**
 * The enquiry form: a public page that puts a stranger's details into one
 * business's leads. So: it answers only when the owner switched it on, it
 * shows nothing of the business but its name, it cannot be flooded, and the
 * same number never becomes two leads.
 */
import test from "node:test";
import assert from "node:assert/strict";
import { makeApp } from "./helpers.mjs";
import { dayKey } from "../lib/leads.mjs";

const textOf = (html) => html.replace(/<style>[\s\S]*?<\/style>|<script>[\s\S]*?<\/script>/g, "").replace(/<[^>]+>/g, " ").replace(/\s+/g, " ");

async function clinicWithForm(app, email = "clinic@example.test", name) {
  const owner = await app.owner(email, name);
  await app.post("/leads/form", { on: "yes" }, { cookie: owner.cookie });
  return { ...owner, b: owner.workspace.id };
}

test("the form is off until the owner switches it on, and only the owner can switch it", async () => {
  const app = makeApp();
  const { cookie, workspace } = await app.owner("clinic@example.test");
  const b = workspace.id;

  assert.equal((await app.get("/leads/form")).headers?.Location, "/login");
  assert.equal((await app.post("/leads/form", { on: "yes" })).headers?.Location, "/login");
  assert.equal((await app.get("/enquiry", { query: { b } })).status, 404);
  assert.equal((await app.post("/enquiry", { b, name: "Ravi", phone: "98765 43210" })).status, 404);
  assert.equal((await app.store.listLeads(b)).length, 0);

  const off = (await app.get("/leads/form", { cookie })).html;
  assert.match(off, /Your form is off/);
  assert.doesNotMatch(off, /enquiry\?b=/, "no link is shown while it is off");
  assert.match((await app.get("/leads", { cookie })).html, /href="\/leads\/form">Enquiry form<\/a>/);

  assert.equal((await app.post("/leads/form", { on: "yes" }, { cookie })).headers.Location, "/leads/form?m=formon");
  const on = (await app.get("/leads/form", { cookie, query: { m: "formon" } })).html;
  assert.match(on, /role="status">Your enquiry form is on\.<\/p>/);
  const link = `${app.deps.config.PUBLIC_BASE_URL}/enquiry?b=${b}`;
  assert.ok(on.includes(`value="${link}"`), "the link is on the owner's page");
  assert.ok(on.includes(`data-copy="${link}"`), "the Copy button copies the link itself");
  assert.equal((await app.get("/enquiry", { query: { b } })).status, 200);

  assert.equal((await app.post("/leads/form", { on: "no" }, { cookie })).headers.Location, "/leads/form?m=formoff");
  assert.equal((await app.get("/enquiry", { query: { b } })).status, 404);
  assert.equal((await app.post("/enquiry", { b, phone: "98765 43210" })).status, 404);
});

test("a wrong link looks the same as a closed form and names no business", async () => {
  const app = makeApp();
  await clinicWithForm(app, "clinic@example.test", "Secret Clinic Name");
  for (const b of ["", "abc", "00000000-0000-0000-0000-000000000000", "../../etc", "<script>alert(1)</script>"]) {
    const res = await app.get("/enquiry", { query: { b } });
    assert.equal(res.status, 404, `b=${b}`);
    assert.match(res.html, /This form is not available/);
    assert.doesNotMatch(res.html, /Secret Clinic Name|<script>alert/);
  }
});

test("an enquiry becomes a new lead, with where it came from and the day", async () => {
  const app = makeApp();
  const { cookie, workspace, b } = await clinicWithForm(app);

  const form = (await app.get("/enquiry", { query: { b } })).html;
  assert.match(form, /<h1>City Dental Clinic<\/h1>/);
  assert.match(textOf(form), /Your details go only to City Dental Clinic, to contact you about this enquiry\./);
  assert.doesNotMatch(form, /98765 00000|Test Owner|clinic@example\.test/, "the owner's own details are not on the public page");
  assert.match(form, /<meta name="robots" content="noindex, nofollow">/);

  const sent = await app.post("/enquiry", { b, name: "Ravi Kumar", phone: "98765 43210", need: "Braces for my daughter" });
  assert.equal(sent.status, 200);
  assert.match(textOf(sent.html), /Thank you, Ravi City Dental Clinic has your enquiry and will get back to you\./);

  const [lead] = await app.store.listLeads(workspace.id);
  assert.deepEqual(
    [lead.name, lead.phone, lead.need, lead.source, lead.stage, lead.createdVia, lead.enquiredOn],
    ["Ravi Kumar", "+919876543210", "Braces for my daughter", "Enquiry form", "new", "form", dayKey(workspace.timezone)],
  );
  const page = (await app.get("/lead", { cookie, query: { id: lead.id } })).html;
  assert.match(textOf(page), /Enquiry form Sent an enquiry through your form: Braces for my daughter .*Came in through your enquiry form/);
  assert.match(textOf((await app.get("/followups", { cookie })).html), /New leads 1 · not contacted yet Ravi Kumar Braces for my daughter Added today · Enquiry form/);
  assert.match(textOf((await app.get("/dashboard", { cookie })).html), /Today 1 new lead not contacted yet/);
});

test("the same number asking again stays one lead and gets a follow-up for today", async () => {
  const app = makeApp();
  const { cookie, workspace, b } = await clinicWithForm(app);
  await app.post("/enquiry", { b, phone: "98765 43210" });
  const again = await app.post("/enquiry", { b, name: "Ravi", phone: "+91 98765-43210", need: "Implant price" });
  assert.equal(again.status, 200);

  const leads = await app.store.listLeads(workspace.id);
  assert.equal(leads.length, 1);
  assert.deepEqual([leads[0].name, leads[0].need, leads[0].tasks.length, leads[0].tasks[0].due], ["Ravi", "Implant price", 1, dayKey(workspace.timezone)]);
  const history = textOf((await app.get("/lead", { cookie, query: { id: leads[0].id } })).html);
  assert.match(history, /Enquired again: contact them .* Enquired again through your form: Implant price .* Sent an enquiry through your form\./);

  // A third time adds a note, not a second follow-up.
  await app.post("/enquiry", { b, phone: "9876543210" });
  assert.equal((await app.store.listLeads(workspace.id))[0].tasks.length, 1);

  // A business's form never touches another business's leads.
  const other = await clinicWithForm(app, "other@example.test", "Other Clinic");
  await app.post("/enquiry", { b: other.b, name: "Ravi", phone: "98765 43210" });
  assert.equal((await app.store.listLeads(other.workspace.id)).length, 1);
  assert.equal((await app.store.listLeads(workspace.id)).length, 1);
});

test("a wrong number comes back with what was typed, and nothing typed can run as code", async () => {
  const app = makeApp();
  const { cookie, workspace, b } = await clinicWithForm(app, "x@example.test", `<img src=x onerror=alert(1)>`);

  const none = await app.post("/enquiry", { b, name: "Sana" });
  assert.equal(none.status, 400);
  assert.match(none.html, /Enter your phone number, so they can reach you\./);
  const bad = await app.post("/enquiry", { b, name: "Sana", phone: "12345", need: "Cleaning" });
  assert.equal(bad.status, 400);
  assert.match(bad.html, /That phone number doesn&#39;t look right/);
  assert.match(bad.html, /value="Sana"[\s\S]*value="12345"[\s\S]*value="Cleaning"/);
  assert.equal((await app.store.listLeads(workspace.id)).length, 0);

  const evil = `"><script>alert(1)</script>`;
  const shown = await app.post("/enquiry", { b, name: evil, phone: "12345", need: evil });
  const thanks = await app.post("/enquiry", { b, name: evil, phone: "98765 43210", need: evil });
  for (const html of [shown.html, thanks.html, (await app.get("/enquiry", { query: { b } })).html, (await app.get("/leads/form", { cookie })).html]) {
    assert.ok(!html.includes("<script>alert(1)") && !html.includes("<img src=x"));
  }
});

test("the form cannot be flooded, filled by a simple program, or posted to from another website", async () => {
  const app = makeApp();
  const { workspace, b } = await clinicWithForm(app);

  const robot = await app.post("/enquiry", { b, name: "Bot", phone: "98765 43210", website: "http://spam.test" });
  assert.equal(robot.status, 200, "the program is thanked like anyone else");
  assert.equal((await app.store.listLeads(workspace.id)).length, 0, "and nothing is saved");

  assert.equal((await app.post("/enquiry", { b, phone: "98765 43210" }, { headers: { origin: "https://evil.test" } })).status, 403);

  const from = { headers: { "x-forwarded-for": "203.0.113.9" } };
  for (let i = 0; i < 10; i++) assert.equal((await app.post("/enquiry", { b, phone: `98765 4${String(i).padStart(4, "0")}` }, from)).status, 200, `enquiry ${i + 1}`);
  const eleventh = await app.post("/enquiry", { b, phone: "98765 49999" }, from);
  assert.equal(eleventh.status, 429);
  assert.match(eleventh.html, /Too many enquiries were sent from here/);
  assert.equal((await app.store.listLeads(workspace.id)).length, 10);
  // Somebody else is not held up by that visitor.
  assert.equal((await app.post("/enquiry", { b, phone: "98765 48888" }, { headers: { "x-forwarded-for": "198.51.100.7" } })).status, 200);
});

test("the form's words make no promise the product cannot keep", async () => {
  const app = makeApp();
  const { cookie, b } = await clinicWithForm(app);
  const forbidden = /guarantee|more customers|more sales|\b\d+\s*(seconds?|secs?)\b|within (a|one|\d+) minutes?|\d+\s*(businesses|customers|clients)\b|AI will call|call you (now|right away|instantly)/i;
  const pages = [
    (await app.get("/enquiry", { query: { b } })).html,
    (await app.post("/enquiry", { b, name: "Ravi", phone: "98765 43210" })).html,
    (await app.get("/leads/form", { cookie })).html,
  ];
  for (const html of pages) assert.doesNotMatch(textOf(html), forbidden);
});

test("the form can be shown in Telugu or Hindi: the owner picks, and the person can change it", async () => {
  const app = makeApp();
  const { cookie, workspace } = await app.owner("owner@clinic.test", "City Dental Clinic");
  await app.post("/leads/form", { on: "yes" }, { cookie });
  const b = workspace.id;

  const english = await app.get("/enquiry", { query: { b } });
  assert.match(english.html, /Send us your enquiry/);
  assert.ok(english.html.includes(`href="/enquiry?b=${b}&amp;lang=te"`) && english.html.includes(`href="/enquiry?b=${b}&amp;lang=hi"`), "links to the other two languages");

  const telugu = await app.get("/enquiry", { query: { b, lang: "te" } });
  assert.equal(telugu.status, 200);
  assert.match(telugu.html, /మీ ఎంక్వైరీ పంపండి/);
  assert.match(telugu.html, /<main class="enq-card" lang="te">/);
  assert.match(telugu.html, /City Dental Clinic/);
  assert.doesNotMatch(telugu.html, /Send us your enquiry|Your name/);
  assert.match((await app.get("/enquiry", { query: { b, lang: "hi" } })).html, /अपनी पूछताछ भेजें/);
  assert.match((await app.get("/enquiry", { query: { b, lang: "xx" } })).html, /Send us your enquiry/, "a language we do not have falls back");
  assert.match((await app.get("/enquiry", { query: { b, lang: "constructor" } })).html, /Send us your enquiry/);

  // The page that comes back stays in the language the form was in.
  const wrong = await app.post("/enquiry", { b, lang: "te", name: "Ravi", phone: "12" });
  assert.equal(wrong.status, 400);
  assert.match(wrong.html, /ఈ ఫోన్ నంబర్ సరిగ్గా లేదు/);
  assert.match(wrong.html, /value="Ravi"/);
  const empty = await app.post("/enquiry", { b, lang: "hi", name: "Ravi", phone: "" });
  assert.match(empty.html, /अपना फ़ोन नंबर लिखें/);
  const sent = await app.post("/enquiry", { b, lang: "te", name: "Ravi Kumar", phone: "98765 00031", need: "పంటి నొప్పి" });
  assert.equal(sent.status, 200);
  assert.match(sent.html, /ధన్యవాదాలు, Ravi/);
  assert.match(sent.html, /మీ ఎంక్వైరీ City Dental Clinic కు అందింది/);
  const [lead] = await app.deps.leads.list(b);
  assert.equal(lead.need, "పంటి నొప్పి", "what they wrote is kept as they wrote it");

  // The owner's choice is the language the plain link opens in.
  const page = await app.get("/leads/form", { cookie });
  assert.match(page.html, /<option value="en" selected>English<\/option>/);
  const saved = await app.post("/leads/form", { lang: "hi" }, { cookie });
  assert.equal(saved.headers.Location, "/leads/form?m=formlang");
  assert.match((await app.get("/leads/form", { cookie, query: { m: "formlang" } })).html, /<option value="hi" selected>/);
  assert.match((await app.get("/enquiry", { query: { b } })).html, /अपनी पूछताछ भेजें/);
  assert.match((await app.get("/enquiry", { query: { b, lang: "en" } })).html, /Send us your enquiry/, "the person can still pick English");
  assert.equal((await app.deps.store.getWorkspace(b)).enquiryForm, true, "saving the language does not switch the form off");

  await app.post("/leads/form", { lang: "zz" }, { cookie });
  assert.equal((await app.deps.store.getWorkspace(b)).enquiryLang, "hi", "a language we do not have is not saved");
  assert.equal((await app.deps.store.getWorkspace(b)).enquiryForm, true, "and it does not switch the form off");
});
