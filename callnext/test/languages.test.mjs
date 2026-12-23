/**
 * The signed-in screens in Telugu and Hindi. Every line of ours has words in
 * both languages, each person picks a language on their own browser, what is
 * saved stays in English, and what people typed is never translated.
 */
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { makeApp, incomingCall, cookieOf, GOOD_PASSWORD, META } from "./helpers.mjs";
import { WORDS } from "../lib/words.mjs";
import { watch } from "../lib/i18n.mjs";

const ROOT = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const TELUGU = /[\u0C00-\u0C7F]/;
const HINDI = /[\u0900-\u097F]/;
const blanks = (line) => [...line.matchAll(/\{(\w+)\}/g)].map((m) => m[1]).sort().join(",");

/** Every English line the pages hand to t(), tn() or wordsIn() as written words, read from the source. */
function linesInSource() {
  const words = String.raw`"((?:[^"\\]|\\.)*)"`;
  const lines = new Set();
  for (const dir of ["lib", "routes"]) {
    for (const file of fs.readdirSync(path.join(ROOT, dir)).filter((f) => f.endsWith(".mjs") && !["words.mjs", "i18n.mjs"].includes(f))) {
      const source = fs.readFileSync(path.join(ROOT, dir, file), "utf8");
      const found = [
        ...[...source.matchAll(new RegExp(String.raw`\bt\(\s*${words}`, "g"))].map((m) => m[1]),
        ...[...source.matchAll(new RegExp(String.raw`\bwordsIn\([^,]+,\s*${words}`, "g"))].map((m) => m[1]),
        ...[...source.matchAll(new RegExp(String.raw`\btn\([^,]+,\s*${words},\s*${words}`, "g"))].map((m) => m[2]),
      ];
      for (const raw of found) lines.add(JSON.parse(`"${raw}"`));
    }
  }
  return lines;
}

/** What a person reads on a page: its text and its labels, without the code, pictures and addresses. */
function readable(html, hide = []) {
  const labels = [...html.matchAll(/\b(?:placeholder|aria-label|title|alt)="([^"]*)"/g)].map((m) => m[1]).join(" | ");
  let text = `${html.replace(/<style>[\s\S]*?<\/style>|<script>[\s\S]*?<\/script>|<svg[\s\S]*?<\/svg>/g, " ").replace(/<[^>]+>/g, " ")} | ${labels}`;
  for (const words of hide) text = text.replaceAll(words, " ");
  return text.replace(/&[a-z#0-9]+;/g, " ").replace(/\s+/g, " ");
}

/** Names of products and buttons that stay as they are in every language, and the import page's sample rows. */
const KEPT = new Set(("CallNext OriginU Technologies English WhatsApp Excel Google Sheets Facebook Instagram Meta xlsx csv BHK JavaScript Allow iPhone Home Screen Share Add "
  + "Name Phone Need Ravi Kumar Braces").split(" "));
const englishLeft = (html, hide) => [...new Set(readable(html, hide).match(/[A-Za-z][A-Za-z'’-]{2,}/g) ?? [])].filter((word) => !KEPT.has(word));

/** A call whose own words are Telugu, so any English left on a page is ours. */
const teluguCall = (workspaceId, n, overrides = {}) => incomingCall(workspaceId, {
  interaction_id: `20261222/te-${n}`, user_phone_number: `+91987650010${n}`,
  final_agent_variables: { call_summary: "శనివారం క్లీనింగ్ కావాలి.", interest_level: "interested", do_not_call: "no" },
  interaction_transcript: [{ role: "agent", en_text: "నమస్తే.", indic_text: "నమస్తే." }, { role: "user", en_text: "చెప్పండి.", indic_text: "చెప్పండి." }],
  ...overrides,
});

/** A business with something on every screen. Everything typed is Telugu or a number. */
async function busyClinic(app) {
  const owner = await app.owner("owner@example.test", "సిటీ డెంటల్");
  const { cookie, workspace } = owner;
  const post = (to, form) => app.post(to, form, { cookie });
  const idOf = (res) => new URL(res.headers.Location, "http://x").searchParams.get("id");

  const ravi = idOf(await post("/leads/new", { name: "రవి", phone: "98765 11111", need: "బ్రేసెస్", source: "పాత కస్టమర్", value: "15000", note: "మొదటి నోట్", due: "2030-01-05", task: "" }));
  const sita = idOf(await post("/leads/new", { name: "సీత", phone: "98765 22222" }));
  await post("/lead/stage", { id: ravi, stage: "interested" });
  await post("/lead/task", { id: ravi, due: "2020-01-01", title: "ధర పంపాలి" });
  const late = (await app.deps.leads.get(workspace.id, ravi)).tasks.find((task) => task.due === "2020-01-01");
  await post("/lead/task/done", { id: ravi, task: late.id });
  await post("/lead/task", { id: sita, due: "2020-02-02", title: "" });
  await post("/lead/update", { id: sita, name: "సీత", phone: "98765 22222", doNotCall: "yes" });
  await post("/lead/update", { id: sita, name: "సీత", phone: "98765 22222" });
  await post("/lead/update", { id: sita, name: "సీత", phone: "98765 22222", doNotCall: "yes" });

  await post("/leads/form", { on: "yes" });
  for (let i = 0; i < 2; i += 1) await app.post("/enquiry", { b: workspace.id, name: "కిరణ్", phone: "98765 33333", need: "క్లీనింగ్" });
  await app.post("/enquiry", { b: workspace.id, name: "లత", phone: "98765 44444" });
  // Two people from Facebook lead ads (lib/meta.mjs); the first filled in a form twice.
  for (let i = 0; i < 2; i += 1) await app.deps.leads.enquire(workspace.id, { name: "మీనా", phone: "98765 55500", need: "బ్రేసెస్" }, { meta: true, source: "Facebook ad: దీపావళి" });
  await app.deps.leads.enquire(workspace.id, { name: "గోపి", phone: "98765 55501" }, { meta: true, source: "Meta lead form" });

  await app.deliver(teluguCall(workspace.id, 1));
  await app.deliver(teluguCall(workspace.id, 2, { final_agent_variables: { interest_level: "call back later", do_not_call: "no" } }));
  await app.deliver(teluguCall(workspace.id, 3, { final_agent_variables: { interest_level: "not interested", do_not_call: "yes" } }));
  await app.deliver(teluguCall(workspace.id, 4, { final_agent_variables: {} }));
  await app.deliver(teluguCall(workspace.id, 5, { duration: 0, interaction_transcript: [], final_agent_variables: {} }));
  for (const [n, why] of [[6, "busy"], [7, "no_answer"], [8, "failed"]]) {
    await app.deliver(teluguCall(workspace.id, n, { campaign_id: "camp-1", connectivity_status: why, duration: 0, interaction_transcript: [], final_agent_variables: {} }));
  }
  await post("/team/invite", { do: "make" });

  const calls = await app.store.listCalls(workspace.id, 50);
  const byPhone = async (phone) => (await app.deps.leads.list(workspace.id)).find((lead) => lead.phone === phone)?.id;
  return {
    ...owner, ravi, sita, kiran: await byPhone("+919876533333"), caller: await byPhone("+919876500101"),
    meena: await byPhone("+919876555500"), gopi: await byPhone("+919876555501"), calls, hide: [workspace.id, "owner@example.test", "Test Owner"],
  };
}

const FLASH = ["added", "saved", "moved", "noted", "followup", "done", "deleted", "problem", "formon", "formoff", "formlang", "invited", "uninvited", "removed", "teamfull", "owneronly",
  "metaon", "metaoff", "metacancel", "metaexpired", "metafailed", "metanopages", "metarefused", "metataken"];
const SAMPLE_ROWS = "Name\tPhone\nగీత\t9876555555\nరాము\t98765 11111\nపేరు లేదు\t12\nమళ్లీ\t9876555555";

/** Every signed-in screen and state of it, as [path, query] or [path, form] pairs. */
function screensOf(clinic) {
  const gets = [
    ["/dashboard"], ["/leads"], ["/leads/new"], ["/pipeline"], ["/followups"], ["/reports"], ["/leads/import"], ["/leads/form"], ["/leads/meta"], ["/team"], ["/alerts"],
    ["/leads", { q: "ఎవరూ లేరు" }], ["/leads", { view: "dnc" }], ["/leads", { stage: "interested" }],
    ["/lead", { id: "nobody" }], ["/call", { id: "nothing" }],
    ...[clinic.ravi, clinic.sita, clinic.kiran, clinic.caller, clinic.meena, clinic.gopi].map((id) => ["/lead", { id }]),
    ...clinic.calls.map((call) => ["/call", { id: call.id }]),
    ...FLASH.map((m) => ["/leads", { m }]),
  ];
  const posts = [
    ["/leads/new", { name: "", phone: "12" }], ["/leads/new", { name: "", phone: "" }], ["/leads/new", { name: "రవి", phone: "98765 11111" }],
    ["/leads/new", { name: "ఈమెయిల్", phone: "98765 66666", email: "x" }], ["/leads/new", { name: "విలువ", phone: "98765 66666", value: "చాలా" }],
    ["/leads/import", { text: "" }], ["/leads/import", { text: "పేరు\nగీత" }],
    ["/leads/import", { text: SAMPLE_ROWS }], ["/leads/import", { text: SAMPLE_ROWS, step: "add" }], ["/leads/import", { text: SAMPLE_ROWS, step: "add", own: "yes" }],
  ];
  return { gets, posts };
}

test("every line the screens show has Telugu and Hindi words, with the same blanks to fill", () => {
  // Lines kept in lists that no screen in these tests reaches.
  const fromLists = ["Enquiry date", "Added from an imported list", "no phone column was found", "Sent in by a connected app", "Added"];
  const missing = [...linesInSource(), ...fromLists].filter((line) => !WORDS[line]);
  assert.deepEqual(missing, [], "lines with no entry in lib/words.mjs");
  for (const [english, words] of Object.entries(WORDS)) {
    assert.ok(Array.isArray(words) && words.length === 2 && words.every(Boolean), `"${english}" needs Telugu and Hindi`);
    const [telugu, hindi] = words;
    assert.ok(TELUGU.test(telugu) && !HINDI.test(telugu), `Telugu words for "${english}"`);
    assert.ok(HINDI.test(hindi) && !TELUGU.test(hindi), `Hindi words for "${english}"`);
    assert.equal(blanks(telugu), blanks(english), `Telugu blanks for "${english}"`);
    assert.equal(blanks(hindi), blanks(english), `Hindi blanks for "${english}"`);
  }
});

for (const [lang, own] of [["te", TELUGU], ["hi", HINDI]]) {
  test(`every signed-in screen reads in ${lang === "te" ? "Telugu" : "Hindi"}, with none of our English left on it`, async (t) => {
    const app = makeApp(META);
    const clinic = await busyClinic(app);
    const cookie = `${clinic.cookie}; cn_lang=${lang}`;
    watch.missing = new Set();
    t.after(() => { watch.missing = null; });

    const check = (res, where) => {
      assert.ok(res.html, `${where} is a page (${res.status})`);
      assert.match(res.html, new RegExp(`<html lang="${lang}"`), `${where} says its language`);
      assert.deepEqual(englishLeft(res.html, clinic.hide), [], `English left on ${where}`);
      assert.ok(own.test(readable(res.html)), `${where} has words in its language`);
    };
    const { gets, posts } = screensOf(clinic);
    for (const [to, query = {}] of gets) check(await app.get(to, { cookie, query }), `GET ${to} ${JSON.stringify(query)}`);
    for (const [to, form] of posts) check(await app.post(to, form, { cookie }), `POST ${to} ${JSON.stringify(form)}`);
    // Leads from Facebook: back from Facebook, the Page to pick, the Page connected, and the Page Facebook stopped serving.
    app.deps.fetchImpl = async (url) => ({ ok: true, status: 200, json: async () => (String(url).includes("/me/accounts")
      ? { data: [{ id: "1010", name: "సిటీ డెంటల్", access_token: "made-up" }] } : { access_token: "made-up", success: true }) });
    const toFacebook = await app.get("/meta/connect", { cookie });
    check(await app.get("/meta/callback", {
      cookie: `${toFacebook.headers["Set-Cookie"].split(";")[0]}; cn_lang=${lang}`,
      query: { code: "made-up", state: new URL(toFacebook.headers.Location).searchParams.get("state") },
    }), "the page that comes back from Facebook");
    check(await app.get("/leads/meta", { cookie }), "the Page to pick");
    await app.post("/leads/meta", { page: "1010" }, { cookie });
    check(await app.get("/leads/meta", { cookie }), "a connected Page");
    await app.store.saveMetaPage({ ...(await app.store.getMetaPage("1010")), problem: true });
    check(await app.get("/leads/meta", { cookie }), "a Page Facebook stopped serving");
    // A new business sees made-up calls. Their words are the example's own, so only our lines are checked.
    const fresh = await app.owner("new@example.test", "కొత్త షాప్");
    for (const [to, query] of [["/dashboard", {}], ["/call", { id: "example-1" }], ["/leads", {}], ["/pipeline", {}], ["/followups", {}], ["/reports", {}], ["/leads/form", {}]]) {
      const res = await app.get(to, { cookie: `${fresh.cookie}; cn_lang=${lang}`, query });
      assert.match(res.html ?? "", new RegExp(`<html lang="${lang}"`), `a new business's ${to}`);
    }
    assert.deepEqual([...watch.missing], [], "our lines with no words in this language");
  });
}

test("without a choice the screens are English, and the language strip shows until one is made", async () => {
  const app = makeApp();
  const { cookie } = await app.owner("owner@example.test");
  const plain = (await app.get("/leads", { cookie })).html;
  assert.match(plain, /<html lang="en"/);
  assert.match(plain, /Start your lead list/);
  assert.match(plain, /class="pick-lang"/);
  for (const [key, name] of [["en", "English"], ["te", "తెలుగు"], ["hi", "हिन्दी"]]) {
    assert.ok(plain.includes(`<button type="submit" name="to" value="${key}" lang="${key}" aria-pressed="${key === "en"}">${name}</button>`), `a ${name} button`);
  }
  // A cookie we do not know is no choice at all.
  const odd = (await app.get("/leads", { cookie: `${cookie}; cn_lang=fr` })).html;
  assert.match(odd, /<html lang="en"/);
  assert.match(odd, /class="pick-lang"/);
  // Once English is picked, the strip goes and the buttons stay in the footer.
  const picked = (await app.get("/leads", { cookie: `${cookie}; cn_lang=en` })).html;
  assert.doesNotMatch(picked, /class="pick-lang"/);
  assert.match(picked, /<form class="langs" method="post" action="\/lang">/);
  assert.match((await app.get("/leads", { cookie: `${cookie}; cn_lang=te` })).html, /aria-pressed="true">తెలుగు</);
});

test("a language button keeps the choice on this browser and returns to the same page", async () => {
  const app = makeApp();
  const { cookie } = await app.owner("owner@example.test");
  const page = (await app.get("/leads", { cookie, query: { stage: "new", m: "saved" } })).html;
  assert.ok(page.includes(`name="back" value="/leads?stage=new"`), "the page to return to, without its one-time note");

  const res = await app.post("/lang", { to: "te", back: "/leads?stage=new" }, { cookie });
  assert.equal(res.status, 303);
  assert.equal(res.headers.Location, "/leads?stage=new");
  assert.match(res.headers["Set-Cookie"], /^cn_lang=te; HttpOnly; Secure; SameSite=Lax; Path=\/; Max-Age=\d+$/);

  const unknown = await app.post("/lang", { to: "fr", back: "/leads" }, { cookie });
  assert.equal(unknown.headers.Location, "/leads");
  assert.equal(unknown.headers["Set-Cookie"], undefined, "an unknown language changes nothing");

  for (const back of ["https://evil.test/", "//evil.test", "/\\evil.test", "javascript:alert(1)", "", "/leads\r\nSet-Cookie: x=1"]) {
    assert.equal((await app.post("/lang", { to: "hi", back }, { cookie })).headers.Location, "/dashboard", `never sent on to ${JSON.stringify(back)}`);
  }
  assert.equal((await app.post("/lang", { to: "hi", back: "/leads" }, { cookie, headers: { origin: "https://evil.test" } })).status, 403);
  // The choice says nothing about the person, so it is not saved with the business.
  assert.doesNotMatch(JSON.stringify(await app.store.getWorkspace((await app.store.getUserByEmail("owner@example.test")).workspaceId)), /cn_lang|"te"/);
});

test("what is saved stays in English, and each reader sees it in their own language", async () => {
  const app = makeApp();
  const { cookie, workspace } = await app.owner("owner@example.test");
  const telugu = `${cookie}; cn_lang=te`;
  const id = new URL((await app.post("/leads/new", { name: "Ravi", phone: "98765 11111" }, { cookie: telugu })).headers.Location, "http://x").searchParams.get("id");
  await app.post("/lead/stage", { id, stage: "booked" }, { cookie: telugu });
  await app.post("/lead/task", { id, due: "2030-01-05", title: "" }, { cookie: telugu });
  await app.post("/lead/update", { id, name: "Ravi", phone: "98765 11111", doNotCall: "yes" }, { cookie: telugu });

  const lead = await app.deps.leads.get(workspace.id, id);
  assert.equal(lead.tasks[0].title, "Follow up");
  const saved = (await app.deps.leads.history(workspace.id, id)).map((item) => item.text);
  for (const line of ["Moved to Booked", "Follow-up set for 5 Jan 2030: Follow up", "Marked: do not call"]) assert.ok(saved.includes(line), `saved as "${line}"`);
  assert.ok(!saved.some((line) => TELUGU.test(line)), "no Telugu is saved");

  const read = async (lang) => readable((await app.get("/lead", { cookie: `${cookie}; cn_lang=${lang}`, query: { id } })).html);
  const lines = {
    en: ["Moved to Booked", "Follow-up set for 5 Jan 2030: Follow up", "Marked: do not call"],
    te: ["బుక్ అయినవి దశకు మార్చారు", "ఫాలో-అప్ రోజు 5 జన 2030: ఫాలో-అప్", "గుర్తించారు: కాల్ చేయవద్దు"],
    hi: ["बुक हुए स्टेज में ले जाया गया", "फ़ॉलो-अप का दिन 5 जन॰ 2030: फ़ॉलो-अप", "चिह्नित: कॉल न करें"],
  };
  for (const [lang, expected] of Object.entries(lines)) {
    // Quote marks around a stage name are left out here: `readable` drops them with the other HTML codes.
    const page = (await read(lang)).replace(/\s+/g, " ");
    for (const line of expected) assert.ok(page.includes(line), `${lang}: ${line}`);
  }

  // The file an owner downloads keeps its English headings and stage names in every language.
  const file = (await app.get("/leads/export.csv", { cookie: telugu })).rawText;
  assert.match(file, /Booked/);
  assert.ok(!TELUGU.test(file.replace(/Ravi/g, "")), "the export has no Telugu of ours");
});

test("what people typed is never translated, even when it matches a word of ours", async () => {
  const app = makeApp();
  const owner = await app.owner("owner@example.test");
  const telugu = `${owner.cookie}; cn_lang=te`;
  // A staff member whose name is also a stage name.
  await app.post("/team/invite", { do: "make" }, { cookie: owner.cookie });
  const k = (await app.store.getWorkspace(owner.workspace.id)).invite.token;
  const staff = cookieOf(await app.post("/signup", { email: "won@example.test", password: GOOD_PASSWORD }));
  await app.post("/join", { b: owner.workspace.id, k, name: "Won" }, { cookie: staff });

  const id = new URL((await app.post("/leads/new", { name: "Interested", phone: "98765 11111", source: "New", need: "Booked" }, { cookie: staff })).headers.Location, "http://x").searchParams.get("id");
  await app.post("/lead/note", { id, note: "Call back" }, { cookie: staff });
  await app.post("/lead/task", { id, due: "2030-01-05", title: "Reports" }, { cookie: staff });

  const page = readable((await app.get("/lead", { cookie: telugu, query: { id } })).html);
  for (const typed of ["Interested", "New", "Booked", "Call back", "Reports", "Won"]) assert.match(page, new RegExp(`(^|[^A-Za-z])${typed}([^A-Za-z]|$)`), `"${typed}" as it was typed`);
  assert.match(readable((await app.get("/reports", { cookie: telugu })).html), /(^|[^A-Za-z])New([^A-Za-z]|$)/);
});

test("the pages for people who are not signed in keep their own language", async () => {
  const app = makeApp();
  const { cookie, workspace } = await app.owner("owner@example.test");
  for (const to of ["/", "/login", "/signup", "/privacy"]) {
    assert.match((await app.get(to, { cookie: "cn_lang=te" })).html, /<html lang="en"/, to);
  }
  // The enquiry form follows the language its owner chose for it, not the owner's own screens.
  await app.post("/leads/form", { on: "yes" }, { cookie });
  assert.match((await app.get("/enquiry", { cookie: "cn_lang=te", query: { b: workspace.id } })).html, /Send us your enquiry/);
  // The alert line is in the language of the device that will show it.
  assert.match((await app.get("/sw.js")).rawText, /A new lead or call needs you/);
  assert.match((await app.get("/sw.js", { cookie: "cn_lang=hi" })).rawText, /एक नई लीड या कॉल/);
});
