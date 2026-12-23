/**
 * The lead pages: the list, one lead, the board, follow-ups, import, export
 * and reports.
 *
 * As with calls, whose leads are shown is decided only by the stored account
 * of whoever is signed in. A lead id from the address or a form is looked up
 * inside that business's own leads, so somebody else's id finds nothing.
 */
import { CALL_LIST_LIMIT } from "../lib/store.mjs";
import {
  STAGE_KEYS, filterLeads, followUpsOf, freshLeads, pipelineOf, reportOf, dayKey, readOldCalls, nextTask, stageOf,
} from "../lib/leads.mjs";
import { readLeadRows, toCsv } from "../lib/leadImport.mjs";
import { formatPhone, summarise } from "../lib/calls.mjs";
import { leadsPage, leadFormPage, leadPage, leadNotFoundPage } from "../lib/leadViews.mjs";
import { pipelinePage, followUpsPage, importPage, reportsPage } from "../lib/crmViews.mjs";
import { isOwner } from "../lib/accounts.mjs";
import { metaLeadsOpenTo } from "../lib/meta.mjs";
import { t } from "../lib/i18n.mjs";
import { redirect, formOf } from "./auth.mjs";
import { signedIn, HELP_URL } from "./dashboard.mjs";

const PAGE_SIZE = 50;

/** Who to name in a lead's history for something the signed-in person did. */
const nameOf = ({ user, workspace }) => user.name || (workspace.ownerUserId === user.id ? workspace.ownerName : user.email);

/** Where a form may send the person back to: only our own lead pages. */
function backOf(form, fallback) {
  const back = String(form.get("back") ?? "");
  return /^\/(lead\?id=[0-9a-f]{6,40}|leads(\?[\w=&%.+-]*)?|pipeline|followups)$/.test(back) ? back : fallback;
}
const withMessage = (path, message) => `${path}${path.includes("?") ? "&" : "?"}m=${message}`;

/**
 * Calls that arrived before this business had leads are read onto leads the
 * first time a lead page is opened, and never again.
 */
async function leadsOf(workspace, deps) {
  if (!workspace.leadsFromCallsAt) {
    await readOldCalls(deps.store, workspace, await deps.store.listCalls(workspace.id, CALL_LIST_LIMIT));
    await deps.store.saveWorkspace({ ...workspace, leadsFromCallsAt: new Date().toISOString() });
  }
  return deps.leads.list(workspace.id);
}

export async function handleLeads(ctx, deps) {
  const actor = await signedIn(ctx, deps);
  if (actor.away) return actor.away;
  const { workspace, user } = actor;
  const all = await leadsOf(workspace, deps);
  const today = dayKey(workspace.timezone);
  const filters = {
    q: String(ctx.query?.get("q") ?? "").slice(0, 80),
    stage: STAGE_KEYS.includes(ctx.query?.get("stage")) ? ctx.query.get("stage") : "",
    source: String(ctx.query?.get("source") ?? "").slice(0, 60),
    view: ["open", "due", "nonext", "dnc"].includes(ctx.query?.get("view")) ? ctx.query.get("view") : "",
  };
  const found = filterLeads(all, { ...filters, today, userId: user.id });
  const pages = Math.max(1, Math.ceil(found.length / PAGE_SIZE));
  const page = Math.min(pages, Math.max(1, Number.parseInt(ctx.query?.get("page") ?? "1", 10) || 1));
  return {
    status: 200,
    html: leadsPage({
      owner: isOwner(actor), metaLeads: metaLeadsOpenTo(deps.config, workspace.id),
      workspace, leads: found.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE), found: found.length, total: all.length,
      filters, page, pages, today, message: ctx.query?.get("m") ?? "",
      sources: [...new Set(all.map((l) => l.source).filter(Boolean))].sort(),
      counts: Object.fromEntries(pipelineOf(all).map((s) => [s.key, s.count])),
      helpUrl: HELP_URL,
    }),
  };
}

export async function handleLeadNewGet(ctx, deps) {
  const actor = await signedIn(ctx, deps);
  if (actor.away) return actor.away;
  return { status: 200, html: leadFormPage({ workspace: actor.workspace, today: dayKey(actor.workspace.timezone), helpUrl: HELP_URL }) };
}

export async function handleLeadNewPost(ctx, deps) {
  const actor = await signedIn(ctx, deps);
  if (actor.away) return actor.away;
  const form = formOf(ctx);
  const result = await deps.leads.create(actor.workspace.id, form, { by: nameOf(actor), timezone: actor.workspace.timezone });
  if (result.lead) {
    const note = String(form.get("note") ?? "").trim();
    if (note) await deps.leads.addNote(actor.workspace.id, result.lead.id, note, { by: nameOf(actor) });
    const due = String(form.get("due") ?? "");
    if (due) await deps.leads.addTask(actor.workspace.id, result.lead.id, { title: form.get("task") ?? "", due }, { by: nameOf(actor) });
    return redirect(`/lead?id=${result.lead.id}&m=added`);
  }
  return {
    status: result.duplicate ? 409 : 400,
    html: leadFormPage({
      workspace: actor.workspace, values: Object.fromEntries(form), error: result.error ?? "", duplicate: result.duplicate ?? null,
      today: dayKey(actor.workspace.timezone), helpUrl: HELP_URL,
    }),
  };
}

async function leadFor(ctx, deps, id) {
  const actor = await signedIn(ctx, deps);
  if (actor.away) return actor;
  const lead = await deps.leads.get(actor.workspace.id, String(id ?? ""));
  return { ...actor, lead };
}

const notFound = (workspace) => ({ status: 404, html: leadNotFoundPage({ workspace, helpUrl: HELP_URL }) });

export async function handleLead(ctx, deps) {
  const found = await leadFor(ctx, deps, ctx.query?.get("id"));
  if (found.away) return found.away;
  if (!found.lead) return notFound(found.workspace);
  const { workspace, lead } = found;
  return {
    status: 200,
    html: leadPage({
      workspace, lead, history: await deps.leads.history(workspace.id, lead.id),
      today: dayKey(workspace.timezone), message: ctx.query?.get("m") ?? "", helpUrl: HELP_URL, owner: isOwner(found),
    }),
  };
}

export async function handleLeadUpdate(ctx, deps) {
  const form = formOf(ctx);
  const found = await leadFor(ctx, deps, form.get("id"));
  if (found.away) return found.away;
  if (!found.lead) return notFound(found.workspace);
  const { workspace, lead } = found;
  // An unticked box sends nothing, so say so in words.
  if (!form.has("doNotCall")) form.set("doNotCall", "no");
  const result = await deps.leads.update(workspace.id, lead.id, form, { by: nameOf(found) });
  if (result.lead) return redirect(`/lead?id=${lead.id}&m=saved`);
  return {
    status: result.duplicate ? 409 : 400,
    html: leadPage({
      workspace, lead, history: await deps.leads.history(workspace.id, lead.id), today: dayKey(workspace.timezone),
      editing: Object.fromEntries(form), error: result.error ?? "", duplicate: result.duplicate ?? null, helpUrl: HELP_URL, owner: isOwner(found),
    }),
  };
}

/** One small change to a lead from a form, then back to where the person was. */
function leadAction(change, message) {
  return async (ctx, deps) => {
    const form = formOf(ctx);
    const found = await leadFor(ctx, deps, form.get("id"));
    if (found.away) return found.away;
    if (!found.lead) return notFound(found.workspace);
    const done = await change(deps.leads, found.workspace.id, found.lead.id, form, { by: nameOf(found) });
    // The board moves a card without leaving the page.
    if (String(ctx.headers?.accept ?? "").includes("application/json")) return { status: done ? 200 : 400, body: { ok: Boolean(done) } };
    const back = backOf(form, `/lead?id=${found.lead.id}`);
    return redirect(done ? withMessage(back, message) : withMessage(back, "problem"));
  };
}

export const handleLeadStage = leadAction((leads, ws, id, form, by) => leads.setStage(ws, id, String(form.get("stage") ?? ""), by), "moved");
export const handleLeadNote = leadAction((leads, ws, id, form, by) => leads.addNote(ws, id, form.get("note"), by), "noted");
export const handleLeadTask = leadAction((leads, ws, id, form, by) => leads.addTask(ws, id, { title: form.get("title"), due: form.get("due") }, by), "followup");
export const handleLeadTaskDone = leadAction((leads, ws, id, form, by) => leads.completeTask(ws, id, String(form.get("task") ?? ""), by), "done");

export async function handleLeadDelete(ctx, deps) {
  const form = formOf(ctx);
  const found = await leadFor(ctx, deps, form.get("id"));
  if (found.away) return found.away;
  if (!found.lead) return notFound(found.workspace);
  if (!isOwner(found)) return redirect(`/lead?id=${found.lead.id}&m=owneronly`);
  await deps.leads.remove(found.workspace.id, found.lead.id);
  return redirect("/leads?m=deleted");
}

export async function handlePipeline(ctx, deps) {
  const actor = await signedIn(ctx, deps);
  if (actor.away) return actor.away;
  const { workspace } = actor;
  const all = await leadsOf(workspace, deps);
  return { status: 200, html: pipelinePage({ workspace, board: pipelineOf(all), total: all.length, today: dayKey(workspace.timezone), message: ctx.query?.get("m") ?? "", helpUrl: HELP_URL }) };
}

export async function handleFollowUps(ctx, deps) {
  const actor = await signedIn(ctx, deps);
  if (actor.away) return actor.away;
  const { workspace } = actor;
  const all = await leadsOf(workspace, deps);
  const today = dayKey(workspace.timezone);
  return {
    status: 200,
    html: followUpsPage({
      workspace, groups: followUpsOf(all, today), fresh: freshLeads(all), today, total: all.length,
      noNextStep: filterLeads(all, { view: "nonext", today }).length, message: ctx.query?.get("m") ?? "", helpUrl: HELP_URL,
    }),
  };
}

export async function handleImportGet(ctx, deps) {
  const actor = await signedIn(ctx, deps);
  if (actor.away) return actor.away;
  return { status: 200, html: importPage({ workspace: actor.workspace, step: "start", helpUrl: HELP_URL }) };
}

export async function handleImportPost(ctx, deps) {
  const actor = await signedIn(ctx, deps);
  if (actor.away) return actor.away;
  const { workspace } = actor;
  const form = formOf(ctx);
  const text = String(form.get("text") ?? "");
  const source = String(form.get("source") ?? "").replace(/\s+/g, " ").trim().slice(0, 60);
  const read = readLeadRows(text, { timezone: workspace.timezone });
  const page = (more) => importPage({ workspace, text, source, read, helpUrl: HELP_URL, ...more });

  if (!read.rows.length) {
    return { status: 400, html: page({ step: "start", error: read.total ? t("We could not find a phone number in any row. Check that one column holds the phone numbers.") : t("Paste your list, or choose a file, first.") }) };
  }
  const taken = new Set((await deps.leads.list(workspace.id)).map((l) => l.phone));
  const already = read.rows.filter((r) => taken.has(r.phone)).length;
  if (form.get("step") !== "add") return { status: 200, html: page({ step: "check", already }) };
  if (form.get("own") !== "yes") {
    return { status: 400, html: page({ step: "check", already, error: t("Tick the box to confirm these are your own leads.") }) };
  }
  const result = await deps.leads.importRows(workspace.id, read.rows, { source });
  return { status: 200, html: page({ step: "done", result }) };
}

export async function handleExport(ctx, deps) {
  const actor = await signedIn(ctx, deps);
  if (actor.away) return actor.away;
  if (!isOwner(actor)) return redirect("/leads?m=owneronly");
  const { workspace } = actor;
  const all = filterLeads(await leadsOf(workspace, deps), {});
  const rows = [["Name", "Phone", "Email", "Need", "Area", "Source", "Stage", "Value (Rs)", "Tags", "Do not call", "Next follow-up", "Follow-up day", "Last call", "Last enquiry", "Added on"]];
  for (const lead of all) {
    const task = nextTask(lead);
    rows.push([
      lead.name, lead.phone ? formatPhone(lead.phone) : "", lead.email, lead.need, lead.area, lead.source, stageOf(lead.stage).label,
      lead.value || "", (lead.tags ?? []).join("; "), lead.doNotCall ? "Yes" : "", task?.title ?? "", task?.due ?? "",
      lead.lastCall?.summary ?? "", lead.enquiredOn ?? "", String(lead.createdAt ?? "").slice(0, 10),
    ]);
  }
  return {
    status: 200, rawText: toCsv(rows), contentType: "text/csv; charset=utf-8",
    headers: { "Content-Disposition": `attachment; filename="callnext-leads-${dayKey(workspace.timezone)}.csv"`, "Cache-Control": "no-store" },
  };
}

export async function handleReports(ctx, deps) {
  const actor = await signedIn(ctx, deps);
  if (actor.away) return actor.away;
  const { workspace } = actor;
  const all = await leadsOf(workspace, deps);
  const calls = await deps.store.listCalls(workspace.id, CALL_LIST_LIMIT);
  return {
    status: 200,
    html: reportsPage({
      workspace, report: reportOf(all, { timezone: workspace.timezone }),
      calls: summarise(calls, { timezone: workspace.timezone }), helpUrl: HELP_URL,
    }),
  };
}

