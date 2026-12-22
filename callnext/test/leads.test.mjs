/**
 * Leads: one person is one lead however they arrive, a call lands on the
 * right lead and moves it forward, and both databases behave the same.
 */
import test from "node:test";
import assert from "node:assert/strict";
import { incomingCall } from "./helpers.mjs";
import { callFromSarvam } from "../lib/calls.mjs";
import { createStore } from "../lib/store.mjs";
import { createRedisStore } from "../lib/store.redis.mjs";
import {
  createLeadService, leadFields, filterLeads, followUpsOf, pipelineOf, reportOf, formatRupees, formatDay, cleanDate, addDays, MAX_LEADS,
} from "../lib/leads.mjs";
import { readLeadRows, parseTable, toCsv } from "../lib/leadImport.mjs";

const WS = "0b7f5a0e-52c1-4f52-9d5f-0a4f8f0f7f11";
const callOf = (overrides) => callFromSarvam(incomingCall(WS, overrides)).call;

/** Redis's hash commands, enough for the lead functions. */
function fakeRedis() {
  const hashes = new Map();
  const hash = (key) => hashes.get(key) ?? hashes.set(key, new Map()).get(key);
  const run = ([name, key, ...args]) => {
    switch (name) {
      case "HSET": for (let i = 0; i < args.length; i += 2) hash(key).set(args[i], args[i + 1]); return args.length / 2;
      case "HSETNX": if (hash(key).has(args[0])) return 0; hash(key).set(args[0], args[1]); return 1;
      case "HGET": return hash(key).get(args[0]) ?? null;
      case "HDEL": return Number(hash(key).delete(args[0]));
      case "HVALS": return [...hash(key).values()];
      default: throw new Error(`the fake has no ${name}`);
    }
  };
  return async (_url, init) => ({ json: async () => ({ result: run(JSON.parse(init.body)) }) });
}

const stores = () => ({
  file: createStore(null),
  redis: createRedisStore({ KV_REST_API_URL: "https://redis.test", KV_REST_API_TOKEN: "token" }, fakeRedis()),
});

test("both databases keep leads the same way, one number to one lead", async () => {
  for (const [name, store] of Object.entries(stores())) {
    await store.saveLead("w1", { id: "a", name: "Asha", phone: "+919876500001" });
    assert.equal(await store.claimLeadPhone("w1", "+919876500001", "a"), true, name);
    assert.equal(await store.claimLeadPhone("w1", "+919876500001", "a"), true, `${name}: claiming your own number again is fine`);
    assert.equal(await store.claimLeadPhone("w1", "+919876500001", "b"), false, `${name}: a second lead cannot take it`);
    assert.equal(await store.getLeadIdByPhone("w1", "+919876500001"), "a", name);
    assert.equal(await store.getLeadIdByPhone("w2", "+919876500001"), null, `${name}: another business's numbers are its own`);
    assert.equal((await store.getLead("w1", "a")).name, "Asha", name);
    assert.equal(await store.getLead("w2", "a"), null, name);

    await store.saveLeads("w1", [{ id: "b", phone: "+919876500002" }, { id: "c", phone: "" }]);
    assert.deepEqual((await store.listLeads("w1")).map((l) => l.id).sort(), ["a", "b", "c"], name);
    assert.deepEqual(await store.listLeads("w2"), [], name);
    assert.equal(await store.getLeadIdByPhone("w1", "+919876500002"), "b", name);

    assert.deepEqual(await store.getLeadLog("w1", "a"), [], name);
    await store.saveLeadLog("w1", "a", [{ id: "e1", text: "hello" }]);
    assert.equal((await store.getLeadLog("w1", "a"))[0].text, "hello", name);

    await store.releaseLeadPhone("w1", "+919876500001");
    await store.deleteLead("w1", "a");
    assert.equal(await store.getLead("w1", "a"), null, name);
    assert.deepEqual(await store.getLeadLog("w1", "a"), [], name);
    assert.equal(await store.claimLeadPhone("w1", "+919876500001", "z"), true, `${name}: a released number can be used again`);
  }
});

test("what a person types becomes a tidy lead, or one sentence about what is wrong", () => {
  const ok = leadFields({ name: "  Ravi   Kumar ", phone: "98765 43210", email: "RAVI@Example.test", value: "₹15,000", tags: "braces, vip, braces" });
  assert.deepEqual(ok.fields, {
    name: "Ravi Kumar", phone: "+919876543210", email: "ravi@example.test", need: "", area: "", source: "", value: 15000, tags: ["braces", "vip"],
  });
  assert.equal(leadFields(new URLSearchParams({ phone: "09876543210" })).fields.phone, "+919876543210");
  assert.match(leadFields({ name: "", phone: "" }).error, /name or a phone number/);
  assert.match(leadFields({ name: "A", phone: "12" }).error, /phone number doesn't look right/);
  assert.match(leadFields({ name: "A", email: "nope" }).error, /email/);
  assert.match(leadFields({ name: "A", value: "lots" }).error, /number of rupees/);
  assert.equal(leadFields({ name: "Only a name" }).fields.phone, "");
});

test("adding the same number twice finds the first lead instead of making another", async () => {
  for (const [name, store] of Object.entries(stores())) {
    const leads = createLeadService(store);
    const first = await leads.create(WS, { name: "Ravi", phone: "98765 43210" });
    assert.ok(first.lead, name);
    const again = await leads.create(WS, { name: "Ravi K", phone: "+91 98765 43210" });
    assert.equal(again.duplicate?.id, first.lead.id, name);
    assert.equal((await leads.list(WS)).length, 1, name);

    // Changing a lead's number frees the old one and refuses a number that is taken.
    const other = (await leads.create(WS, { name: "Sana", phone: "98765 00009" })).lead;
    assert.equal((await leads.update(WS, other.id, { name: "Sana", phone: "98765 43210" })).duplicate?.id, first.lead.id, name);
    assert.equal((await leads.update(WS, other.id, { name: "Sana", phone: "98765 00010" })).lead.phone, "+919876500010", name);
    assert.ok((await leads.create(WS, { name: "New", phone: "98765 00009" })).lead, `${name}: the freed number can be used`);

    assert.equal(await leads.remove(WS, first.lead.id), true, name);
    assert.ok((await leads.create(WS, { name: "Back", phone: "98765 43210" })).lead, `${name}: a deleted lead's number is free`);
    assert.equal(await leads.remove(WS, "no-such-lead"), false, name);
  }
});

test("stages, notes and follow-ups are saved and written into the lead's history", async () => {
  const leads = createLeadService(createStore(null));
  const { lead } = await leads.create(WS, { name: "Ravi", phone: "98765 43210" });
  assert.equal(lead.stage, "new");

  assert.equal((await leads.setStage(WS, lead.id, "booked", { by: "Owner" })).stage, "booked");
  assert.equal(await leads.setStage(WS, lead.id, "nonsense"), null);
  assert.equal(await leads.addNote(WS, lead.id, "   "), null, "an empty note is not saved");
  await leads.addNote(WS, lead.id, "Wants an evening slot", { by: "Owner" });

  assert.equal(await leads.addTask(WS, lead.id, { title: "Call", due: "31-12-2026" }), null, "a day must be YYYY-MM-DD");
  assert.equal(await leads.addTask(WS, lead.id, { title: "Call", due: "2026-02-30" }), null, "and a real day");
  const withTask = await leads.addTask(WS, lead.id, { title: "", due: "2026-12-24" }, { by: "Owner" });
  assert.equal(withTask.tasks[0].title, "Follow up");
  const done = await leads.completeTask(WS, lead.id, withTask.tasks[0].id, { by: "Owner" });
  assert.equal(done.tasks[0].done, true);
  assert.equal(await leads.completeTask(WS, lead.id, withTask.tasks[0].id), null, "a follow-up is done once");

  const history = await leads.history(WS, lead.id);
  assert.deepEqual(history.map((e) => e.type), ["task_done", "task", "note", "stage"]);
  assert.equal(history[3].text, "Moved to Booked");
  assert.equal(history[2].by, "Owner");
});

test("a call makes a lead for a new number, and lands on the same lead the next time", async () => {
  for (const [name, store] of Object.entries(stores())) {
    const leads = createLeadService(store);
    const call = callOf({ interaction_id: "one", start_datetime: "2026-12-22T08:00:00Z" });
    const lead = await leads.recordCall(WS, call);
    assert.equal(lead.phone, "+919876500001", name);
    assert.equal(lead.source, "Incoming call", name);
    assert.equal(lead.need, "Cleaning", `${name}: the need the AI noted fills an empty field`);
    assert.equal(lead.stage, "interested", `${name}: an interested call moves a new lead forward`);
    assert.equal(lead.callCount, 1, name);
    assert.equal(lead.lastCall.summary, "Wants a cleaning on Saturday.", name);
    assert.equal(lead.tasks.length, 1, `${name}: the owner is left a follow-up`);
    assert.equal(lead.tasks[0].due, "2026-12-22", name);
    assert.match(lead.tasks[0].title, /interested on the AI call/, name);

    // The same call delivered again changes nothing.
    const again = await leads.recordCall(WS, call);
    assert.equal(again.callCount, 1, name);
    assert.equal(again.tasks.length, 1, name);
    assert.equal((await leads.history(WS, lead.id)).filter((e) => e.type === "call").length, 1, name);

    const second = await leads.recordCall(WS, callOf({
      interaction_id: "two", start_datetime: "2026-12-23T08:00:00Z",
      final_agent_variables: { call_summary: "Asked to be called after 6 pm.", interest_level: "call_back", preferred_time: "After 6 pm" },
    }));
    assert.equal(second.id, lead.id, name);
    assert.equal(second.callCount, 2, name);
    assert.equal(second.stage, "interested", `${name}: a later call never moves a lead backwards`);
    assert.match(second.tasks[0].title, /Call back, as they asked \(After 6 pm\)/, name);
    assert.equal((await leads.list(WS)).length, 1, name);
  }
});

test("a call respects what the owner did by hand, and marks people who ask not to be called", async () => {
  const leads = createLeadService(createStore(null));
  const { lead } = await leads.create(WS, { name: "Meena", phone: "98765 00001", need: "Braces" });
  await leads.setStage(WS, lead.id, "won");

  const after = await leads.recordCall(WS, callOf({
    interaction_id: "dnc",
    final_agent_variables: { call_summary: "Asked not to be called again.", interest_level: "not_interested", do_not_call: "yes", need: "Cleaning" },
  }));
  assert.equal(after.stage, "won", "a won lead is not moved by a call");
  assert.equal(after.name, "Meena");
  assert.equal(after.need, "Braces", "what the owner typed is kept");
  assert.equal(after.doNotCall, true);
  assert.equal(after.tasks.length, 0, "nobody is told to call someone who asked not to be called");
  assert.ok((await leads.history(WS, lead.id)).some((e) => e.type === "dnc" && e.text === "Asked not to be called"));

  const fresh = await leads.recordCall(WS, callOf({
    interaction_id: "no", user_phone_number: "+919876500002",
    final_agent_variables: { call_summary: "Found another clinic.", interest_level: "not_interested" },
  }));
  assert.equal(fresh.stage, "lost", "a new lead who says no on the call is closed");

  const missed = await leads.recordCall(WS, callOf({ interaction_id: "missed", user_phone_number: "+919876500003", duration: 0, interaction_transcript: [], final_agent_variables: {} }));
  assert.equal(missed.stage, "new");
  assert.equal(missed.tasks.length, 0);
  assert.equal(await leads.recordCall(WS, callOf({ interaction_id: "hidden", user_phone_number: "" })), null, "a call with no number makes no lead");

  // Reading old calls in leaves no follow-ups behind.
  const old = await leads.recordCall(WS, callOf({ interaction_id: "old", user_phone_number: "+919876500004" }), { followUps: false });
  assert.equal(old.stage, "interested");
  assert.equal(old.tasks.length, 0);
});

test("a pasted spreadsheet becomes leads, and every row left out is explained", () => {
  const pasted = [
    "Customer Name\tMobile No.\tRequirement\tCity\tBudget",
    "Ravi Kumar\t98765 43210\tBraces\tKukatpally\t₹45,000",
    "Sana\t9.876500002E+09\tCleaning\tMiyapur\t",
    "No Phone\t\tImplant\t\t",
    "Ravi again\t+91 98765 43210\t\t\t",
    "Kiran\t09876500003\t\tKPHB\t1200.00",
  ].join("\r\n");
  const read = readLeadRows(pasted);
  assert.equal(read.total, 5);
  assert.deepEqual(read.rows.map((r) => [r.name, r.phone, r.need, r.area, r.value]), [
    ["Ravi Kumar", "+919876543210", "Braces", "Kukatpally", 45000],
    ["Sana", "+919876500002", "Cleaning", "Miyapur", 0],
    ["Kiran", "+919876500003", "", "KPHB", 1200],
  ]);
  assert.deepEqual(read.skipped, [
    { line: 4, why: "no valid phone number" },
    { line: 5, why: "the same number is on an earlier line" },
  ]);

  // A .csv file with quoted cells, and a list with no headings at all.
  assert.deepEqual(parseTable('name,phone,notes\n"Kumar, Ravi",9876543210,"said ""call later"""\n'), [
    ["name", "phone", "notes"], ["Kumar, Ravi", "9876543210", 'said "call later"'],
  ]);
  const bare = readLeadRows("Ravi,9876543210\nSana,9876500002\n");
  assert.deepEqual(bare.rows.map((r) => [r.name, r.phone]), [["Ravi", "+919876543210"], ["Sana", "+919876500002"]]);
  assert.equal(readLeadRows("just some words\nand more words").rows.length, 0);
  assert.equal(readLeadRows("").total, 0);
});

test("importing skips numbers that are already leads and never passes the limit", async () => {
  const store = createStore(null);
  const leads = createLeadService(store);
  await leads.create(WS, { name: "Ravi", phone: "98765 43210" });
  const result = await leads.importRows(WS, readLeadRows("Name,Phone\nRavi,9876543210\nSana,9876500002\nKiran,9876500003").rows, { source: "Old customer list" });
  assert.deepEqual(result, { added: 2, already: 1, noRoom: 0 });
  const all = await leads.list(WS);
  assert.equal(all.length, 3);
  assert.equal(all.find((l) => l.name === "Sana").source, "Old customer list");
  assert.equal((await leads.create(WS, { name: "Sana again", phone: "98765 00002" })).duplicate?.name, "Sana", "an imported number is known afterwards");

  await store.saveLeads(WS, Array.from({ length: MAX_LEADS - 3 }, (_, i) => ({ id: `bulk${i}`, phone: "" })));
  assert.deepEqual(await leads.importRows(WS, [{ name: "Late", phone: "+919876500099" }]), { added: 0, already: 0, noRoom: 1 });
  assert.match((await leads.create(WS, { name: "One more" })).error, /reached 5000 leads/);
});

test("the exported file is safe to open in a spreadsheet", () => {
  const csv = toCsv([["Name", "Phone", "Need"], ["Ravi, K", "+91 98765 43210", '=HYPERLINK("http://x")'], ["-5 discount", "", "a\nb"]]);
  assert.ok(csv.startsWith("\uFEFFName,Phone,Need\r\n"));
  assert.match(csv, /"Ravi, K",\+91 98765 43210,"'=HYPERLINK\(""http:\/\/x""\)"/);
  assert.match(csv, /'-5 discount,,"a\nb"/);
});

test("search, follow-up groups, the board and the report all count the same leads", async () => {
  const leads = createLeadService(createStore(null));
  const add = async (fields, stage) => {
    const { lead } = await leads.create(WS, fields, { now: "2026-12-20T05:00:00.000Z" });
    return stage ? leads.setStage(WS, lead.id, stage) : lead;
  };
  const ravi = await add({ name: "Ravi Kumar", phone: "98765 43210", need: "Braces", source: "Facebook ad", value: "45000" }, "interested");
  const sana = await add({ name: "Sana", phone: "98765 00002", source: "Facebook ad", value: "5000" }, "won");
  await add({ name: "Kiran", phone: "98765 00003", source: "Walk-in" }, "lost");
  const meena = await add({ name: "Meena", phone: "98765 00004", area: "Miyapur" });
  await leads.addTask(WS, ravi.id, { title: "Send quote", due: "2026-12-21" });
  await leads.addTask(WS, meena.id, { title: "Call", due: "2026-12-22" });
  await leads.addTask(WS, meena.id, { title: "Visit", due: "2026-12-26" });
  const all = await leads.list(WS);
  const today = "2026-12-22";

  assert.deepEqual(filterLeads(all, { q: "brace" }).map((l) => l.name), ["Ravi Kumar"]);
  assert.deepEqual(filterLeads(all, { q: "0000" }).map((l) => l.name).sort(), ["Kiran", "Meena", "Sana"]);
  assert.deepEqual(filterLeads(all, { stage: "won" }).map((l) => l.name), ["Sana"]);
  assert.deepEqual(filterLeads(all, { source: "Walk-in" }).map((l) => l.name), ["Kiran"]);
  assert.deepEqual(filterLeads(all, { view: "due", today }).map((l) => l.name).sort(), ["Meena", "Ravi Kumar"]);
  assert.deepEqual(filterLeads(all, { view: "open" }).map((l) => l.name).sort(), ["Meena", "Ravi Kumar"]);

  const due = followUpsOf(all, today);
  assert.deepEqual([due.overdue.length, due.today.length, due.upcoming.length], [1, 1, 1]);
  assert.equal(due.overdue[0].task.title, "Send quote");

  const board = pipelineOf(all);
  assert.deepEqual(board.map((s) => [s.key, s.count, s.value]), [
    ["new", 1, 0], ["contacted", 0, 0], ["interested", 1, 45000], ["booked", 0, 0], ["won", 1, 5000], ["lost", 1, 0],
  ]);

  const report = reportOf(all, { now: Date.parse("2026-12-22T06:00:00Z") });
  assert.equal(report.total, 4);
  assert.equal(report.open, 2);
  assert.equal(report.winRate, 50, "one won out of the two that have an answer");
  assert.equal(report.openValue, 45000);
  assert.equal(report.wonValue, 5000);
  assert.deepEqual(report.sources[0], { source: "Facebook ad", count: 2, won: 1 });
  assert.equal(report.addedInDays, 4);
  assert.deepEqual([report.overdue, report.dueToday, report.noNextStep], [1, 1, 0]);
  assert.equal(reportOf([], {}).winRate, null, "no rate is shown before any lead has an answer");

  assert.equal(formatRupees(1234567), "₹12,34,567");
  assert.equal(formatRupees(0), "");
  assert.deepEqual([formatDay("2026-12-22", today), formatDay("2026-12-23", today), formatDay("2026-12-21", today), formatDay("2026-12-30", today)], ["Today", "Tomorrow", "Yesterday", "30 Dec"]);
  assert.equal(formatDay("2027-01-02", today), "2 Jan 2027");
  assert.equal(cleanDate("2026-12-24"), "2026-12-24");
  assert.equal(addDays("2026-12-31", 1), "2027-01-01");
});
