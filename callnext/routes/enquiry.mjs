/**
 * GET  /enquiry?b=<business>   a public form: a person asks the business to contact them.
 * POST /enquiry                saves that person as a lead of the business.
 * GET  /leads/form             the owner's page: the link, and the switch.
 * POST /leads/form             switches the form on or off.
 *
 * The link carries the business's own id, which is long and random, so it
 * cannot be guessed. The form answers only while the owner has it switched
 * on; a wrong id and a switched-off form look the same from outside. Nothing
 * of the business except its name is shown.
 */
import { signedIn, HELP_URL } from "./dashboard.mjs";
import { redirect, formOf } from "./auth.mjs";
import { dayKey } from "../lib/leads.mjs";
import { isOwner } from "../lib/accounts.mjs";
import { alertQuietly } from "../lib/alerts.mjs";
import { enquiryPage, enquiryThanksPage, enquiryClosedPage, formLinkPage, enquiryProblem, FORM_LANGS } from "../lib/enquiryViews.mjs";

const BUSINESS_ID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;
const PER_VISITOR_AN_HOUR = 10;
const PER_BUSINESS_A_DAY = 300;

async function openForm(id, deps) {
  if (!BUSINESS_ID.test(id)) return null;
  const workspace = await deps.store.getWorkspace(id);
  return workspace?.enquiryForm ? workspace : null;
}

const closed = () => ({ status: 404, html: enquiryClosedPage() });

/** The language the person picked on the form, else the one the owner chose, else English. */
const langOf = (asked, workspace) => [String(asked ?? ""), workspace.enquiryLang].find((l) => Object.hasOwn(FORM_LANGS, l ?? "")) ?? "en";

export async function handleEnquiryGet(ctx, deps) {
  const workspace = await openForm(String(ctx.query?.get("b") ?? ""), deps);
  return workspace ? { status: 200, html: enquiryPage({ workspace, lang: langOf(ctx.query?.get("lang"), workspace) }) } : closed();
}

export async function handleEnquiryPost(ctx, deps) {
  const form = formOf(ctx);
  const workspace = await openForm(String(form.get("b") ?? ""), deps);
  if (!workspace) return closed();

  const lang = langOf(form.get("lang"), workspace);
  const values = Object.fromEntries(["name", "phone", "need"].map((key) => [key, String(form.get(key) ?? "").trim().slice(0, 200)]));
  // A box people cannot see: only a program fills it in. It is thanked, and nothing is saved.
  if (form.get("website")) return { status: 200, html: enquiryThanksPage({ workspace, lang }) };
  const back = (status, problem) => ({ status, html: enquiryPage({ workspace, values, lang, error: enquiryProblem(lang, problem, workspace) }) });

  const visitor = String(ctx.headers?.["x-forwarded-for"] ?? "unknown").split(",")[0].trim() || "unknown";
  const today = dayKey(workspace.timezone);
  if ((await deps.store.bumpRateLimit(`enquiry:${visitor}`, 3600)) > PER_VISITOR_AN_HOUR
    || (await deps.store.bumpRateLimit(`enquiry-day:${workspace.id}:${today}`, 86400)) > PER_BUSINESS_A_DAY) {
    return back(429, "many");
  }

  const result = await deps.leads.enquire(workspace.id, values, { timezone: workspace.timezone });
  // The form asks only for a name, a number and a need, so the one thing that can be wrong is the number.
  if (result.error) return back(400, values.phone ? "badPhone" : "needPhone");
  if (result.full) return back(503, "full");
  await alertQuietly(deps, workspace.id);
  return { status: 200, html: enquiryThanksPage({ workspace, name: values.name, lang }) };
}

/** Where the form lives, as an address the owner can copy. */
const linkOf = (deps, workspace) => `${String(deps.config.PUBLIC_BASE_URL ?? "").trim().replace(/\/$/, "")}/enquiry?b=${workspace.id}`;

export async function handleFormLinkGet(ctx, deps) {
  const actor = await signedIn(ctx, deps);
  if (actor.away) return actor.away;
  const { workspace } = actor;
  return { status: 200, html: formLinkPage({ workspace, link: linkOf(deps, workspace), message: ctx.query?.get("m") ?? "", helpUrl: HELP_URL, owner: isOwner(actor) }) };
}

export async function handleFormLinkPost(ctx, deps) {
  const actor = await signedIn(ctx, deps);
  if (actor.away) return actor.away;
  if (!isOwner(actor)) return redirect("/leads/form?m=owneronly");
  const form = formOf(ctx);
  if (form.has("lang")) {
    const lang = String(form.get("lang"));
    if (!Object.hasOwn(FORM_LANGS, lang)) return redirect("/leads/form?m=problem");
    await deps.store.saveWorkspace({ ...actor.workspace, enquiryLang: lang });
    return redirect("/leads/form?m=formlang");
  }
  const on = form.get("on") === "yes";
  await deps.store.saveWorkspace({ ...actor.workspace, enquiryForm: on });
  return redirect(`/leads/form?m=${on ? "formon" : "formoff"}`);
}
