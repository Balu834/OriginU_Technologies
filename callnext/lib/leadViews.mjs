/**
 * The lead pages: the list, adding a lead, and one lead with its history.
 * The board, follow-ups, import and reports are in lib/crmViews.mjs and use
 * the pieces exported from here.
 *
 * Everything a person typed, a file held or a call said is escaped before it
 * reaches a page. Nobody who asked not to be called is given a Call or
 * WhatsApp button.
 *
 * The words are written here in English and shown through t() in the
 * reader's language (lib/i18n.mjs). A lead's history is saved in English;
 * its automatic lines are put into the reader's language as they are shown.
 */
import { escapeHtml } from "./html.mjs";
import { appPage } from "./appShell.mjs";
import { topBar, footer, DASH_STYLES, pill } from "./dashboardViews.mjs";
import { formatPhone, formatWhen, formatDuration, OUTCOMES } from "./calls.mjs";
import { STAGES, SOURCES, stageOf, isOpen, leadName, nextTask, openTasks, formatRupees, formatDay, addDays } from "./leads.mjs";
import { t, tn, lang, savedDayWords } from "./i18n.mjs";

const e = escapeHtml;

export const LEAD_STYLES = `
  :root { --s-new:#a892dc; --s-contacted:#7f6fb8; --s-interested:#8a1fc4; --s-booked:#cf3f9d; --s-won:#5b1287; --s-lost:#9aa3c0; }
  @media (prefers-color-scheme: dark) {
    :root { --s-new:#b9a8e6; --s-contacted:#8f80c8; --s-interested:#cf8cff; --s-booked:#f08bd0; --s-won:#e7b8ff; --s-lost:#6b7396; }
  }
  [hidden] { display:none !important; }
  .body > * { min-width:0; }
  .head-row { display:flex; gap:16px 24px; justify-content:space-between; align-items:flex-end; flex-wrap:wrap; }
  .head-acts { display:flex; gap:10px; flex-wrap:wrap; }
  .stage .note { margin:18px 0 0; color:var(--ink); max-width:640px; }
  a.chip { display:inline-flex; align-items:center; text-decoration:none; }
  .chip[aria-current="true"] { background:var(--accent); border-color:var(--accent); color:var(--accent-ink); }
  .chip-sep { width:1px; align-self:stretch; background:var(--line); margin:0 4px; }

  .field select, .field textarea { width:100%; min-height:48px; padding:12px 14px; border-radius:12px; border:1px solid var(--line);
                 background:var(--card); color:var(--ink); font:500 16px/1.4 var(--sans); }
  .field textarea { min-height:96px; resize:vertical; }
  .field select:focus, .field textarea:focus { outline:none; border-color:var(--accent); box-shadow:0 0 0 4px color-mix(in srgb, var(--accent) 18%, transparent); }
  .two { display:grid; grid-template-columns:minmax(0,1fr) minmax(0,1fr); gap:0 16px; }
  .check { display:flex; gap:10px; align-items:flex-start; font-size:15px; margin:4px 0 16px; }
  .check input { width:20px; height:20px; margin-top:2px; accent-color:var(--accent); flex:none; }
  details.more { margin:4px 0 18px; border:1px solid var(--line); border-radius:12px; padding:0 14px; background:var(--wash); }
  details.more > summary { cursor:pointer; padding:12px 0; font-weight:650; font-size:15px; }
  details.more[open] > summary { margin-bottom:6px; }

  .search { display:flex; gap:10px; flex-wrap:wrap; margin-top:14px; }
  .search input[type="search"] { flex:1 1 220px; min-height:44px; padding:0 14px; border-radius:12px; border:1px solid var(--line);
                 background:var(--card); color:var(--ink); font:500 16px/1.2 var(--sans); }
  .search select { min-height:44px; padding:0 12px; border-radius:12px; border:1px solid var(--line); background:var(--card); color:var(--ink); font:500 15px/1.2 var(--sans); }

  .lrows { margin:10px -22px -22px; }
  .lrow { display:grid; grid-template-columns:minmax(0,1.5fr) 150px minmax(0,1fr) 96px auto; gap:14px; align-items:center;
          padding:12px 22px; border-top:1px solid var(--line); }
  .lrow:hover { background:var(--wash); }
  .lrow:last-child { border-radius:0 0 var(--radius) var(--radius); }
  .lmain { min-width:0; color:inherit; text-decoration:none; }
  .lmain b { display:block; font-weight:650; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
  .lmain small { display:block; color:var(--muted); font-size:14px; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
  .lnext { font-size:14px; min-width:0; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
  .lnext.none { color:var(--muted); }
  .late { color:var(--o-callback); font-weight:700; }
  .lval { text-align:right; font-weight:650; font-variant-numeric:tabular-nums; font-size:14.5px; }
  .lacts { display:flex; gap:8px; justify-content:flex-end; min-width:88px; }
  .ibtn { display:inline-grid; place-items:center; width:40px; height:40px; border-radius:12px; border:1px solid var(--line);
          background:var(--card); color:var(--accent); }
  .ibtn:hover { border-color:var(--accent); }
  .ibtn svg { width:19px; height:19px; }
  .ibtn.wa { background:#25d366; border-color:#25d366; color:#03170c; }
  .pager { display:flex; gap:12px; align-items:center; justify-content:center; padding:18px 0 4px; font-size:14.5px; color:var(--muted); }

  .start { display:grid; grid-template-columns:repeat(3,minmax(0,1fr)); gap:16px; margin-top:16px; }
  .start > div { padding:18px; border-radius:14px; border:1px solid var(--line); background:var(--wash); display:grid; gap:8px; align-content:start; }
  .start b { font-family:var(--display); font-size:16.5px; }
  .start p { color:var(--muted); font-size:14.5px; }
  .start .btn { justify-self:start; margin-top:6px; }

  .form-card { max-width:640px; padding:26px; }
  .steps-row { display:flex; gap:8px; flex-wrap:wrap; margin-top:18px; }
  .steps-row form { margin:0; }
  .step { min-height:40px; padding:0 14px; border-radius:999px; border:1px solid var(--night-line); background:rgba(255,255,255,.07);
          color:var(--night-ink); font:600 14px/1 var(--sans); cursor:pointer; display:inline-flex; align-items:center; gap:8px; }
  .step i { width:9px; height:9px; border-radius:50%; background:var(--c); }
  .step:hover { background:rgba(255,255,255,.14); }
  .step[aria-pressed="true"] { background:#fff; color:#1a0429; border-color:#fff; }
  .grid-lead { display:grid; grid-template-columns:minmax(0,1.35fr) minmax(0,1fr); gap:20px; align-items:start; }
  .todo { list-style:none; margin:12px 0 0; padding:0; display:grid; gap:10px; }
  .todo li { display:grid; grid-template-columns:minmax(0,1fr) auto; gap:12px; align-items:center; padding:12px 14px; border-radius:12px;
             border:1px solid var(--line); background:var(--wash); }
  .todo form { margin:0; }
  .todo b { display:block; font-weight:650; overflow-wrap:anywhere; }
  .todo small { color:var(--muted); font-size:14px; }
  .quick { display:flex; gap:8px; flex-wrap:wrap; margin:-6px 0 14px; }
  .quick button { min-height:34px; padding:0 12px; border-radius:999px; border:1px solid var(--line); background:var(--card); color:var(--ink);
                  font:600 13.5px/1 var(--sans); cursor:pointer; }
  .quick button:hover { border-color:var(--accent); color:var(--accent); }
  .inline-form { margin-top:16px; padding-top:16px; border-top:1px solid var(--line); }
  .timeline { list-style:none; margin:16px 0 0; padding:0; display:grid; gap:0; }
  .timeline li { position:relative; padding:0 0 18px 26px; }
  .timeline li::before { content:""; position:absolute; left:5px; top:7px; width:10px; height:10px; border-radius:50%; background:var(--c, var(--line)); }
  .timeline li::after { content:""; position:absolute; left:9.5px; top:20px; bottom:0; width:1px; background:var(--line); }
  .timeline li:last-child { padding-bottom:0; }
  .timeline li:last-child::after { display:none; }
  .timeline .when { font-size:13px; color:var(--muted); }
  .timeline p { overflow-wrap:anywhere; white-space:pre-line; }
  .timeline .said { margin-top:4px; padding:10px 12px; border-radius:12px; background:var(--wash); border:1px solid var(--line); }
  .timeline .said a { font-size:14px; font-weight:650; }
  .danger { margin-top:18px; font-size:14.5px; }
  .danger summary { cursor:pointer; color:var(--muted); }
  .danger p { margin:10px 0; color:var(--muted); }
  .tags { display:flex; gap:6px; flex-wrap:wrap; }
  .tags span { padding:2px 9px; border-radius:999px; background:var(--accent-soft); color:var(--accent); font-size:12.5px; font-weight:650; }

  @media (max-width: 980px) {
    .grid-lead { grid-template-columns:minmax(0,1fr); }
    .start { grid-template-columns:minmax(0,1fr); }
  }
  @media (max-width: 760px) {
    /* One line of chips that slides sideways, so the leads start higher on a phone. */
    .panel > .chips { flex-wrap:nowrap; overflow-x:auto; margin-inline:-22px; padding-inline:22px; scrollbar-width:none; }
    .panel > .chips::-webkit-scrollbar { display:none; }
    .panel > .chips .chip { flex:none; }
    .lrow { grid-template-columns:minmax(0,1fr) auto; gap:8px 12px; padding:14px 22px; }
    .lrow .lstage { justify-self:end; }
    .lrow .lnext { grid-column:1; }
    .lrow .lval { grid-column:2; }
    .lrow .lacts { grid-column:1 / -1; justify-content:flex-start; }
    .ibtn { width:46px; height:44px; }
    .two { grid-template-columns:minmax(0,1fr); }
    .form-card { padding:20px; }
  }
`;

/** Small behaviours shared by the lead pages. Each one is an extra: every form works without it. */
export const LEAD_SCRIPT = String.raw`(function(){
document.querySelectorAll('select[data-auto]').forEach(function(s){
  s.addEventListener('change',function(){ if(s.form) s.form.submit(); });
  var b=s.form&&s.form.querySelector('[data-auto-hide]'); if(b) b.hidden=true;
});
document.querySelectorAll('[data-day]').forEach(function(b){
  b.addEventListener('click',function(){
    var input=b.closest('form').querySelector('input[type="date"]'); if(!input) return;
    input.value=b.getAttribute('data-day');
  });
});
})();`;

const MESSAGES = {
  added: "Lead added.", saved: "Changes saved.", moved: "Stage changed.", noted: "Note added.", followup: "Follow-up set.",
  done: "Marked as done.", deleted: "Lead deleted.", problem: "That did not work. Check what you entered and try again.",
  formon: "Your enquiry form is on.", formoff: "Your enquiry form is off. The link shows nothing now.",
  formlang: "Saved. Your form now opens in that language.",
  invited: "Invite link made. Send it to one person.", uninvited: "Invite link cancelled. It no longer works.",
  removed: "Removed. They can no longer see your leads and calls.",
  teamfull: "You have the most staff logins one business can have. Remove one to add another.",
  owneronly: "Only the owner can do that.",
  metaon: "Connected. New leads from this Page now arrive here by themselves.",
  metaoff: "Disconnected. Leads from Facebook and Instagram no longer arrive by themselves.",
  metacancel: "You stopped on Facebook before finishing. Nothing was connected.",
  metaexpired: "That took too long. Press Continue with Facebook again.",
  metafailed: "Facebook did not let us in. Please try again.",
  metanopages: "Facebook did not show us any Page. Log in as an admin of the Page, and tick the Page on Facebook's screen.",
  metarefused: "Facebook would not send us that Page's leads. You need full control of the Page. Try again, or ask the Page's admin.",
  metataken: "That Page is already connected to another CallNext account. Disconnect it there first.",
};
const PROBLEMS = ["problem", "teamfull", "owneronly", "metacancel", "metaexpired", "metafailed", "metanopages", "metarefused", "metataken"];
export const flash = (key) => (MESSAGES[key]
  ? `<p class="note ${PROBLEMS.includes(key) ? "note-error" : "note-ok"}" role="status">${t(MESSAGES[key])}</p>` : "");

export const stagePill = (key) => `<span class="pill" style="--c:var(--s-${stageOf(key).key})"><i></i>${e(t(stageOf(key).label))}</span>`;

const PHONE_ICON = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 4h3l2 5-2.5 1.5a11 11 0 0 0 6 6L15 14l5 2v3a1 1 0 0 1-1 1A15 15 0 0 1 4 5a1 1 0 0 1 1-1z"/></svg>`;
const CHAT_ICON = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 20l1.3-4A8 8 0 1 1 8.5 19z"/></svg>`;

function hello(lead, workspace) {
  const name = lead.name ? String(lead.name).split(" ")[0] : "";
  return name ? t("Hi {name}, this is {business}.", { name, business: workspace.name }) : t("Hi, this is {business}.", { business: workspace.name });
}

/** A WhatsApp chat with the lead, with `text` (or a greeting) already typed. The owner reads it and presses send. */
export function whatsappLink(lead, workspace, text = hello(lead, workspace)) {
  return `https://wa.me/${lead.phone.slice(1)}?text=${encodeURIComponent(text)}`;
}

/**
 * Three ready messages for the lead's page, in the language the owner reads,
 * so they know what they are sending. They use only the lead's first name:
 * the other fields are the owner's own notes.
 */
export function quickMessages(lead, workspace) {
  return [
    [t("First hello"), `${hello(lead, workspace)} ${t("Thank you for your enquiry. When is a good time to talk?")}`],
    [t("Follow up"), `${hello(lead, workspace)} ${t("I am following up on your enquiry. Shall I call you today?")}`],
    [t("After a missed call"), `${hello(lead, workspace)} ${t("I tried calling you just now. Please tell me a good time to call back.")}`],
  ];
}

/** May this lead be rung or messaged from our pages? */
export const reachable = (lead) => Boolean(lead.phone) && !lead.doNotCall;

/** The two small round buttons on a row. Nothing for someone who asked not to be called. */
export function quickButtons(lead, workspace) {
  if (!reachable(lead)) return "";
  const name = e(leadName(lead));
  return `<a class="ibtn" href="tel:${lead.phone}" aria-label="${t("Call {name}", { name })}">${PHONE_ICON}</a><a class="ibtn wa" href="${e(whatsappLink(lead, workspace))}" aria-label="${t("WhatsApp {name}", { name })}">${CHAT_ICON}</a>`;
}

// ------------------------------------------- saved words, in the reader's language

/** The follow-up titles we write ourselves. A title a person typed is shown as typed. */
const OUR_TITLES = ["Follow up", "Enquired again: contact them", "Call them: interested on the AI call", "Call back, as they asked"];

/** A follow-up's title. Ours may end with the time the person asked for, "(after 6 pm)", which stays as it was said. */
export function shownTitle(title) {
  const [, words, asked = ""] = /^(.*?)( \(.+\))?$/s.exec(String(title ?? ""));
  return OUR_TITLES.includes(words) ? `${t(words)}${asked}` : title;
}

/** The sources, names and history lines we write ourselves. Only these are translated: what a person typed stays as typed. */
const OUR_SOURCES = ["Enquiry form", "Meta lead form", "Incoming call", "AI call", "Not set"];
const OUR_NAMES = ["AI caller", "Enquiry form", "Meta lead form"];
const OUR_LINES = ["Marked: do not call", "Do not call removed", "Asked not to be called", "The call did not connect."];

/** A lead's source: ours ("Enquiry form", "AI call") in the reader's language, a person's own as typed. */
export const shownSource = (source) => (OUR_SOURCES.includes(source) ? t(source) : source);

/** One line of a lead's history. The lines we write are saved in English and shown in the reader's language. */
function shownHistory(item) {
  const text = String(item.text ?? "");
  let found;
  if (item.type === "stage" && item.to) {
    const stage = t(stageOf(item.to).label);
    return text.endsWith(" after the call") ? t("Moved to {stage} after the call", { stage }) : t("Moved to {stage}", { stage });
  }
  if ((item.type === "dnc" || item.type === "call") && OUR_LINES.includes(text)) return t(text);
  if (item.type === "task" && (found = /^Follow-up set for (\d{1,2} [A-Za-z.]+(?: \d{4})?): (.*)$/s.exec(text))) {
    return t("Follow-up set for {day}: {title}", { day: savedDayWords(found[1]), title: shownTitle(found[2]) });
  }
  if (item.type === "task_done" && (found = /^Done: (.*)$/s.exec(text))) return t("Done: {title}", { title: shownTitle(found[1]) });
  if (item.type === "note" && item.by === "Enquiry form") {
    if (text === "Sent an enquiry through your form.") return t("Sent an enquiry through your form.");
    if (text === "Enquired again through your form.") return t("Enquired again through your form.");
    if ((found = /^Sent an enquiry through your form: (.*)$/s.exec(text))) return t("Sent an enquiry through your form: {need}", { need: found[1] });
    if ((found = /^Enquired again through your form: (.*)$/s.exec(text))) return t("Enquired again through your form: {need}", { need: found[1] });
  }
  if (item.type === "note" && item.by === "Meta lead form") {
    if (text === "Sent an enquiry through your Facebook or Instagram form.") return t("Sent an enquiry through your Facebook or Instagram form.");
    if (text === "Enquired again through your Facebook or Instagram form.") return t("Enquired again through your Facebook or Instagram form.");
    if ((found = /^Sent an enquiry through your Facebook or Instagram form: (.*)$/s.exec(text))) return t("Sent an enquiry through your Facebook or Instagram form: {need}", { need: found[1] });
    if ((found = /^Enquired again through your Facebook or Instagram form: (.*)$/s.exec(text))) return t("Enquired again through your Facebook or Instagram form: {need}", { need: found[1] });
  }
  return text;
}

/** What comes next for a lead, in a few words. */
export function nextStepHtml(lead, today) {
  if (lead.doNotCall) return `<span class="dnc">${t("Do not call")}</span>`;
  const task = nextTask(lead);
  if (task) return `<span class="${task.due < today ? "late" : ""}">${e(formatDay(task.due, today))}</span> · ${e(shownTitle(task.title))}`;
  return isOpen(lead) ? t("No next step") : "";
}

/** True for what `nextStepHtml` says when an open lead has nothing planned. */
export const isNoNextStep = (html) => html === t("No next step");

export function crmPage({ workspace, active, title, head, body, helpUrl = "", styles = "", script = "" }) {
  return appPage({
    title,
    lang: lang(),
    styles: DASH_STYLES + LEAD_STYLES + styles,
    script: LEAD_SCRIPT + script,
    body: `${topBar(workspace, active)}
<section class="stage night"><div class="wrap">${head}</div></section>
<main class="wrap body">${body}</main>
${footer(helpUrl)}`,
  });
}

// ------------------------------------------------------------------ the list

const queryOf = (filters, changes) => {
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries({ ...filters, ...changes })) if (value) params.set(key, value);
  const text = params.toString();
  return text ? `/leads?${text}` : "/leads";
};

function leadRow(lead, workspace, today) {
  const sub = [lead.name && lead.phone ? formatPhone(lead.phone) : "", lead.need || lead.lastCall?.summary || lead.area].filter(Boolean).join(" · ");
  const next = nextStepHtml(lead, today);
  return `<div class="lrow">
      <a class="lmain" href="/lead?id=${lead.id}"><b>${e(leadName(lead))}</b><small>${e(sub || shownSource(lead.source) || t("No details yet"))}</small></a>
      <span class="lstage">${stagePill(lead.stage)}</span>
      <span class="lnext${isNoNextStep(next) ? " none" : ""}">${next}</span>
      <span class="lval">${e(formatRupees(lead.value))}</span>
      <span class="lacts">${quickButtons(lead, workspace)}</span>
    </div>`;
}

function emptyStart() {
  return `<section class="card panel">
    <div class="panel-head"><h2>${t("Start your lead list")}</h2></div>
    <p class="sub">${t("A lead is anyone who might buy from you. Keep them all here, with what happens next for each one.")}</p>
    <div class="start">
      <div><b>${t("Add one lead")}</b><p>${t("Type a name and a phone number. It takes a few seconds.")}</p><a class="btn btn-primary btn-sm" href="/leads/new">${t("Add a lead")}</a></div>
      <div><b>${t("Bring your list")}</b><p>${t("Copy your rows from Excel and paste them, or pick the file.")}</p><a class="btn btn-line btn-sm" href="/leads/import">${t("Import from Excel")}</a></div>
      <div><b>${t("Calls add leads")}</b><p>${t("When your AI caller finishes a call, the person appears here by themselves, with the summary.")}</p></div>
    </div>
  </section>`;
}

/** One choice in the source list. A source of ours is shown in the reader's language and still searched by its saved words. */
function sourceOption(source, picked) {
  const shown = shownSource(source);
  return `<option${shown === source ? "" : ` value="${e(source)}"`}${source === picked ? " selected" : ""}>${e(shown)}</option>`;
}

export function leadsPage({ workspace, leads, found, total, filters, counts, sources = [], page = 1, pages = 1, today, message = "", helpUrl = "", owner = true, metaLeads = false }) {
  const stageChips = [`<a class="chip" href="${e(queryOf(filters, { stage: "", view: "", page: "" }))}" aria-current="${!filters.stage && !filters.view}">${t("All {n}", { n: total })}</a>`]
    .concat(STAGES.filter((s) => counts[s.key]).map((s) =>
      `<a class="chip" href="${e(queryOf(filters, { stage: s.key, view: "", page: "" }))}" aria-current="${filters.stage === s.key}">${e(t(s.label))} ${counts[s.key]}</a>`));
  const viewChips = [["due", "Follow-up due"], ["nonext", "No next step"], ["dnc", "Do not call"]].map(([key, label]) =>
    `<a class="chip" href="${e(queryOf(filters, { view: key, stage: "", page: "" }))}" aria-current="${filters.view === key}">${t(label)}</a>`);
  const filtered = Boolean(filters.q || filters.stage || filters.source || filters.view);

  const list = !total ? emptyStart() : `<section class="card panel">
    <div class="panel-head"><h2>${filtered ? t("{found} of {total} leads", { found, total }) : tn(total, "{n} lead", "{n} leads")}</h2></div>
    <form class="search" method="get" action="/leads" role="search">
      <input type="search" name="q" value="${e(filters.q)}" placeholder="${t("Search a name, number or need")}" aria-label="${t("Search leads")}">
      ${sources.length > 1 ? `<select name="source" aria-label="${t("Where the lead came from")}"><option value="">${t("Any source")}</option>${sources.map((s) => sourceOption(s, filters.source)).join("")}</select>` : ""}
      ${filters.stage ? `<input type="hidden" name="stage" value="${e(filters.stage)}">` : ""}${filters.view ? `<input type="hidden" name="view" value="${e(filters.view)}">` : ""}
      <button class="btn btn-line btn-sm" type="submit">${t("Search")}</button>
      ${filtered ? `<a class="btn btn-line btn-sm" href="/leads">${t("Clear")}</a>` : ""}
    </form>
    <div class="chips" role="group" aria-label="${t("Show leads by stage")}">${stageChips.join("")}<span class="chip-sep" aria-hidden="true"></span>${viewChips.join("")}</div>
    ${leads.length ? `<div class="lrows">${leads.map((lead) => leadRow(lead, workspace, today)).join("")}</div>` : `<p class="empty">${t("No lead matches. Try fewer words, or clear the search.")}</p>`}
    ${pages > 1 ? `<nav class="pager" aria-label="${t("Pages")}">
      ${page > 1 ? `<a class="btn btn-line btn-sm" href="${e(queryOf(filters, { page: String(page - 1) }))}">← ${t("Newer")}</a>` : ""}
      <span>${t("Page {page} of {pages}", { page, pages })}</span>
      ${page < pages ? `<a class="btn btn-line btn-sm" href="${e(queryOf(filters, { page: String(page + 1) }))}">${t("Older")} →</a>` : ""}
    </nav>` : ""}
  </section>`;

  return crmPage({
    workspace, active: "leads", title: t("Leads"), helpUrl,
    head: `<div class="head-row">
      <div><p class="eyebrow">${t("Your leads")}</p><h1>${t("Leads")}</h1>
        <p class="lede">${t("Everyone who might buy from you, with what happens next for each one.")}</p></div>
      <div class="head-acts">
        <a class="btn btn-primary" href="/leads/new">${t("Add a lead")}</a>
        <a class="btn btn-night" href="/leads/import">${t("Import")}</a>
        <a class="btn btn-night" href="/leads/form">${t("Enquiry form")}</a>
        ${metaLeads ? `<a class="btn btn-night" href="/leads/meta">${t("Facebook leads")}</a>` : ""}
        ${total && owner ? `<a class="btn btn-night" href="/leads/export.csv">${t("Export")}</a>` : ""}
      </div>
    </div>${flash(message)}`,
    body: list,
  });
}

// ------------------------------------------------------------- adding a lead

/** One labelled box. `label` and `hint` are given already in the reader's language. */
const field = (label, name, value, { type = "text", hint = "", attrs = "" } = {}) => `<div class="field">
      <label for="f-${name}">${label}</label>
      <input id="f-${name}" name="${name}" type="${type}" value="${e(value ?? "")}" ${attrs}>
      ${hint ? `<span class="hint">${hint}</span>` : ""}
    </div>`;

/** The usual sources, offered as you type. They are saved as written here, so one source is counted as one in every language. */
const SOURCE_LIST = `<datalist id="sources">${SOURCES.map((s) => `<option value="${e(s)}">`).join("")}</datalist>`;

const duplicateNote = (lead) => (lead
  ? `<p class="note note-error" role="alert">${t("That number is already a lead: {lead}. Open it instead of adding it again.", { lead: `<a href="/lead?id=${lead.id}">${e(leadName(lead))}</a>` })}</p>` : "");

function detailFields(values) {
  return `${field(t("Name"), "name", values.name, { attrs: `autocomplete="off" maxlength="120"` })}
    ${field(t("Phone number"), "phone", values.phone, { type: "tel", attrs: `inputmode="tel" autocomplete="off" maxlength="40"`, hint: t("For example 98765 43210.") })}
    ${field(t("What they need"), "need", values.need, { attrs: `maxlength="300"`, hint: t("A few words: braces, 2 BHK in Miyapur, AC repair.") })}
    ${field(t("Where they came from"), "source", values.source, { attrs: `list="sources" maxlength="60" autocomplete="off"` })}${SOURCE_LIST}`;
}

function extraFields(values) {
  return `<div class="two">
      ${field(t("Email"), "email", values.email, { type: "email", attrs: `autocomplete="off" maxlength="254"` })}
      ${field(t("Area"), "area", values.area, { attrs: `maxlength="120"` })}
      ${field(t("Value in rupees"), "value", values.value || "", { attrs: `inputmode="numeric" maxlength="14"`, hint: t("What this lead could be worth.") })}
      ${field(t("Tags"), "tags", Array.isArray(values.tags) ? values.tags.join(", ") : values.tags, { attrs: `maxlength="200"`, hint: t("Short labels, with commas between.") })}
    </div>`;
}

export function leadFormPage({ workspace, values = {}, error = "", duplicate = null, helpUrl = "", today = "" }) {
  return crmPage({
    workspace, active: "leads", title: t("Add a lead"), helpUrl,
    head: `<a class="back" href="/leads">← ${t("All leads")}</a><h1 style="margin-top:14px">${t("Add a lead")}</h1>
      <p class="lede">${t("A name or a phone number is enough. Add the rest when you know it.")}</p>`,
    body: `<section class="card form-card">
    ${error ? `<p class="note note-error" role="alert">${e(error)}</p>` : ""}${duplicateNote(duplicate)}
    <form method="post" action="/leads/new">
      ${detailFields(values)}
      <details class="more"${values.email || values.area || values.value || values.tags || values.note || values.due ? " open" : ""}><summary>${t("More details")}</summary>
        ${extraFields(values)}
        <div class="field"><label for="f-note">${t("First note")}</label><textarea id="f-note" name="note" maxlength="2000">${e(values.note ?? "")}</textarea></div>
        <div class="two">
          ${field(t("Follow up on"), "due", values.due, { type: "date", attrs: today ? `min="${today}"` : "" })}
          ${field(t("To do then"), "task", values.task, { attrs: `maxlength="160" placeholder="${t("Follow up")}"` })}
        </div>
      </details>
      <button class="btn btn-primary btn-block" type="submit">${t("Add lead")}</button>
    </form>
  </section>`,
  });
}

// ------------------------------------------------------------------ one lead

const VIA = { manual: "Added by hand", import: "Added from an imported list", call: "Added from a call", form: "Came in through your enquiry form", meta: "Came in from your Facebook or Instagram form", api: "Sent in by a connected app" };
const DOT = { call: "var(--accent)", note: "var(--s-new)", stage: "var(--s-booked)", task: "var(--s-contacted)", task_done: "var(--s-won)", dnc: "var(--o-callback)" };

function historyItem(item, timezone, now) {
  const when = `<span class="when">${e(formatWhen(item.at, { timezone, now }))}${item.by ? ` · ${e(OUR_NAMES.includes(item.by) ? t(item.by) : item.by)}` : ""}</span>`;
  if (item.type === "call") {
    const facts = [t(item.direction === "incoming" ? "They called" : "AI called"), formatDuration(item.durationSeconds)].filter(Boolean).join(" · ");
    return `<li style="--c:${DOT.call}">${when}
        <div class="said">${pill(item.outcome in OUTCOMES ? item.outcome : "talked")} <small class="when">${e(facts)}</small>
          ${item.text ? `<p style="margin-top:6px">${e(shownHistory(item))}</p>` : ""}
          <a href="/call?id=${encodeURIComponent(item.callId)}">${t("Read the call")}</a></div></li>`;
  }
  return `<li style="--c:${DOT[item.type] ?? "var(--line)"}">${when}<p>${e(shownHistory(item))}</p></li>`;
}

export function leadPage({ workspace, lead, history = [], today, message = "", editing = null, error = "", duplicate = null, helpUrl = "", now = Date.now(), owner = true }) {
  const timezone = workspace.timezone;
  const values = editing ?? lead;
  const open = openTasks(lead);
  const canReach = reachable(lead);
  const facts = [
    stagePill(lead.stage),
    lead.name && lead.phone ? `<span class="pill">${e(formatPhone(lead.phone))}</span>` : "",
    formatRupees(lead.value) ? `<span class="pill">${e(formatRupees(lead.value))}</span>` : "",
    lead.callCount ? `<span class="pill">${tn(lead.callCount, "{n} call", "{n} calls")}</span>` : "",
    lead.doNotCall ? `<span class="pill" style="--c:var(--o-callback)"><i></i>${t("Do not call")}</span>` : "",
  ].join("");
  const actions = [
    canReach ? `<a class="btn btn-primary" href="tel:${lead.phone}">${t("Call")}</a><a class="btn btn-wa" href="${e(whatsappLink(lead, workspace))}">WhatsApp</a>` : "",
    lead.email && !lead.doNotCall ? `<a class="btn btn-night" href="mailto:${e(lead.email)}">${t("Email")}</a>` : "",
  ].join("");

  const stageButtons = STAGES.map((s) => `<form method="post" action="/lead/stage">
        <input type="hidden" name="id" value="${lead.id}"><input type="hidden" name="stage" value="${s.key}">
        <button class="step" type="submit" style="--c:var(--s-${s.key})" aria-pressed="${s.key === lead.stage}" title="${e(t(s.hint))}"><i></i>${e(t(s.label))}</button>
      </form>`).join("");

  const todo = open.length
    ? `<ul class="todo">${open.map((task) => `<li>
          <div><b>${e(shownTitle(task.title))}</b><small class="${task.due < today ? "late" : ""}">${task.due < today ? t("{day} · overdue", { day: e(formatDay(task.due, today)) }) : e(formatDay(task.due, today))}</small></div>
          <form method="post" action="/lead/task/done"><input type="hidden" name="id" value="${lead.id}"><input type="hidden" name="task" value="${task.id}">
            <button class="btn btn-line btn-sm" type="submit">${t("Done")}</button></form>
        </li>`).join("")}</ul>`
    : `<p class="empty" style="padding-top:12px">${isOpen(lead) ? t("Nothing is planned. Set a follow-up so this lead is not forgotten.") : t("Nothing is planned.")}</p>`;

  const enquired = lead.enquiredOn ? formatDay(lead.enquiredOn, today) : "";
  const details = [
    ["Phone", lead.phone ? formatPhone(lead.phone) : ""], ["Email", lead.email], ["What they need", lead.need], ["Area", lead.area],
    ["Where they came from", shownSource(lead.source)], ["Value", formatRupees(lead.value)], ["Last enquiry", enquired],
  ].filter(([, value]) => value).map(([label, value]) => `<div><dt>${t(label)}</dt><dd>${e(value)}</dd></div>`).join("");

  return crmPage({
    workspace, active: "leads", title: leadName(lead), helpUrl,
    head: `<a class="back" href="/leads">← ${t("All leads")}</a>
    <div class="call-head">
      <div>
        <p class="eyebrow">${e(shownSource(lead.source) || t("Lead"))} · ${t("added {when}", { when: e(formatWhen(lead.createdAt, { timezone, now })) })}</p>
        <h1>${e(leadName(lead))}</h1>
        <div class="facts">${facts}</div>
      </div>
      ${actions ? `<div class="acts">${actions}</div>` : ""}
    </div>
    <div class="steps-row" role="group" aria-label="${t("Stage")}">${stageButtons}</div>
    ${flash(message)}`,
    body: `<div class="grid-lead">
    <div class="side">
      <section class="card panel">
        <div class="panel-head"><h2>${t("Next step")}</h2></div>
        ${todo}
        <form class="inline-form" method="post" action="/lead/task">
          <input type="hidden" name="id" value="${lead.id}">
          <div class="two">
            ${field(t("Follow up on"), "due", "", { type: "date", attrs: `required min="${today}"` })}
            ${field(t("What to do"), "title", "", { attrs: `maxlength="160" placeholder="${t("Call back, send the price")}"` })}
          </div>
          <div class="quick">
            <button type="button" data-day="${today}">${t("Today")}</button><button type="button" data-day="${addDays(today, 1)}">${t("Tomorrow")}</button>
            <button type="button" data-day="${addDays(today, 3)}">${t("In 3 days")}</button><button type="button" data-day="${addDays(today, 7)}">${t("In a week")}</button>
          </div>
          <button class="btn btn-primary btn-sm" type="submit">${t("Set follow-up")}</button>
        </form>
      </section>
      <section class="card panel">
        <div class="panel-head"><h2>${t("History")}</h2></div>
      <form method="post" action="/lead/note" style="margin-top:12px">
        <input type="hidden" name="id" value="${lead.id}">
        <div class="field"><label for="f-newnote">${t("Add a note")}</label>
          <textarea id="f-newnote" name="note" maxlength="2000" required placeholder="${t("What did they say? What did you agree?")}"></textarea></div>
        <button class="btn btn-line btn-sm" type="submit">${t("Save note")}</button>
      </form>
      <ol class="timeline">
        ${history.map((item) => historyItem(item, timezone, now)).join("")}
        <li><span class="when">${e(formatWhen(lead.createdAt, { timezone, now }))}</span><p>${t(VIA[lead.createdVia] ?? "Added")}</p></li>
      </ol>
    </section>
    </div>
    <div class="side">
      <section class="card panel">
        <div class="panel-head"><h2>${t("Details")}</h2></div>
        ${error ? `<p class="note note-error" role="alert" style="margin-top:10px">${e(error)}</p>` : ""}${duplicateNote(duplicate)}
        ${details ? `<dl class="kv">${details}</dl>` : `<p class="empty" style="padding-top:12px">${t("No details yet.")}</p>`}
        ${lead.tags?.length ? `<div class="tags" style="margin-top:12px">${lead.tags.map((tag) => `<span>${e(tag)}</span>`).join("")}</div>` : ""}
        <details class="more" style="margin-top:16px"${editing ? " open" : ""}><summary>${t("Edit details")}</summary>
          <form method="post" action="/lead/update">
            <input type="hidden" name="id" value="${lead.id}">
            ${detailFields(values)}
            ${extraFields(values)}
            ${field(t("Last enquiry on"), "enquiredOn", values.enquiredOn, { type: "date", attrs: `max="${today}"`, hint: t("The day they last contacted you themselves.") })}
            <label class="check"><input type="checkbox" name="doNotCall" value="yes"${(editing ? /^(yes|on|true)$/.test(String(editing.doNotCall)) : lead.doNotCall) ? " checked" : ""}>
              <span>${t("Do not call or message this person. They asked us not to.")}</span></label>
            <button class="btn btn-primary btn-sm" type="submit">${t("Save changes")}</button>
          </form>
        </details>
        ${owner ? `<details class="danger"><summary>${t("Delete this lead")}</summary>
          <p>${t("This removes the lead, its notes and its follow-ups. The calls stay on your Calls page. It cannot be undone.")}</p>
          <form method="post" action="/lead/delete"><input type="hidden" name="id" value="${lead.id}">
            <button class="btn btn-line btn-sm" type="submit">${t("Yes, delete this lead")}</button></form>
        </details>` : ""}
      </section>
      ${canReach ? `<section class="card panel">
        <div class="panel-head"><h2>${t("Message on WhatsApp")}</h2></div>
        <p class="sub">${t("Opens WhatsApp with the words typed. Read them, change them if you like, then send.")}</p>
        <ul class="todo">${quickMessages(lead, workspace).map(([label, text]) => `<li>
          <div><b>${label}</b><small>${e(text)}</small></div>
          <a class="btn btn-wa btn-sm" href="${e(whatsappLink(lead, workspace, text))}">${t("Open")}</a>
        </li>`).join("")}</ul>
      </section>` : ""}
    </div>
  </div>`,
  });
}

export function leadNotFoundPage({ workspace, helpUrl = "" }) {
  return crmPage({
    workspace, active: "leads", title: t("Lead not found"), helpUrl,
    head: `<a class="back" href="/leads">← ${t("All leads")}</a><h1 style="margin-top:14px">${t("We could not find that lead")}</h1>
      <p class="lede">${t("It may have been deleted, or the link is not complete.")}</p>`,
    body: "",
  });
}

export { field, e };
