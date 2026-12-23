/**
 * Leads: the people a business is trying to win, and what has happened with
 * each of them.
 *
 * A lead belongs to one business (its workspace) and is found by its phone
 * number, so the same person never appears twice: adding, importing and an
 * AI call all land on the one lead that has that number.
 *
 * WHAT IS KEPT. The lead itself is small: who they are, where they came
 * from, what they want, which stage they are at, their follow-ups and the
 * latest call. Its history (notes, stage changes, calls, follow-ups done) is
 * kept beside it, newest first, and read only on the lead's own page.
 *
 * WHAT A CALL DOES. When the AI caller finishes a call, `recordCall` finds or
 * creates the lead for that number, writes the call into its history, moves
 * a new lead forward by how the call went, and leaves a follow-up for the
 * owner when the person was interested or asked to be called back. Someone
 * who asks not to be called is marked, and the pages stop offering to call
 * or message them.
 */
import crypto from "node:crypto";
import { toE164 } from "./phone.mjs";
import { createStore } from "./store.mjs";
import { outcomeOf, summaryOf, asksNotToBeCalled, formatPhone, OUTCOMES } from "./calls.mjs";
import { t, dayWords } from "./i18n.mjs";

/** The steps a lead moves through. `open` ones are still being worked on. */
export const STAGES = [
  { key: "new", label: "New", open: true, hint: "Just came in. Nobody has spoken to them yet." },
  { key: "contacted", label: "Contacted", open: true, hint: "Spoken to, or tried. No clear answer yet." },
  { key: "interested", label: "Interested", open: true, hint: "They want what you offer." },
  { key: "booked", label: "Booked", open: true, hint: "A visit, demo or appointment is fixed." },
  { key: "won", label: "Won", open: false, hint: "They became a customer." },
  { key: "lost", label: "Not interested", open: false, hint: "They said no, or went elsewhere." },
];
export const STAGE_KEYS = STAGES.map((s) => s.key);
export const stageOf = (key) => STAGES.find((s) => s.key === key) ?? STAGES[0];
export const isOpen = (lead) => stageOf(lead.stage).open;

/** Where leads usually come from. Any other words are accepted too. */
export const SOURCES = ["Website", "Facebook ad", "Instagram", "Google", "WhatsApp", "Phone call", "Walk-in", "Referral", "Other"];

/** More than a small business needs, and few enough that one page can always load them all. */
export const MAX_LEADS = 5000;
export const MAX_TASKS = 30;
const MAX_LOG = 200;

const clean = (value, max) => String(value ?? "").replace(/\s+/g, " ").trim().slice(0, max);
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const DATE = /^\d{4}-\d{2}-\d{2}$/;

/** A real calendar day written YYYY-MM-DD, or "". */
export function cleanDate(value) {
  const text = String(value ?? "").trim();
  if (!DATE.test(text)) return "";
  const ms = Date.parse(`${text}T00:00:00Z`);
  return Number.isFinite(ms) && new Date(ms).toISOString().slice(0, 10) === text ? text : "";
}

/** Today's date, as the business's own clock shows it. */
export function dayKey(timezone = "Asia/Kolkata", ms = Date.now()) {
  return new Intl.DateTimeFormat("en-CA", { timeZone: timezone }).format(new Date(ms));
}

/** The day `days` after a YYYY-MM-DD day. */
export function addDays(day, days) {
  return new Date(Date.parse(`${day}T00:00:00Z`) + days * 86400000).toISOString().slice(0, 10);
}

/** "₹12,500", grouped the Indian way. "" for nothing. */
export function formatRupees(amount) {
  const n = Math.round(Number(amount) || 0);
  return n > 0 ? `₹${new Intl.NumberFormat("en-IN").format(n)}` : "";
}

/** "Today", "Tomorrow", "Yesterday" or "24 Dec", in the reader's language. For showing, never for saving. */
export function formatDay(day, today) {
  if (!day) return "";
  if (day === today) return t("Today");
  if (day === addDays(today, 1)) return t("Tomorrow");
  if (day === addDays(today, -1)) return t("Yesterday");
  return dayWords(day, plainDay(day, today), day.slice(0, 4) !== String(today).slice(0, 4));
}

/** "24 Dec", with the year only when it is not this year. Never "Today", and always English: for words that are saved and read again later. */
function plainDay(day, today) {
  const sameYear = day.slice(0, 4) === String(today).slice(0, 4);
  return new Intl.DateTimeFormat("en-IN", { timeZone: "UTC", day: "numeric", month: "short", ...(sameYear ? {} : { year: "numeric" }) }).format(new Date(`${day}T00:00:00Z`));
}

/** What to call a lead on a page: their name, else their number. */
export const leadName = (lead) => lead?.name || (lead?.phone ? formatPhone(lead.phone) : t("No name"));

/** Up to ten short labels from "vip, braces ,  " or a list. */
export function cleanTags(value) {
  const parts = Array.isArray(value) ? value : String(value ?? "").split(/[,;\n]/);
  return [...new Set(parts.map((t) => clean(t, 30)).filter(Boolean))].slice(0, 10);
}

/**
 * Reads what a person typed (or a file row held) into a lead's fields.
 * Returns { fields } or { error } with a sentence to show, in the reader's language.
 */
export function leadFields(input) {
  const get = (key) => (typeof input?.get === "function" ? input.get(key) : input?.[key]);
  const name = clean(get("name"), 120);
  const rawPhone = clean(get("phone"), 40);
  const phone = rawPhone ? toE164(rawPhone) : "";
  if (rawPhone && !phone) return { error: t("That phone number doesn't look right. Use the full number, for example 98765 43210.") };
  if (!name && !phone) return { error: t("Enter a name or a phone number.") };
  const email = clean(get("email"), 254).toLowerCase();
  if (email && !EMAIL.test(email)) return { error: t("That email address doesn't look right.") };
  const rawValue = String(get("value") ?? "").replace(/[₹,\s]|rs\.?|inr|\/-/gi, "");
  if (rawValue && !/^\d{1,10}(\.\d+)?$/.test(rawValue)) return { error: t("Enter the value as a number of rupees, for example 15000.") };
  return {
    fields: {
      name, phone: phone || "", email,
      need: clean(get("need"), 300), area: clean(get("area"), 120), source: clean(get("source"), 60),
      value: rawValue ? Math.round(Number(rawValue)) : 0,
      tags: cleanTags(get("tags")),
      // The day they last asked about the business, when the person adding them knows it.
      ...(cleanDate(get("enquiredOn")) ? { enquiredOn: cleanDate(get("enquiredOn")) } : {}),
    },
  };
}

function newLead(fields, { via, now }) {
  return {
    id: crypto.randomBytes(9).toString("hex"),
    name: "", phone: "", email: "", need: "", area: "", source: "", value: 0, tags: [],
    // The day they last contacted the business themselves; "" when nobody has recorded it.
    enquiredOn: "",
    stage: "new", doNotCall: false, tasks: [], lastCall: null, callCount: 0, assignedTo: "",
    ...fields,
    createdVia: via, createdAt: now, updatedAt: now,
  };
}

const entry = (type, text, { by = "", at, ...more } = {}) => ({
  id: crypto.randomBytes(6).toString("hex"), type, text: String(text ?? "").slice(0, 2000), by, at: at ?? new Date().toISOString(), ...more,
});

const newTask = ({ title, due, now, callId }) => ({
  id: crypto.randomBytes(6).toString("hex"), title: clean(title, 160) || "Follow up", due, done: false, doneAt: null, createdAt: now,
  ...(callId ? { callId } : {}),
});

export const openTasks = (lead) => (lead.tasks ?? []).filter((t) => !t.done).sort((a, b) => a.due.localeCompare(b.due));
export const nextTask = (lead) => openTasks(lead)[0] ?? null;

/** Names a call's answers sometimes use for the person's own name, need and area. */
const NAME_KEYS = ["name", "customer_name", "lead_name", "caller_name", "full_name"];
const firstOf = (variables, keys) => {
  for (const key of keys) {
    const value = clean(Array.isArray(variables?.[key]) ? variables[key].join(", ") : variables?.[key], 300);
    if (value && !/^(unknown|none|null|n\/a|na|-)$/i.test(value)) return value;
  }
  return "";
};

export function createLeadService(store) {
  async function log(workspaceId, leadId, ...entries) {
    const existing = await store.getLeadLog(workspaceId, leadId);
    await store.saveLeadLog(workspaceId, leadId, [...entries.reverse(), ...existing].slice(0, MAX_LOG));
  }

  async function touch(workspaceId, lead, changes, now = new Date().toISOString()) {
    const saved = { ...lead, ...changes, updatedAt: now };
    await store.saveLead(workspaceId, saved);
    return saved;
  }

  const service = {
    list: (workspaceId) => store.listLeads(workspaceId),
    get: (workspaceId, id) => (id ? store.getLead(workspaceId, String(id)) : null),
    history: (workspaceId, id) => store.getLeadLog(workspaceId, id),

    /**
     * Adds a lead. { lead } when added, { duplicate } with the lead that
     * already has that number, or { error } with a sentence to show.
     */
    async create(workspaceId, input, { by = "", via = "manual", now = new Date().toISOString(), timezone = "Asia/Kolkata" } = {}) {
      const { fields, error } = leadFields(input);
      if (error) return { error };
      // Someone typed in by hand has usually just asked, so today is the starting point.
      if (!fields.enquiredOn && via !== "import") fields.enquiredOn = dayKey(timezone, Date.parse(now) || Date.now());
      if ((await store.listLeads(workspaceId)).length >= MAX_LEADS) {
        return { error: t("You have reached {n} leads, the most one account holds. Delete old leads to add new ones.", { n: MAX_LEADS }) };
      }
      const lead = newLead(fields, { via, now });
      if (lead.phone && !(await store.claimLeadPhone(workspaceId, lead.phone, lead.id))) {
        const existing = await store.getLead(workspaceId, await store.getLeadIdByPhone(workspaceId, lead.phone));
        if (existing) return { duplicate: existing };
        // The number pointed at a lead that is gone: take it over.
        await store.releaseLeadPhone(workspaceId, lead.phone);
        await store.claimLeadPhone(workspaceId, lead.phone, lead.id);
      }
      await store.saveLead(workspaceId, lead);
      return { lead };
    },

    /**
     * Someone filled in the business's enquiry form. A new number becomes a new
     * lead. A known number keeps its lead: the enquiry is written into its
     * history, its last-enquiry day becomes today, and it gets a follow-up for
     * today unless one is already waiting.
     * Returns { lead, again }, { error } with a sentence for the person who
     * filled the form, or { full } when the business can hold no more leads.
     *
     * `meta: true` is the same for a lead form on Facebook or Instagram
     * (lib/meta.mjs): it also keeps the email, area and day Meta gave, and
     * takes a lead whose form did not ask for a phone number.
     */
    async enquire(workspaceId, input, { source = "Enquiry form", meta = false, now = new Date().toISOString(), timezone = "Asia/Kolkata" } = {}) {
      const { fields, error } = leadFields(input);
      if (error) return { error };
      if (!fields.phone && !meta) return { error: "Enter your phone number, so they can reach you." };
      const said = fields.need ? `: ${fields.need}` : ".";
      const by = meta ? "Meta lead form" : source;
      const through = meta ? "your Facebook or Instagram form" : "your form";
      const wanted = { name: fields.name, phone: fields.phone, need: fields.need, source };
      if (meta) Object.assign(wanted, { email: fields.email, area: fields.area, enquiredOn: fields.enquiredOn ?? "" });
      const made = await service.create(workspaceId, wanted, { via: meta ? "meta" : "form", now, timezone });
      if (made.error) return { full: true };
      if (made.lead) {
        await log(workspaceId, made.lead.id, entry("note", `Sent an enquiry through ${through}${said}`, { by, at: now }));
        return { lead: made.lead, again: false };
      }
      const lead = made.duplicate;
      const today = dayKey(timezone, Date.parse(now) || Date.now());
      const entries = [entry("note", `Enquired again through ${through}${said}`, { by, at: now })];
      const changes = { enquiredOn: today, name: lead.name || fields.name, need: lead.need || fields.need };
      if (!openTasks(lead).length) {
        const task = newTask({ title: "Enquired again: contact them", due: today, now });
        changes.tasks = [task, ...(lead.tasks ?? [])].slice(0, MAX_TASKS);
        entries.push(entry("task", `Follow-up set for ${plainDay(today, now)}: ${task.title}`, { by, at: now }));
      }
      await log(workspaceId, lead.id, ...entries);
      return { lead: await touch(workspaceId, lead, changes, now), again: true };
    },

    /** Changes a lead's details. Same answers as `create`, plus { missing }. */
    async update(workspaceId, id, input, { by = "", now = new Date().toISOString() } = {}) {
      const lead = await service.get(workspaceId, id);
      if (!lead) return { missing: true };
      const { fields, error } = leadFields(input);
      if (error) return { error };
      if (fields.phone !== lead.phone) {
        if (fields.phone && !(await store.claimLeadPhone(workspaceId, fields.phone, lead.id))) {
          const existing = await store.getLead(workspaceId, await store.getLeadIdByPhone(workspaceId, fields.phone));
          if (existing) return { duplicate: existing };
          await store.releaseLeadPhone(workspaceId, fields.phone);
          await store.claimLeadPhone(workspaceId, fields.phone, lead.id);
        }
        if (lead.phone) await store.releaseLeadPhone(workspaceId, lead.phone);
      }
      const get = (key) => (typeof input?.get === "function" ? input.get(key) : input?.[key]);
      const doNotCall = get("doNotCall") === undefined || get("doNotCall") === null ? lead.doNotCall : /^(on|yes|true|1)$/i.test(String(get("doNotCall")));
      const saved = await touch(workspaceId, lead, { ...fields, enquiredOn: fields.enquiredOn ?? lead.enquiredOn ?? "", doNotCall }, now);
      if (doNotCall !== lead.doNotCall) {
        await log(workspaceId, lead.id, entry("dnc", doNotCall ? "Marked: do not call" : "Do not call removed", { by, at: now }));
      }
      return { lead: saved };
    },

    async setStage(workspaceId, id, stage, { by = "", now = new Date().toISOString() } = {}) {
      const lead = await service.get(workspaceId, id);
      if (!lead || !STAGE_KEYS.includes(stage)) return null;
      if (lead.stage === stage) return lead;
      const saved = await touch(workspaceId, lead, { stage }, now);
      await log(workspaceId, lead.id, entry("stage", `Moved to ${stageOf(stage).label}`, { by, at: now, from: lead.stage, to: stage }));
      return saved;
    },

    async addNote(workspaceId, id, text, { by = "", now = new Date().toISOString() } = {}) {
      const lead = await service.get(workspaceId, id);
      const note = String(text ?? "").trim().slice(0, 2000);
      if (!lead || !note) return null;
      await log(workspaceId, lead.id, entry("note", note, { by, at: now }));
      return touch(workspaceId, lead, {}, now);
    },

    /** Adds a follow-up for a day. Null when the lead or the day is not valid. */
    async addTask(workspaceId, id, { title, due }, { by = "", now = new Date().toISOString() } = {}) {
      const lead = await service.get(workspaceId, id);
      const day = cleanDate(due);
      if (!lead || !day) return null;
      const task = newTask({ title, due: day, now });
      // Done follow-ups are dropped first when the list is full; they stay in the history.
      const kept = [...(lead.tasks ?? []).filter((t) => !t.done), ...(lead.tasks ?? []).filter((t) => t.done)].slice(0, MAX_TASKS - 1);
      await log(workspaceId, lead.id, entry("task", `Follow-up set for ${plainDay(day, now)}: ${task.title}`, { by, at: now }));
      return touch(workspaceId, lead, { tasks: [task, ...kept] }, now);
    },

    async completeTask(workspaceId, id, taskId, { by = "", now = new Date().toISOString() } = {}) {
      const lead = await service.get(workspaceId, id);
      const task = lead?.tasks?.find((t) => t.id === taskId && !t.done);
      if (!task) return null;
      await log(workspaceId, lead.id, entry("task_done", `Done: ${task.title}`, { by, at: now }));
      return touch(workspaceId, lead, { tasks: lead.tasks.map((t) => (t.id === taskId ? { ...t, done: true, doneAt: now } : t)) }, now);
    },

    async remove(workspaceId, id) {
      const lead = await service.get(workspaceId, id);
      if (!lead) return false;
      if (lead.phone && (await store.getLeadIdByPhone(workspaceId, lead.phone)) === lead.id) await store.releaseLeadPhone(workspaceId, lead.phone);
      await store.deleteLead(workspaceId, lead.id);
      return true;
    },

    /**
     * Adds many leads from rows already read from a file (lib/leadImport.mjs).
     * A row whose number is already a lead is left alone and counted.
     */
    async importRows(workspaceId, rows, { source = "", now = new Date().toISOString() } = {}) {
      const existing = await store.listLeads(workspaceId);
      const taken = new Set(existing.map((l) => l.phone).filter(Boolean));
      const room = Math.max(0, MAX_LEADS - existing.length);
      const fresh = [];
      let already = 0;
      for (const row of rows) {
        if (row.phone && taken.has(row.phone)) { already += 1; continue; }
        if (fresh.length >= room) continue;
        if (row.phone) taken.add(row.phone);
        fresh.push(newLead({ ...row, source: row.source || source }, { via: "import", now }));
      }
      if (fresh.length) await store.saveLeads(workspaceId, fresh);
      return { added: fresh.length, already, noRoom: rows.length - already - fresh.length };
    },

    /**
     * Writes one finished call onto the lead with that number, creating the
     * lead when the number is new. The same call delivered twice changes
     * nothing the second time. `followUps: false` (used when old calls are
     * read in) leaves no follow-up behind.
     */
    async recordCall(workspaceId, call, { timezone = "Asia/Kolkata", followUps = true } = {}) {
      const phone = /^\+[1-9]\d{7,14}$/.test(call?.leadNumber ?? "") ? call.leadNumber : "";
      if (!phone) return null;
      const at = call.startedAt ?? call.receivedAt ?? new Date().toISOString();

      let lead = await store.getLead(workspaceId, (await store.getLeadIdByPhone(workspaceId, phone)) ?? "");
      if (!lead) {
        if ((await store.listLeads(workspaceId)).length >= MAX_LEADS) return null;
        lead = newLead({ phone, source: call.direction === "incoming" ? "Incoming call" : "AI call" }, { via: "call", now: at });
        if (!(await store.claimLeadPhone(workspaceId, phone, lead.id))) {
          // Another delivery made the lead a moment ago.
          lead = (await store.getLead(workspaceId, await store.getLeadIdByPhone(workspaceId, phone))) ?? lead;
        }
      }

      const history = await store.getLeadLog(workspaceId, lead.id);
      const seen = history.some((e) => e.callId === call.id);
      const outcome = outcomeOf(call);
      const summary = summaryOf(call);
      const dnc = asksNotToBeCalled(call);
      const callEntry = entry("call", summary || (call.connected ? "" : "The call did not connect."), {
        by: "AI caller", at, callId: call.id, outcome, direction: call.direction, durationSeconds: call.durationSeconds || 0,
      });
      const extra = [];
      const changes = {};

      if (!lead.name) changes.name = firstOf(call.variables, NAME_KEYS).slice(0, 120);
      if (!lead.need) changes.need = firstOf(call.variables, ["need", "requirement", "interest", "service"]);
      if (!lead.area) changes.area = firstOf(call.variables, ["area", "location", "city"]).slice(0, 120);
      const newest = !lead.lastCall || at >= lead.lastCall.at;
      // When they rang the business themselves, that is a fresh enquiry.
      const callDay = dayKey(timezone, Date.parse(at) || Date.now());
      if (call.direction === "incoming" && callDay > (lead.enquiredOn ?? "")) changes.enquiredOn = callDay;
      if (newest) changes.lastCall = { id: call.id, at, outcome, summary: summary.slice(0, 300) };
      if (!seen) changes.callCount = (lead.callCount || 0) + 1;

      if (!seen && newest) {
        // A call moves only a lead nobody has moved further by hand.
        const early = lead.stage === "new" || lead.stage === "contacted";
        const to = outcome === "interested" && early ? "interested"
          : outcome === "not_interested" && early ? "lost"
          : (outcome === "callback" || outcome === "talked") && lead.stage === "new" ? "contacted"
          : lead.stage;
        if (to !== lead.stage) {
          changes.stage = to;
          extra.push(entry("stage", `Moved to ${stageOf(to).label} after the call`, { by: "AI caller", at, from: lead.stage, to }));
        }
        if (dnc && !lead.doNotCall) {
          changes.doNotCall = true;
          extra.push(entry("dnc", "Asked not to be called", { by: "AI caller", at }));
        }
        const wantsFollowUp = followUps && !dnc && (outcome === "interested" || outcome === "callback");
        if (wantsFollowUp && !(lead.tasks ?? []).some((t) => t.callId === call.id)) {
          const when = firstOf(call.variables, ["preferred_time", "callback_time", "call_back_time"]).slice(0, 80);
          const title = outcome === "interested" ? "Call them: interested on the AI call" : "Call back, as they asked";
          const task = newTask({ title: when ? `${title} (${when})` : title, due: dayKey(timezone, Date.parse(at) || Date.now()), now: at, callId: call.id });
          changes.tasks = [task, ...(lead.tasks ?? [])].slice(0, MAX_TASKS);
        }
      }

      const saved = await touch(workspaceId, lead, changes, newest ? at : lead.updatedAt);
      const rest = seen ? history.map((e) => (e.callId === call.id ? { ...callEntry, id: e.id } : e)) : [...extra.reverse(), callEntry, ...history];
      await store.saveLeadLog(workspaceId, lead.id, rest.slice(0, MAX_LOG));
      return saved;
    },
  };
  return service;
}

// ------------------------------------------------------------ reading leads

const byUpdated = (a, b) => String(b.updatedAt).localeCompare(String(a.updatedAt));

/** The leads a search and the filter chips leave, newest change first. */
export function filterLeads(leads, { q = "", stage = "", source = "", view = "", today = dayKey(), userId = "" } = {}) {
  const words = clean(q, 80).toLowerCase();
  const digits = words.replace(/\D/g, "");
  return leads
    .filter((lead) => {
      if (stage && lead.stage !== stage) return false;
      if (source && lead.source !== source) return false;
      if (view === "open" && !isOpen(lead)) return false;
      if (view === "due" && !openTasks(lead).some((t) => t.due <= today)) return false;
      if (view === "nonext" && !(isOpen(lead) && !nextTask(lead) && !lead.doNotCall)) return false;
      if (view === "dnc" && !lead.doNotCall) return false;
      if (view === "mine" && lead.assignedTo !== userId) return false;
      if (!words) return true;
      const haystack = [lead.name, lead.email, lead.need, lead.area, lead.source, ...(lead.tags ?? [])].join(" ").toLowerCase();
      return haystack.includes(words) || (digits.length >= 3 && String(lead.phone).replace(/\D/g, "").includes(digits));
    })
    .sort(byUpdated);
}

/** Every open follow-up, split by when it is due. */
export function followUpsOf(leads, today = dayKey()) {
  const groups = { overdue: [], today: [], upcoming: [] };
  for (const lead of leads) {
    for (const task of openTasks(lead)) {
      groups[task.due < today ? "overdue" : task.due === today ? "today" : "upcoming"].push({ lead, task });
    }
  }
  for (const list of Object.values(groups)) list.sort((a, b) => a.task.due.localeCompare(b.task.due) || byUpdated(a.lead, b.lead));
  return groups;
}

/** New leads nobody has contacted and nobody has planned a day for, newest first. */
export function freshLeads(leads) {
  return leads.filter((l) => l.stage === "new" && !l.doNotCall && !openTasks(l).length)
    .sort((a, b) => String(b.createdAt).localeCompare(String(a.createdAt)));
}

/** The board: each stage with its leads, how many, and what they are worth. */
export function pipelineOf(leads) {
  return STAGES.map((stage) => {
    const inStage = leads.filter((l) => l.stage === stage.key).sort(byUpdated);
    return { ...stage, leads: inStage, count: inStage.length, value: inStage.reduce((sum, l) => sum + (l.value || 0), 0) };
  });
}

/** The numbers on the reports page. Everything is counted from the business's own leads. */
export function reportOf(leads, { now = Date.now(), timezone = "Asia/Kolkata" } = {}) {
  const today = dayKey(timezone, now);
  const stages = pipelineOf(leads).map(({ leads: _leads, ...stage }) => stage);
  const count = (key) => stages.find((s) => s.key === key).count;
  const open = leads.filter(isOpen);
  const closed = count("won") + count("lost");

  const sources = new Map();
  for (const lead of leads) {
    const key = lead.source || "Not set";
    const row = sources.get(key) ?? { source: key, count: 0, won: 0 };
    row.count += 1;
    if (lead.stage === "won") row.won += 1;
    sources.set(key, row);
  }

  const days = Array.from({ length: 14 }, (_, i) => {
    const key = addDays(today, i - 13);
    return { key, label: formatDay(key, today), count: 0 };
  });
  const byDay = new Map(days.map((d) => [d.key, d]));
  for (const lead of leads) {
    const day = byDay.get(dayKey(timezone, Date.parse(lead.createdAt) || 0));
    if (day) day.count += 1;
  }

  const due = followUpsOf(leads, today);
  return {
    total: leads.length, open: open.length, stages,
    won: count("won"), lost: count("lost"),
    // Of the leads that have an answer, how many said yes. Null until one has.
    winRate: closed ? Math.round((count("won") / closed) * 100) : null,
    openValue: open.reduce((sum, l) => sum + (l.value || 0), 0),
    wonValue: leads.filter((l) => l.stage === "won").reduce((sum, l) => sum + (l.value || 0), 0),
    sources: [...sources.values()].sort((a, b) => b.count - a.count).slice(0, 8),
    days, addedInDays: days.reduce((sum, d) => sum + d.count, 0),
    overdue: due.overdue.length, dueToday: due.today.length,
    noNextStep: open.filter((l) => !nextTask(l) && !l.doNotCall).length,
    doNotCall: leads.filter((l) => l.doNotCall).length,
  };
}

export { OUTCOMES };

/**
 * Reads calls that arrived before leads existed onto leads, once. It works
 * in memory and writes the result in a few large writes, so a long call
 * list does not mean hundreds of trips to the database.
 */
export async function readOldCalls(store, workspace, calls) {
  if (!calls.length) return 0;
  const scratch = createStore(null);
  const existing = await store.listLeads(workspace.id);
  await scratch.saveLeads(workspace.id, existing);
  const numbers = new Set(calls.map((c) => c.leadNumber));
  for (const lead of existing.filter((l) => numbers.has(l.phone))) {
    await scratch.saveLeadLog(workspace.id, lead.id, await store.getLeadLog(workspace.id, lead.id));
  }
  const service = createLeadService(scratch);
  const touched = new Set();
  const oldestFirst = [...calls].sort((a, b) => String(a.startedAt ?? a.receivedAt).localeCompare(String(b.startedAt ?? b.receivedAt)));
  for (const call of oldestFirst) {
    const lead = await service.recordCall(workspace.id, call, { timezone: workspace.timezone, followUps: false });
    if (lead) touched.add(lead.id);
  }
  if (!touched.size) return 0;
  const leads = (await scratch.listLeads(workspace.id)).filter((l) => touched.has(l.id));
  const logs = {};
  for (const lead of leads) logs[lead.id] = await scratch.getLeadLog(workspace.id, lead.id);
  await store.saveLeads(workspace.id, leads);
  await store.saveLeadLogs(workspace.id, logs);
  return leads.length;
}
