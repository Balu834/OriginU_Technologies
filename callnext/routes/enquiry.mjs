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
import { enquiryPage, enquiryThanksPage, enquiryClosedPage, formLinkPage } from "../lib/enquiryViews.mjs";

const BUSINESS_ID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;
const PER_VISITOR_AN_HOUR = 10;
const PER_BUSINESS_A_DAY = 300;

async function openForm(id, deps) {
  if (!BUSINESS_ID.test(id)) return null;
  const workspace = await deps.store.getWorkspace(id);
  return workspace?.enquiryForm ? workspace : null;
}

const closed = () => ({ status: 404, html: enquiryClosedPage() });

export async function handleEnquiryGet(ctx, deps) {
  const workspace = await openForm(String(ctx.query?.get("b") ?? ""), deps);
  return workspace ? { status: 200, html: enquiryPage({ workspace }) } : closed();
}

export async function handleEnquiryPost(ctx, deps) {
  const form = formOf(ctx);
  const workspace = await openForm(String(form.get("b") ?? ""), deps);
  if (!workspace) return closed();

  const values = Object.fromEntries(["name", "phone", "need"].map((key) => [key, String(form.get(key) ?? "").trim().slice(0, 200)]));
  // A box people cannot see: only a program fills it in. It is thanked, and nothing is saved.
  if (form.get("website")) return { status: 200, html: enquiryThanksPage({ workspace }) };

  const visitor = String(ctx.headers?.["x-forwarded-for"] ?? "unknown").split(",")[0].trim() || "unknown";
  const today = dayKey(workspace.timezone);
  if ((await deps.store.bumpRateLimit(`enquiry:${visitor}`, 3600)) > PER_VISITOR_AN_HOUR
    || (await deps.store.bumpRateLimit(`enquiry-day:${workspace.id}:${today}`, 86400)) > PER_BUSINESS_A_DAY) {
    return { status: 429, html: enquiryPage({ workspace, values, error: "Too many enquiries were sent from here. Please try again later." }) };
  }

  const result = await deps.leads.enquire(workspace.id, values, { timezone: workspace.timezone });
  if (result.error) return { status: 400, html: enquiryPage({ workspace, values, error: result.error }) };
  if (result.full) return { status: 503, html: enquiryPage({ workspace, values, error: `This form cannot take more enquiries right now. Please contact ${workspace.name} directly.` }) };
  return { status: 200, html: enquiryThanksPage({ workspace, name: values.name }) };
}

/** Where the form lives, as an address the owner can copy. */
const linkOf = (deps, workspace) => `${String(deps.config.PUBLIC_BASE_URL ?? "").trim().replace(/\/$/, "")}/enquiry?b=${workspace.id}`;

export async function handleFormLinkGet(ctx, deps) {
  const actor = await signedIn(ctx, deps);
  if (actor.away) return actor.away;
  const { workspace } = actor;
  return { status: 200, html: formLinkPage({ workspace, link: linkOf(deps, workspace), message: ctx.query?.get("m") ?? "", helpUrl: HELP_URL }) };
}

export async function handleFormLinkPost(ctx, deps) {
  const actor = await signedIn(ctx, deps);
  if (actor.away) return actor.away;
  const on = formOf(ctx).get("on") === "yes";
  await deps.store.saveWorkspace({ ...actor.workspace, enquiryForm: on });
  return redirect(`/leads/form?m=${on ? "formon" : "formoff"}`);
}
