/**
 * Calls: how one arrives, what is kept, and how the dashboard reads it.
 *
 * WHERE THE INFORMATION COMES FROM. The AI caller runs on Sarvam. When a
 * call ends, Sarvam works out the answers the agent was told to collect
 * (its "agent variables") and POSTs one signed message to /webhook with the
 * number, the times, those answers and the transcript. Nothing is fetched
 * afterwards and nothing is guessed here: what the dashboard shows is what
 * that message said.
 *
 * WHOSE CALL IT IS. Each Sarvam deployment or campaign is given a
 * `metadata.workspace_id` when it is set up for a customer. Sarvam sends it
 * back inside every signed message, and that alone decides which business
 * sees the call.
 *
 * Three agent variables are read by name, so every customer's agent should
 * fill them: `call_summary`, `interest_level` and `do_not_call`. Every other
 * variable is listed on the call's page as a note, whatever it is called.
 */
import crypto from "node:crypto";
import { callTime } from "./store.mjs";
import { t, dayWords } from "./i18n.mjs";

/** Sarvam's advice: refuse a delivery whose timestamp is more than five minutes off. */
const TOLERANCE_SECONDS = 5 * 60;

/**
 * True only for a delivery really signed by Sarvam with our secret.
 * The signature is "sha256=" + HMAC-SHA256(secret, "<timestamp>." + raw body),
 * over the bytes exactly as they arrived.
 */
export function verifySarvamSignature({ secret, timestamp, rawBody, signature, now = Date.now() }) {
  if (!secret || typeof signature !== "string" || !/^\d{1,12}$/.test(String(timestamp ?? ""))) return false;
  if (Math.abs(now / 1000 - Number(timestamp)) > TOLERANCE_SECONDS) return false;
  const body = Buffer.isBuffer(rawBody) ? rawBody : Buffer.from(String(rawBody ?? ""), "utf8");
  const expected = Buffer.from(
    `sha256=${crypto.createHmac("sha256", secret).update(`${timestamp}.`).update(body).digest("hex")}`
  );
  const given = Buffer.from(signature.trim());
  return expected.length === given.length && crypto.timingSafeEqual(expected, given);
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const text = (value, max) => String(value ?? "").trim().slice(0, max);
const isoOrNull = (value) => {
  const ms = Date.parse(String(value ?? ""));
  return Number.isFinite(ms) ? new Date(ms).toISOString() : null;
};

/** Agent variables as a flat { name: value } of short strings and lists. */
function variablesOf(...sources) {
  const out = {};
  for (const source of sources) {
    if (!source || typeof source !== "object" || Array.isArray(source)) continue;
    for (const [key, value] of Object.entries(source).slice(0, 40)) {
      if (value && typeof value === "object" && !Array.isArray(value)) continue;
      out[text(key, 60)] = Array.isArray(value) ? value.slice(0, 20).map((v) => text(v, 300)) : text(value, 1000);
    }
  }
  return out;
}

/** The transcript as [{ role: "ai" | "lead", text, english }], in the language it was spoken. */
function turnsOf(transcript) {
  if (!Array.isArray(transcript)) return [];
  return transcript.slice(0, 400).flatMap((turn) => {
    const english = text(turn?.en_text, 2000);
    const spoken = text(turn?.indic_text, 2000) || english;
    if (!spoken) return [];
    return [{ role: turn?.role === "user" ? "lead" : "ai", text: spoken, english: english && english !== spoken ? english : "" }];
  });
}

/**
 * Turns one Sarvam call-end message into { workspaceId, call }, or null when
 * it does not say whose call it is or which call it is.
 *
 * Both kinds of message are handled: an incoming call on a number
 * (deployment) and one attempt of an outgoing calling list (campaign).
 */
export function callFromSarvam(payload, receivedAt = new Date().toISOString()) {
  if (!payload || typeof payload !== "object") return null;
  const workspaceId = String(payload.metadata?.workspace_id ?? "").trim();
  const ref = text(payload.attempt_id || payload.interaction_id, 200);
  if (!UUID.test(workspaceId) || !ref) return null;

  const outgoing = Boolean(payload.campaign_id);
  const transcript = turnsOf(payload.interaction_transcript);
  const durationSeconds = Number(payload.duration) > 0 ? Math.round(Number(payload.duration)) : 0;
  const connected = outgoing
    ? payload.connectivity_status === "connected"
    : durationSeconds > 0 || transcript.some((t) => t.role === "lead");

  return {
    workspaceId,
    call: {
      // Short, URL-safe and the same every time for the same call, so a
      // repeated delivery overwrites instead of adding a second row.
      id: crypto.createHash("sha256").update(ref).digest("hex").slice(0, 24),
      ref,
      direction: outgoing ? "outgoing" : "incoming",
      agentId: text(payload.app_id, 120),
      campaignId: outgoing ? text(payload.campaign_id, 120) : "",
      leadNumber: text(payload.user_phone_number, 20),
      startedAt: isoOrNull(payload.start_datetime) ?? isoOrNull(payload.executed_at) ?? receivedAt,
      endedAt: isoOrNull(payload.end_datetime),
      durationSeconds,
      connected,
      // Why an outgoing attempt did not connect: busy, no_answer or failed.
      notConnected: connected ? "" : text(payload.connectivity_status, 30),
      attempt: Number.isInteger(payload.retry_attempt) ? payload.retry_attempt + 1 : 1,
      variables: variablesOf(payload.final_agent_variables, payload.output_agent_variables),
      transcript,
      receivedAt,
    },
  };
}

// ------------------------------------------------------------ reading a call

export const OUTCOMES = {
  interested: "Interested",
  callback: "Call back later",
  not_interested: "Not interested",
  talked: "Spoke, no clear answer",
  missed: "Did not connect",
};

/** One of the OUTCOMES keys, from whether the call connected and the agent's `interest_level`. */
export function outcomeOf(call) {
  if (!call?.connected) return "missed";
  const level = String(call.variables?.interest_level ?? "").toLowerCase().replace(/[\s-]+/g, "_");
  if (level.startsWith("not_") || level === "no") return "not_interested";
  if (/call_?back|later|maybe|follow/.test(level)) return "callback";
  if (/interested|yes|booked|qualified/.test(level)) return "interested";
  return "talked";
}

/** A variable's value as plain words, or "" when it says nothing. */
function tidy(value) {
  if (Array.isArray(value)) return value.map(tidy).filter(Boolean).join("; ");
  let words = String(value ?? "").trim();
  // Lists sometimes arrive written out as text: "['first', 'second']".
  const list = words.match(/^\[(.*)\]$/s);
  if (list) {
    words = list[1].split(/['"]\s*,\s*['"]/).map((s) => s.replace(/^['"\s]+|['"\s]+$/g, "")).filter(Boolean).join("; ");
  }
  return /^(unknown|none|null|n\/a|na|-)?$/i.test(words) ? "" : words;
}

export const summaryOf = (call) => tidy(call?.variables?.call_summary);

export const asksNotToBeCalled = (call) => /^(yes|true|1)$/i.test(String(call?.variables?.do_not_call ?? "").trim());

const READ_BY_NAME = new Set(["call_summary", "interest_level", "do_not_call"]);

/** Everything else the agent noted, as [label, words] pairs, empty ones left out. */
export function notesOf(call) {
  return Object.entries(call?.variables ?? {})
    .filter(([key]) => !READ_BY_NAME.has(key))
    .map(([key, value]) => {
      const label = key.replace(/_+/g, " ").trim();
      return [label.charAt(0).toUpperCase() + label.slice(1), tidy(value)];
    })
    .filter(([label, words]) => label && words);
}

/** The totals and the last seven days, for the top of the dashboard. */
export function summarise(calls, { now = Date.now(), timezone = "Asia/Kolkata" } = {}) {
  const counts = Object.fromEntries(Object.keys(OUTCOMES).map((k) => [k, 0]));
  let connected = 0;
  let talkSeconds = 0;
  for (const call of calls) {
    counts[outcomeOf(call)] += 1;
    if (call.connected) {
      connected += 1;
      talkSeconds += call.durationSeconds || 0;
    }
  }

  const dayKey = (ms) => new Intl.DateTimeFormat("en-CA", { timeZone: timezone }).format(new Date(ms));
  const dayName = (ms) => new Intl.DateTimeFormat("en-IN", { timeZone: timezone, weekday: "short" }).format(new Date(ms));
  const days = Array.from({ length: 7 }, (_, i) => {
    const ms = now - (6 - i) * 24 * 60 * 60 * 1000;
    return { key: dayKey(ms), label: dayName(ms), count: 0 };
  });
  const byKey = new Map(days.map((d) => [d.key, d]));
  for (const call of calls) {
    const day = byKey.get(dayKey(callTime(call)));
    if (day) day.count += 1;
  }
  return { total: calls.length, connected, talkSeconds, counts, days };
}

// ------------------------------------------------------------------ wording

export function formatPhone(number) {
  const n = String(number ?? "");
  const indian = n.match(/^\+91(\d{5})(\d{5})$/);
  return indian ? `+91 ${indian[1]} ${indian[2]}` : n || t("Number not shared");
}

export function formatDuration(seconds) {
  const s = Math.round(Number(seconds) || 0);
  if (s <= 0) return "";
  return s < 60 ? t("{s} sec", { s }) : t("{m} min {s} sec", { m: Math.floor(s / 60), s: String(s % 60).padStart(2, "0") });
}

export function formatTalkTime(seconds) {
  const minutes = Math.round((Number(seconds) || 0) / 60);
  return minutes < 60 ? t("{m} min", { m: minutes }) : t("{h} h {m} min", { h: Math.floor(minutes / 60), m: minutes % 60 });
}

/** "Today, 9:37 am", "Yesterday, 6:33 pm" or "21 Dec, 6:33 pm", in the business's own time zone and the reader's language. */
export function formatWhen(iso, { timezone = "Asia/Kolkata", now = Date.now() } = {}) {
  const ms = Date.parse(String(iso ?? ""));
  if (!Number.isFinite(ms)) return "";
  const day = (t) => new Intl.DateTimeFormat("en-CA", { timeZone: timezone }).format(new Date(t));
  const time = new Intl.DateTimeFormat("en-IN", { timeZone: timezone, hour: "numeric", minute: "2-digit", hour12: true }).format(new Date(ms));
  if (day(ms) === day(now)) return t("Today, {time}", { time });
  if (day(ms) === day(now - 24 * 60 * 60 * 1000)) return t("Yesterday, {time}", { time });
  const date = new Intl.DateTimeFormat("en-IN", { timeZone: timezone, day: "numeric", month: "short" }).format(new Date(ms));
  return `${dayWords(day(ms), date)}, ${time}`;
}

// ------------------------------------------------------------- example data

/**
 * Made-up calls for a dashboard that has none yet, so a new owner can see
 * what theirs will look like. Every screen that shows them says "Example".
 * The numbers are not real, and the AI's lines keep the product's rules: no
 * price is quoted and no time is confirmed.
 */
export function exampleCalls(now = Date.now()) {
  const at = (daysAgo, hour, minute) => {
    const d = new Date(now - daysAgo * 24 * 60 * 60 * 1000);
    d.setUTCHours(hour, minute, 0, 0);
    return new Date(Math.min(d.getTime(), now - 60 * 1000)).toISOString();
  };
  const call = (n, fields) => ({
    id: `example-${n}`, example: true, direction: "outgoing", agentId: "", campaignId: "", attempt: 1,
    leadNumber: `+91987650000${n}`, endedAt: null, notConnected: "", transcript: [], variables: {}, ...fields,
  });
  return [
    call(1, {
      startedAt: at(0, 4, 7), durationSeconds: 96, connected: true,
      variables: {
        call_summary: "Has tooth pain and wants to come in tomorrow evening. Asked whether Saturday is also possible.",
        interest_level: "interested", need: "Tooth pain", preferred_time: "Tomorrow evening", area: "Kukatpally", do_not_call: "no",
      },
      transcript: [
        { role: "ai", text: "నమస్తే! City Dental Clinic నుంచి కాల్ చేస్తున్నాను. నేను ఒక AI అసిస్టెంట్‌ని. ఇప్పుడు రెండు నిమిషాలు మాట్లాడవచ్చా?", english: "Hello! I am calling from City Dental Clinic. I am an AI assistant. Can we talk for two minutes now?" },
        { role: "lead", text: "చెప్పండి.", english: "Yes, tell me." },
        { role: "ai", text: "మీకు ఏ సమస్య ఉంది?", english: "What problem do you have?" },
        { role: "lead", text: "పంటి నొప్పి. రేపు సాయంత్రం రావచ్చా?", english: "Tooth pain. Can I come tomorrow evening?" },
        { role: "ai", text: "నోట్ చేసుకున్నాను. టైమ్‌ని క్లినిక్ వాళ్లు కాల్ చేసి కన్ఫర్మ్ చేస్తారు.", english: "I have noted it. The clinic will call you to confirm the time." },
        { role: "lead", text: "సరే, ధన్యవాదాలు.", english: "Okay, thank you." },
      ],
    }),
    call(2, {
      startedAt: at(0, 3, 20), durationSeconds: 41, connected: true,
      variables: { call_summary: "Busy at work. Asked to be called again after 6 pm today.", interest_level: "call_back", preferred_time: "Today after 6 pm" },
    }),
    call(3, { startedAt: at(1, 11, 45), durationSeconds: 0, connected: false, notConnected: "no_answer" }),
    call(4, {
      startedAt: at(1, 6, 2), durationSeconds: 58, connected: true,
      variables: { call_summary: "Asked about braces for a teenager and wants the clinic to call with details.", interest_level: "interested", need: "Braces", area: "Miyapur" },
    }),
    call(5, {
      startedAt: at(2, 9, 30), durationSeconds: 19, connected: true,
      variables: { call_summary: "Already found another clinic. Asked not to be called again.", interest_level: "not_interested", do_not_call: "yes" },
    }),
    call(6, {
      startedAt: at(4, 5, 15), durationSeconds: 33, connected: true,
      variables: { call_summary: "Picked up but the line was noisy. No clear answer.", interest_level: "unknown" },
    }),
  ];
}
