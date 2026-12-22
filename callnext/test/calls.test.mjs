/**
 * How a call arrives and what is kept: the signature check, the two kinds of
 * message Sarvam sends, and how the dashboard reads the result.
 */
import test from "node:test";
import assert from "node:assert/strict";
import crypto from "node:crypto";
import {
  verifySarvamSignature, callFromSarvam, outcomeOf, summaryOf, notesOf, asksNotToBeCalled, summarise, exampleCalls,
  formatPhone, formatDuration, formatWhen,
} from "../lib/calls.mjs";
import { makeApp, incomingCall, SECRET } from "./helpers.mjs";

const WORKSPACE = "0b7f5a0e-52c1-4f52-9d5f-0a4f8f0f7f11";
const sign = (secret, timestamp, body) => `sha256=${crypto.createHmac("sha256", secret).update(`${timestamp}.${body}`).digest("hex")}`;

test("a delivery is accepted only with the right signature, over the exact body, within five minutes", () => {
  const now = Date.parse("2026-12-22T08:00:00Z");
  const timestamp = String(now / 1000);
  const rawBody = Buffer.from('{"a":1}');
  const signature = sign(SECRET, timestamp, '{"a":1}');
  const check = (over) => verifySarvamSignature({ secret: SECRET, timestamp, rawBody, signature, now, ...over });

  assert.equal(check({}), true);
  assert.equal(check({ rawBody: Buffer.from('{"a": 1}') }), false, "a body that was re-formatted");
  assert.equal(check({ secret: "whsec_other" }), false);
  assert.equal(check({ signature: signature.replace("sha256=", "") }), false, "the sha256= prefix is part of it");
  assert.equal(check({ signature: undefined }), false);
  assert.equal(check({ secret: "" }), false, "no secret set means nothing is accepted");
  assert.equal(check({ timestamp: "not-a-number" }), false);
  assert.equal(check({ now: now + 4 * 60 * 1000 }), true);
  assert.equal(check({ now: now + 6 * 60 * 1000 }), false, "an old delivery replayed later");
});

test("an incoming call keeps the number, times, answers and both languages of what was said", () => {
  const { workspaceId, call } = callFromSarvam(incomingCall(WORKSPACE), "2026-12-22T08:02:00.000Z");
  assert.equal(workspaceId, WORKSPACE);
  assert.match(call.id, /^[0-9a-f]{24}$/);
  assert.deepEqual(
    { direction: call.direction, leadNumber: call.leadNumber, durationSeconds: call.durationSeconds, connected: call.connected, startedAt: call.startedAt },
    { direction: "incoming", leadNumber: "+919876500001", durationSeconds: 84, connected: true, startedAt: "2026-12-22T08:00:00.000Z" }
  );
  assert.equal(call.variables.need, "Cleaning");
  assert.deepEqual(call.transcript[0], { role: "ai", text: "నమస్తే, నేను AI అసిస్టెంట్‌ని.", english: "Hello, I am an AI assistant." });
  assert.equal(call.transcript[1].role, "lead");
});

test("an outgoing call that nobody picked up is kept as not connected, with the reason", () => {
  const { call } = callFromSarvam({
    app_id: "agent-1", attempt_id: "att-9", campaign_id: "camp-1", user_phone_number: "+919876500002",
    connectivity_status: "no_answer", completion_status: "failed", retry_attempt: 1, executed_at: "2026-12-22T09:00:00Z",
    interaction_id: null, duration: null, start_datetime: null, final_agent_variables: null, interaction_transcript: null,
    metadata: { workspace_id: WORKSPACE },
  });
  assert.deepEqual(
    { direction: call.direction, connected: call.connected, notConnected: call.notConnected, attempt: call.attempt, startedAt: call.startedAt },
    { direction: "outgoing", connected: false, notConnected: "no_answer", attempt: 2, startedAt: "2026-12-22T09:00:00.000Z" }
  );
  assert.equal(outcomeOf(call), "missed");
  assert.deepEqual(call.transcript, []);
});

test("the same call delivered twice has the same id, and a different call a different one", () => {
  const a = callFromSarvam(incomingCall(WORKSPACE)).call.id;
  assert.equal(callFromSarvam(incomingCall(WORKSPACE)).call.id, a);
  assert.notEqual(callFromSarvam(incomingCall(WORKSPACE, { interaction_id: "20261222/other" })).call.id, a);
});

test("a message that does not say whose call it is, or which call, is not used", () => {
  assert.equal(callFromSarvam(incomingCall(WORKSPACE, { metadata: {} })), null);
  assert.equal(callFromSarvam(incomingCall(WORKSPACE, { metadata: { workspace_id: "../../etc" } })), null);
  assert.equal(callFromSarvam(incomingCall(WORKSPACE, { interaction_id: "" })), null);
  assert.equal(callFromSarvam(null), null);
});

test("how a call went is read from whether it connected and the agent's interest_level", () => {
  const went = (interest_level, connected = true) => outcomeOf({ connected, variables: { interest_level } });
  assert.equal(went("interested"), "interested");
  assert.equal(went("Not Interested"), "not_interested");
  assert.equal(went("not_interested"), "not_interested");
  assert.equal(went("call_back"), "callback");
  assert.equal(went("unknown"), "talked");
  assert.equal(went(undefined), "talked");
  assert.equal(went("interested", false), "missed");
});

test("the agent's other answers are listed as notes, tidied, with empty ones left out", () => {
  const call = { variables: {
    call_summary: "Wants a visit.", interest_level: "interested", do_not_call: "yes",
    preferred_setup_time: "Tomorrow 5 pm", questions_for_owner: "['Is parking free?', 'Do you take cards?']",
    business_type: "unknown", other_questions: "[]", languages: ["Telugu", "Hindi"],
  } };
  assert.equal(summaryOf(call), "Wants a visit.");
  assert.equal(asksNotToBeCalled(call), true);
  assert.deepEqual(notesOf(call), [
    ["Preferred setup time", "Tomorrow 5 pm"],
    ["Questions for owner", "Is parking free?; Do you take cards?"],
    ["Languages", "Telugu; Hindi"],
  ]);
});

test("the totals count every call once, and the seven days end today in the business's own time zone", () => {
  // 6 pm UTC on 21 Dec is 11:30 pm that day in India; 7 pm UTC is already 22 Dec there.
  const now = Date.parse("2026-12-22T06:00:00Z");
  const call = (startedAt, connected, interest_level, durationSeconds = 60) => ({ startedAt, connected, durationSeconds, variables: { interest_level } });
  const stats = summarise([
    call("2026-12-22T05:00:00Z", true, "interested", 90),
    call("2026-12-21T18:00:00Z", true, "call_back", 30),
    call("2026-12-21T19:00:00Z", false, "", 0),
    call("2026-12-01T05:00:00Z", true, "not_interested", 10),
  ], { now, timezone: "Asia/Kolkata" });

  assert.deepEqual({ total: stats.total, connected: stats.connected, talkSeconds: stats.talkSeconds }, { total: 4, connected: 3, talkSeconds: 130 });
  assert.deepEqual(stats.counts, { interested: 1, callback: 1, not_interested: 1, talked: 0, missed: 1 });
  assert.equal(stats.days.length, 7);
  assert.deepEqual(stats.days.slice(-2).map((d) => [d.key, d.count]), [["2026-12-21", 1], ["2026-12-22", 2]]);
  assert.equal(stats.days.reduce((sum, d) => sum + d.count, 0), 3, "the call from three weeks ago is outside the week");
});

test("the example calls are marked as examples and use numbers that are not real", () => {
  const examples = exampleCalls(Date.parse("2026-12-22T06:00:00Z"));
  assert.ok(examples.length >= 5);
  for (const call of examples) {
    assert.equal(call.example, true);
    assert.match(call.id, /^example-\d$/);
    assert.match(call.leadNumber, /^\+9198765000\d\d$/);
    assert.ok(Date.parse(call.startedAt) < Date.parse("2026-12-22T06:00:00Z"));
  }
  // In the example conversation the AI says what it is, and confirms no time itself.
  const said = examples[0].transcript.filter((t) => t.role === "ai").map((t) => t.english).join(" ");
  assert.match(said, /I am an AI assistant/);
  assert.match(said, /The clinic will call you to confirm the time/);
});

test("numbers, lengths and times are written the way an owner in India reads them", () => {
  const now = Date.parse("2026-12-22T06:00:00Z");
  assert.equal(formatPhone("+919876500001"), "+91 98765 00001");
  assert.equal(formatPhone(""), "Number not shared");
  assert.equal(formatDuration(96), "1 min 36 sec");
  assert.equal(formatDuration(41), "41 sec");
  assert.equal(formatDuration(0), "");
  assert.match(formatWhen("2026-12-22T04:07:00Z", { now }), /^Today, 9:37\s?am$/i);
  assert.match(formatWhen("2026-12-21T12:30:00Z", { now }), /^Yesterday, 6:00\s?pm$/i);
  assert.match(formatWhen("2026-12-18T05:15:00Z", { now }), /^18 Dec, 10:45\s?am$/i);
});

// ------------------------------------------------------------ POST /webhook

test("a signed call lands in the right business, and only there", async () => {
  const app = makeApp();
  const clinic = await app.owner("clinic@example.test", "City Dental Clinic");
  const gym = await app.owner("gym@example.test", "Iron Gym");

  const res = await app.deliver(incomingCall(clinic.workspace.id));
  assert.deepEqual([res.status, res.body], [200, { ok: true, saved: true }]);
  assert.equal((await app.store.listCalls(clinic.workspace.id)).length, 1);
  assert.equal((await app.store.listCalls(gym.workspace.id)).length, 0);
});

test("the same call delivered again does not add a second row", async () => {
  const app = makeApp();
  const { workspace } = await app.owner("clinic@example.test");
  await app.deliver(incomingCall(workspace.id));
  await app.deliver(incomingCall(workspace.id));
  assert.equal((await app.store.listCalls(workspace.id)).length, 1);
});

test("a call with a wrong signature, an old timestamp or no secret configured is refused and nothing is saved", async () => {
  const app = makeApp();
  const { workspace } = await app.owner("clinic@example.test");
  const payload = incomingCall(workspace.id);

  assert.equal((await app.deliver(payload, { signature: `sha256=${"0".repeat(64)}` })).status, 401);
  assert.equal((await app.deliver(payload, { secret: "whsec_someone_else" })).status, 401);
  assert.equal((await app.deliver(payload, { at: Date.now() - 15 * 60 * 1000 })).status, 401);
  assert.equal((await app.store.listCalls(workspace.id)).length, 0);

  const unset = makeApp({ SARVAM_WEBHOOK_SECRET: "" });
  assert.equal((await unset.deliver(payload, { secret: "" })).status, 503);
});

test("a signed call for a business we do not know, or with a body that is not JSON, saves nothing", async () => {
  const app = makeApp();
  const stranger = await app.deliver(incomingCall("11111111-1111-4111-8111-111111111111"));
  assert.deepEqual([stranger.status, stranger.body.saved], [200, false]);
  assert.equal((await app.deliver("not json")).status, 400);
});
