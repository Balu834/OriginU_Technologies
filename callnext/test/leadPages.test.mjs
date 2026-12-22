/**
 * The lead pages, through the same doors a browser uses: only a signed-in
 * person gets in, each business sees only its own leads, nothing an outsider
 * typed runs as code, and nobody who asked not to be called gets a button.
 */
import test from "node:test";
import assert from "node:assert/strict";
import { makeApp, incomingCall } from "./helpers.mjs";
import { callFromSarvam } from "../lib/calls.mjs";

const textOf = (html) => html.replace(/<style>[\s\S]*?<\/style>|<script>[\s\S]*?<\/script>/g, "").replace(/<[^>]+>/g, " ").replace(/\s+/g, " ");
const PAGES = ["/leads", "/leads/new", "/leads/import", "/leads/export.csv", "/lead", "/pipeline", "/followups", "/reports"];
const FORMS = ["/leads/new", "/leads/import", "/lead/update", "/lead/stage", "/lead/note", "/lead/task", "/lead/task/done", "/lead/delete"];

async function clinic(app, email = "clinic@example.test", name) {
  const owner = await app.owner(email, name);
  const add = async (fields) => {
    const res = await app.post("/leads/new", fields, { cookie: owner.cookie });
    assert.equal(res.status, 303, `adding ${fields.name}`);
    return new URL(res.headers.Location, "http://x").searchParams.get("id");
  };
  return { ...owner, add };
}

test("nobody gets to a lead page or a lead form without signing in", async () => {
  const app = makeApp();
  for (const path of PAGES) assert.equal((await app.get(path)).headers?.Location, "/login", `GET ${path}`);
  for (const path of FORMS) assert.equal((await app.post(path, { id: "abc" })).headers?.Location, "/login", `POST ${path}`);
  // And a form sent from another website is refused before anything else happens.
  assert.equal((await app.post("/lead/delete", { id: "abc" }, { headers: { origin: "https://evil.test" } })).status, 403);
});

test("a new account sees how to start, and the menu is on every signed-in page", async () => {
  const app = makeApp();
  const { cookie } = await clinic(app);
  const leads = (await app.get("/leads", { cookie })).html;
  assert.match(leads, /Start your lead list/);
  assert.match(leads, /href="\/leads\/new">Add a lead<\/a>/);
  assert.match(leads, /href="\/leads\/import">Import from Excel<\/a>/);

  const current = { "/dashboard": "Calls", "/leads": "Leads", "/pipeline": "Pipeline", "/followups": "Follow-ups", "/reports": "Reports" };
  for (const [path, label] of Object.entries(current)) {
    const html = (await app.get(path, { cookie })).html;
    for (const href of Object.keys(current)) assert.ok(html.includes(`<a href="${href}"`), `${path} links to ${href}`);
    assert.match(html, new RegExp(`aria-current="page">${label}</a>`), `${path} marks ${label}`);
  }
  assert.match((await app.get("/pipeline", { cookie })).html, /No leads yet/);
  assert.match((await app.get("/followups", { cookie })).html, /No follow-ups yet/);
  assert.match((await app.get("/reports", { cookie })).html, /No numbers yet/);
});

test("adding a lead, then working it: stage, note, follow-up, done, all in its history", async () => {
  const app = makeApp();
  const { cookie, add } = await clinic(app);
  const id = await add({ name: "Ravi Kumar", phone: "98765 43210", need: "Braces", source: "Facebook ad", value: "45000", note: "Asked about EMI", due: "2099-01-05", task: "Send the price" });

  let html = (await app.get("/lead", { cookie, query: { id, m: "added" } })).html;
  assert.match(html, /<h1>Ravi Kumar<\/h1>/);
  assert.match(html, /role="status">Lead added\.<\/p>/);
  assert.match(html, /href="tel:\+919876543210">Call<\/a>/);
  assert.match(html, /href="https:\/\/wa\.me\/919876543210\?text=Hi%20Ravi%2C%20this%20is%20City%20Dental%20Clinic\."/);
  assert.match(html, /<dt>Value<\/dt><dd>₹45,000<\/dd>/);
  assert.match(html, /<b>Send the price<\/b>/);
  assert.match(html, /<p>Asked about EMI<\/p>/);
  assert.match(html, /Added by hand/);
  assert.match(html, /Hi Ravi, this is City Dental Clinic\. Thank you for your enquiry\. When is a good time to talk\?/);

  const taskId = html.match(/name="task" value="([0-9a-f]+)"/)[1];
  assert.equal((await app.post("/lead/stage", { id, stage: "booked" }, { cookie })).headers.Location, `/lead?id=${id}&m=moved`);
  assert.equal((await app.post("/lead/note", { id, note: "Visit fixed for Saturday" }, { cookie })).headers.Location, `/lead?id=${id}&m=noted`);
  assert.equal((await app.post("/lead/task/done", { id, task: taskId, back: "/followups" }, { cookie })).headers.Location, "/followups?m=done");
  assert.equal((await app.post("/lead/task", { id, title: "Confirm visit", due: "not a day" }, { cookie })).headers.Location, `/lead?id=${id}&m=problem`);
  // A form cannot send the person to another website afterwards.
  assert.equal((await app.post("/lead/stage", { id, stage: "won", back: "https://evil.test/" }, { cookie })).headers.Location, `/lead?id=${id}&m=moved`);
  assert.equal((await app.post("/lead/stage", { id, stage: "booked", back: "//evil.test" }, { cookie })).headers.Location, `/lead?id=${id}&m=moved`);

  html = (await app.get("/lead", { cookie, query: { id } })).html;
  assert.match(html, /aria-pressed="true" title="[^"]*"><i><\/i>Booked<\/button>/);
  const history = textOf(html.slice(html.indexOf('<ol class="timeline">')));
  assert.match(history, /Moved to Booked .* Moved to Won .* Done: Send the price .* Visit fixed for Saturday .* Moved to Booked .* Follow-up set for 5 Jan 2099: Send the price .* Asked about EMI .* Added by hand/);
  assert.match(history, /Test Owner/, "the history says who did it");

  // The list, the board and the report all show the same lead.
  assert.match((await app.get("/leads", { cookie })).html, /<b>Ravi Kumar<\/b><small>\+91 98765 43210 · Braces<\/small>/);
  assert.match(textOf((await app.get("/pipeline", { cookie })).html), /Booked 1 · ₹45,000 Ravi Kumar Braces/);
  assert.match(textOf((await app.get("/reports", { cookie })).html), /Leads 1 1 still open · ₹45,000 Interested 0 .* Booked 1 /);
});

test("the same number is never added twice, and a wrong entry comes back with what was typed", async () => {
  const app = makeApp();
  const { cookie, add } = await clinic(app);
  const id = await add({ name: "Ravi", phone: "98765 43210" });

  const again = await app.post("/leads/new", { name: "Ravi K", phone: "+91 98765-43210", need: "Implant" }, { cookie });
  assert.equal(again.status, 409);
  assert.match(again.html, new RegExp(`That number is already a lead: <a href="/lead\\?id=${id}">Ravi</a>`));
  assert.match(again.html, /value="Implant"/, "what was typed is kept");

  const bad = await app.post("/leads/new", { name: "Sana", phone: "12345" }, { cookie });
  assert.equal(bad.status, 400);
  assert.match(bad.html, /That phone number doesn&#39;t look right/);
  assert.match(bad.html, /value="Sana"/);

  const other = await add({ name: "Sana", phone: "98765 00002" });
  const clash = await app.post("/lead/update", { id: other, name: "Sana", phone: "98765 43210" }, { cookie });
  assert.equal(clash.status, 409);
  assert.match(clash.html, /That number is already a lead/);
  assert.equal((await app.post("/lead/update", { id: other, name: "Sana Begum", phone: "98765 00002", area: "Miyapur" }, { cookie })).headers.Location, `/lead?id=${other}&m=saved`);
  assert.match((await app.get("/lead", { cookie, query: { id: other } })).html, /<h1>Sana Begum<\/h1>[\s\S]*<dt>Area<\/dt><dd>Miyapur<\/dd>/);
});

test("one business cannot open, change or delete another's lead", async () => {
  const app = makeApp();
  const a = await clinic(app, "a@example.test", "Clinic A");
  const b = await clinic(app, "b@example.test", "Clinic B");
  const id = await a.add({ name: "Private Person", phone: "98765 43210" });

  assert.equal((await app.get("/lead", { cookie: b.cookie, query: { id } })).status, 404);
  for (const [path, form] of [
    ["/lead/update", { id, name: "Changed" }], ["/lead/stage", { id, stage: "lost" }], ["/lead/note", { id, note: "hello" }],
    ["/lead/task", { id, due: "2099-01-01" }], ["/lead/delete", { id }],
  ]) assert.equal((await app.post(path, form, { cookie: b.cookie })).status, 404, path);
  for (const path of ["/leads", "/pipeline", "/followups", "/reports", "/leads/export.csv"]) {
    const res = await app.get(path, { cookie: b.cookie });
    assert.doesNotMatch(res.html ?? res.rawText, /Private Person|98765 43210/, path);
  }
  // The same number can be a lead of both businesses, each with its own.
  assert.ok(await b.add({ name: "B's own", phone: "98765 43210" }));
  const still = (await app.get("/lead", { cookie: a.cookie, query: { id } })).html;
  assert.match(still, /<h1>Private Person<\/h1>/);
  assert.match(still, /aria-pressed="true" title="[^"]*"><i><\/i>New<\/button>/);
});

test("nothing typed into a lead can run as code on any page", async () => {
  const app = makeApp();
  const { cookie, add } = await clinic(app, "x@example.test", `<img src=x onerror=alert(1)>`);
  const evil = `"><script>alert(1)</script>`;
  const id = await add({ name: evil, phone: "98765 43210", need: evil, source: evil, area: evil, tags: evil, note: evil, due: "2020-01-01", task: evil });
  const check = evil;
  for (const [path, query] of [["/leads", {}], ["/leads", { q: evil, source: evil }], ["/lead", { id }], ["/pipeline", {}], ["/followups", {}], ["/reports", {}]]) {
    const html = (await app.get(path, { cookie, query })).html;
    assert.ok(!html.includes("<script>alert(1)") && !html.includes("<img src=x"), `${path} escapes what was typed`);
    assert.ok(html.includes("&lt;script&gt;alert(1)") || path === "/reports", `${path} still shows it as words`);
  }
  const preview = await app.post("/leads/import", { text: `Name\tPhone\n${check}\t9876500002`, source: check, step: "check" }, { cookie });
  assert.ok(!preview.html.includes("<script>alert(1)"));
  const csv = (await app.get("/leads/export.csv", { cookie })).rawText;
  assert.ok(csv.includes(`"""><script>alert(1)</script>"`), "the file holds the words as they are, quoted for a spreadsheet");
});

test("someone marked do-not-call has no Call or WhatsApp button anywhere", async () => {
  const app = makeApp();
  const { cookie, add } = await clinic(app);
  const id = await add({ name: "Kiran", phone: "98765 00003", email: "kiran@example.test", due: "2020-01-01" });
  const reach = /href="tel:\+919876500003"|wa\.me\/919876500003|mailto:kiran@example\.test/;
  for (const path of ["/leads", "/followups"]) assert.match((await app.get(path, { cookie })).html, reach, `${path} offers to reach them first`);

  await app.post("/lead/update", { id, name: "Kiran", phone: "98765 00003", email: "kiran@example.test", doNotCall: "yes" }, { cookie });
  for (const [path, query] of [["/leads", {}], ["/lead", { id }], ["/pipeline", {}], ["/followups", {}]]) {
    const html = (await app.get(path, { cookie, query })).html;
    assert.doesNotMatch(html, reach, `${path} offers no way to ring or message them`);
    assert.match(html, /Do not call/, path);
  }
  assert.match((await app.get("/lead", { cookie, query: { id } })).html, /Marked: do not call/);
  assert.match(textOf((await app.get("/reports", { cookie })).html), /1 person has asked not to be called/);

  // Unticking the box in the form lets them be reached again.
  await app.post("/lead/update", { id, name: "Kiran", phone: "98765 00003" }, { cookie });
  assert.match((await app.get("/lead", { cookie, query: { id } })).html, /href="tel:\+919876500003">Call<\/a>/);
});

test("a finished call shows up as a lead with its summary, a follow-up and a link to the call", async () => {
  const app = makeApp();
  const { cookie, workspace } = await clinic(app);
  await app.deliver(incomingCall(workspace.id, { start_datetime: new Date(Date.now() - 3600e3).toISOString(), end_datetime: null }));

  const list = (await app.get("/leads", { cookie })).html;
  assert.match(list, /<b>\+91 98765 00001<\/b><small>Cleaning<\/small>/);
  assert.match(textOf(list), /Interested .*Today · Call them: interested on the AI call/);
  const id = list.match(/href="\/lead\?id=([0-9a-f]+)"/)[1];
  const lead = (await app.get("/lead", { cookie, query: { id } })).html;
  assert.match(lead, /Wants a cleaning on Saturday\./);
  assert.match(lead, /<a href="\/call\?id=[0-9a-f]{24}">Read the call<\/a>/);
  assert.match(lead, /Added from a call/);
  assert.match(lead, /<dt>Last enquiry<\/dt><dd>Today<\/dd>/);
  const callHref = lead.match(/href="(\/call\?id=[0-9a-f]{24})"/)[1];
  assert.equal((await app.get("/call", { cookie, query: { id: callHref.split("=")[1] } })).status, 200);
  assert.match(textOf((await app.get("/followups", { cookie })).html), /1 to do today\. .* Today 1 · due today/);
  assert.match(textOf((await app.get("/reports", { cookie })).html), /1 call so far 100% picked up/);
});

test("calls from before leads existed are read onto leads once, the first time a lead page opens", async () => {
  const app = makeApp();
  const { cookie, workspace } = await clinic(app);
  const old = (n, overrides) => callFromSarvam(incomingCall(workspace.id, { interaction_id: `old-${n}`, start_datetime: `2026-12-0${n}T08:00:00Z`, ...overrides })).call;
  await app.store.saveCall(workspace.id, old(1));
  await app.store.saveCall(workspace.id, old(2, { final_agent_variables: { call_summary: "Booked for Monday.", interest_level: "interested" } }));
  await app.store.saveCall(workspace.id, old(3, { user_phone_number: "+919876500002", final_agent_variables: { interest_level: "not_interested" } }));

  const html = (await app.get("/pipeline", { cookie })).html;
  assert.match(textOf(html), /Interested 1 \+91 98765 00001 Cleaning .*Not interested 1 \+91 98765 00002/);
  const leads = await app.store.listLeads(workspace.id);
  const first = leads.find((l) => l.phone === "+919876500001");
  assert.equal(first.callCount, 2);
  assert.equal(first.lastCall.summary, "Booked for Monday.");
  assert.deepEqual(first.tasks, [], "old calls leave no follow-ups");
  assert.ok((await app.store.getWorkspace(workspace.id)).leadsFromCallsAt);

  // A second visit reads nothing again, even if the leads were deleted since.
  for (const lead of leads) await app.post("/lead/delete", { id: lead.id }, { cookie });
  assert.match((await app.get("/leads", { cookie })).html, /Start your lead list/);
});

test("importing shows what will happen first, needs the own-leads tick, then adds", async () => {
  const app = makeApp();
  const { cookie, workspace, add } = await clinic(app);
  await add({ name: "Ravi", phone: "98765 43210" });
  const text = "Name\tMobile\tRequirement\nRavi\t9876543210\tBraces\nSana\t9876500002\tCleaning\nNo number\t\tImplant\nKiran\t9876500003\t";

  const check = await app.post("/leads/import", { text, source: "Old customers", step: "check" }, { cookie });
  assert.equal(check.status, 200);
  assert.match(textOf(check.html), /Nothing has been added yet\. We found these columns: Name, Phone, What they need\./);
  assert.match(textOf(check.html), /2 leads will be added 1 already in your leads, left as they are 1 row left out/);
  assert.match(check.html, /<li>Line 4: no valid phone number<\/li>/);
  assert.equal((await app.store.listLeads(workspace.id)).length, 1, "checking adds nothing");

  const noTick = await app.post("/leads/import", { text, source: "Old customers", step: "add" }, { cookie });
  assert.equal(noTick.status, 400);
  assert.match(noTick.html, /Tick the box to confirm these are your own leads\./);
  assert.equal((await app.store.listLeads(workspace.id)).length, 1);

  const done = await app.post("/leads/import", { text, source: "Old customers", step: "add", own: "yes" }, { cookie });
  assert.match(textOf(done.html), /2 leads added 1 were already in your leads/);
  const sana = (await app.store.listLeads(workspace.id)).find((l) => l.name === "Sana");
  assert.deepEqual([sana.source, sana.need, sana.stage, sana.createdVia, sana.enquiredOn], ["Old customers", "Cleaning", "new", "import", ""]);

  assert.match((await app.post("/leads/import", { text: "words only\nmore words", step: "check" }, { cookie })).html, /could not find a phone number in any row/);
  assert.match((await app.post("/leads/import", { text: "", step: "check" }, { cookie })).html, /Paste your list, or choose a file, first\./);
});

test("the export is a spreadsheet file of this business's leads", async () => {
  const app = makeApp();
  const { cookie, add } = await clinic(app);
  await add({ name: "Ravi Kumar", phone: "98765 43210", need: "Braces, upper", value: "45000", due: "2099-01-05", task: "Send the price" });
  const res = await app.get("/leads/export.csv", { cookie });
  assert.equal(res.contentType, "text/csv; charset=utf-8");
  assert.match(res.headers["Content-Disposition"], /^attachment; filename="callnext-leads-\d{4}-\d\d-\d\d\.csv"$/);
  assert.equal(res.headers["Cache-Control"], "no-store");
  const [head, row] = res.rawText.replace(/^\uFEFF/, "").trim().split("\r\n");
  assert.ok(head.startsWith("Name,Phone,Email,Need,Area,Source,Stage,Value (Rs),Tags,Do not call,Next follow-up,Follow-up day,"));
  assert.ok(row.startsWith(`Ravi Kumar,+91 98765 43210,,"Braces, upper",,,New,45000,,,Send the price,2099-01-05,`));
});

test("the list can be searched and narrowed, and the board moves a card without leaving the page", async () => {
  const app = makeApp();
  const { cookie, add } = await clinic(app);
  const ravi = await add({ name: "Ravi Kumar", phone: "98765 43210", need: "Braces", source: "Facebook ad" });
  await add({ name: "Sana", phone: "98765 00002", source: "Walk-in", due: "2020-01-01" });
  const names = async (query) => [...(await app.get("/leads", { cookie, query })).html.matchAll(/class="lmain"[^>]*><b>([^<]+)<\/b>/g)].map((m) => m[1]).sort();

  assert.deepEqual(await names({}), ["Ravi Kumar", "Sana"]);
  assert.deepEqual(await names({ q: "brace" }), ["Ravi Kumar"]);
  assert.deepEqual(await names({ q: "00002" }), ["Sana"]);
  assert.deepEqual(await names({ source: "Walk-in" }), ["Sana"]);
  assert.deepEqual(await names({ view: "due" }), ["Sana"]);
  assert.deepEqual(await names({ view: "nonext" }), ["Ravi Kumar"]);
  assert.deepEqual(await names({ stage: "won" }), []);
  assert.match((await app.get("/leads", { cookie, query: { stage: "won" } })).html, /No lead matches/);
  const day = textOf((await app.get("/followups", { cookie })).html);
  assert.match(day, /1 to do today, 1 of them overdue\. .* Overdue 1 .* New leads 1 · not contacted yet Ravi Kumar Braces Added today · Facebook ad .* 1 open lead has no next step\./);
  // The calls page says the same in one line, and says nothing when nothing is waiting.
  assert.match(textOf((await app.get("/dashboard", { cookie })).html), /Today 1 follow-up to do, 1 overdue · 1 new lead not contacted yet Open follow-ups/);
  const quiet = await clinic(app, "quiet@example.test");
  assert.doesNotMatch((await app.get("/dashboard", { cookie: quiet.cookie })).html, /class="example-bar today-bar"/);

  const moved = await app.post("/lead/stage", { id: ravi, stage: "interested" }, { cookie, headers: { accept: "application/json" } });
  assert.deepEqual([moved.status, moved.body], [200, { ok: true }]);
  const refused = await app.post("/lead/stage", { id: ravi, stage: "made-up" }, { cookie, headers: { accept: "application/json" } });
  assert.deepEqual([refused.status, refused.body], [400, { ok: false }]);
  assert.deepEqual(await names({ stage: "interested" }), ["Ravi Kumar"]);
  assert.equal((await app.post("/lead/stage", { id: ravi, stage: "booked", back: "/pipeline" }, { cookie })).headers.Location, "/pipeline?m=moved");
  assert.match((await app.get("/pipeline", { cookie, query: { m: "moved" } })).html, /role="status">/);
});

test("the lead pages make no promise the product cannot keep", async () => {
  const app = makeApp();
  const { cookie, add } = await clinic(app);
  const id = await add({ name: "Ravi", phone: "98765 43210" });
  const forbidden = /guarantee|more customers|more sales|\b\d+\s*(seconds?|secs?)\b|within (a|one|\d+) minutes?|\d+\s*(businesses|customers|clients)\b/i;
  for (const [path, query] of [["/leads", {}], ["/leads/new", {}], ["/leads/import", {}], ["/lead", { id }], ["/pipeline", {}], ["/followups", {}], ["/reports", {}]]) {
    assert.doesNotMatch(textOf((await app.get(path, { cookie, query })).html), forbidden, path);
  }
});
