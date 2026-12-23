/**
 * GET  /leads/meta      the owner's page: connect a Facebook Page, see it, disconnect it.
 * POST /leads/meta      picks the Page after Facebook, or disconnects.
 * GET  /meta/connect    sends the owner's browser to Facebook.
 * GET  /meta/callback   Facebook sends it back here with a code.
 * GET  /meta/webhook    Meta checks the address, when we ask it to send lead news here.
 * POST /meta/webhook    Meta says "this Page has a new lead"; we read it and add it.
 *
 * See lib/meta.mjs for how it works and what is trusted.
 *
 * The callback cannot see who is logged in: the login cookie is
 * SameSite=Strict and the browser arrives from facebook.com. So it only
 * keeps the Pages Facebook gave, for the business the attempt was started
 * for, and answers with a tiny page that moves on to /leads/meta. There the
 * logged-in owner picks the Page, and only then is anything connected.
 */
import { signedIn, HELP_URL } from "./dashboard.mjs";
import { redirect, formOf } from "./auth.mjs";
import { parseCookies } from "../lib/auth.mjs";
import { isOwner } from "../lib/accounts.mjs";
import { alertQuietly } from "../lib/alerts.mjs";
import { escapeHtml } from "../lib/html.mjs";
import { t, lang } from "../lib/i18n.mjs";
import { log } from "../lib/logger.mjs";
import {
  metaConfig, metaLeadsOpenTo, sameText, verifyMetaSignature, newLeadsIn, seal, unseal, beginMetaConnect, consumeMetaState,
  stateCookie, clearedStateCookie, metaLoginUrl, pagesForCode, subscribePage, unsubscribePage, readLead, leadFromMeta, STATE_COOKIE,
  hearAboutLeads, ourVerifyWord,
} from "../lib/meta.mjs";
import { metaLeadsPage } from "../lib/metaViews.mjs";

/** How long the owner has to pick a Page after coming back from Facebook. */
const PICK_SECONDS = 15 * 60;
/** Meta sends a lead again for up to 36 hours when we do not answer; a lead already added is remembered for longer. */
const SEEN_SECONDS = 7 * 24 * 60 * 60;
/** One delivery can name many leads. The rest are asked for again, so no request runs for minutes. */
const MAX_PER_DELIVERY = 50;

const pickKey = (workspaceId) => `metapages-${workspaceId}`;
const seenKey = (leadId) => `metalead-${leadId}`;
const fetchOf = (deps) => deps.fetchImpl ?? fetch;
const header = (headers, name) => (Array.isArray(headers?.[name]) ? headers[name][0] : headers?.[name]);

/** The signed-in person, when their business is offered this. */
async function allowed(ctx, deps) {
  const actor = await signedIn(ctx, deps);
  if (actor.away) return actor;
  return metaLeadsOpenTo(deps.config, actor.workspace.id) ? actor : { away: redirect("/leads") };
}

/** Stops Meta sending us a business's Page, and forgets the Page. */
async function forgetPage(workspace, deps) {
  const page = workspace.metaPageId ? await deps.store.getMetaPage(workspace.metaPageId) : null;
  if (page?.workspaceId !== workspace.id) return;
  const { appSecret } = metaConfig(deps.config);
  const token = unseal(page.token, appSecret);
  if (token) await unsubscribePage({ pageId: page.id, token, appSecret, fetchImpl: fetchOf(deps) });
  await deps.store.deleteMetaPage(page.id);
}

export async function handleMetaPage(ctx, deps) {
  const actor = await allowed(ctx, deps);
  if (actor.away) return actor.away;
  const { workspace } = actor;
  const owner = isOwner(actor);
  const page = workspace.metaPageId ? await deps.store.getMetaPage(workspace.metaPageId) : null;
  const waiting = owner ? await deps.store.getSession(pickKey(workspace.id)) : null;
  return {
    status: 200,
    html: metaLeadsPage({
      workspace, owner, helpUrl: HELP_URL, message: ctx.query?.get("m") ?? "",
      // Names only. A Page's access token is never handed to a page.
      page: page?.workspaceId === workspace.id ? { name: page.name, problem: Boolean(page.problem) } : null,
      pages: waiting?.purpose === "meta-pages" ? waiting.pages.map(({ id, name }) => ({ id, name })) : null,
    }),
  };
}

export async function handleMetaConnect(ctx, deps) {
  const actor = await allowed(ctx, deps);
  if (actor.away) return actor.away;
  if (!isOwner(actor)) return redirect("/leads/meta?m=owneronly");
  const state = await beginMetaConnect(deps.store, { workspaceId: actor.workspace.id, userId: actor.user.id });
  return {
    status: 302,
    headers: { Location: metaLoginUrl({ ...metaConfig(deps.config), state }), "Set-Cookie": stateCookie(state), "Cache-Control": "no-store" },
    body: {},
  };
}

function continuePage(location) {
  const href = escapeHtml(location);
  return `<!doctype html>
<html lang="${lang()}"><head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="robots" content="noindex, nofollow">
<meta http-equiv="refresh" content="0;url=${href}">
<title>CallNext</title>
</head><body style="font-family:system-ui,sans-serif;padding:40px;text-align:center">
<p>${t("Going back to CallNext…")} <a href="${href}">${t("Continue")}</a></p>
</body></html>`;
}

export async function handleMetaCallback(ctx, deps) {
  const meta = metaConfig(deps.config);
  if (!meta.available) return redirect("/leads");
  const back = (m) => ({ status: 200, headers: { "Set-Cookie": clearedStateCookie() }, html: continuePage(`/leads/meta${m ? `?m=${m}` : ""}`) });

  // The person pressed Cancel on Facebook's screen.
  if (ctx.query?.get("error")) return back("metacancel");

  const state = ctx.query?.get("state") ?? "";
  const cookieState = parseCookies(ctx.headers?.cookie)[STATE_COOKIE] ?? "";
  const attempt = state && state === cookieState ? await consumeMetaState(deps.store, state) : null;
  if (!attempt) {
    log("meta_connect_failed", { reason: "state" });
    return back("metaexpired");
  }

  const pages = await pagesForCode({ ...meta, code: ctx.query?.get("code") ?? "", fetchImpl: fetchOf(deps) });
  if (!pages) {
    log("meta_connect_failed", { reason: "facebook" });
    return back("metafailed");
  }
  if (!pages.length) return back("metanopages");

  await deps.store.saveSession(pickKey(attempt.workspaceId), {
    purpose: "meta-pages", userId: attempt.userId,
    pages: pages.map((page) => ({ id: page.id, name: page.name, token: seal(page.token, meta.appSecret) })),
  }, PICK_SECONDS);
  return back("");
}

export async function handleMetaPost(ctx, deps) {
  const actor = await allowed(ctx, deps);
  if (actor.away) return actor.away;
  if (!isOwner(actor)) return redirect("/leads/meta?m=owneronly");
  const { workspace } = actor;
  const form = formOf(ctx);

  if (form.get("do") === "disconnect") {
    await forgetPage(workspace, deps);
    const { metaPageId, ...rest } = workspace;
    await deps.store.saveWorkspace(rest);
    log("meta_page_disconnected", {});
    return redirect("/leads/meta?m=metaoff");
  }
  if (form.get("do") === "forget") {
    await deps.store.deleteSession(pickKey(workspace.id));
    return redirect("/leads/meta");
  }

  const waiting = await deps.store.getSession(pickKey(workspace.id));
  const picked = waiting?.purpose === "meta-pages" ? waiting.pages.find((page) => page.id === String(form.get("page") ?? "")) : null;
  if (!picked) return redirect("/leads/meta?m=metaexpired");

  const held = await deps.store.getMetaPage(picked.id);
  if (held && held.workspaceId !== workspace.id) return redirect("/leads/meta?m=metataken");

  const meta = metaConfig(deps.config);
  const { appSecret } = meta;
  // The app must be hearing about leads at our address before a Page is worth connecting.
  if (!(await hearAboutLeads({ ...meta, store: deps.store, fetchImpl: fetchOf(deps) }))) {
    log("meta_connect_failed", { reason: "webhook" });
    return redirect("/leads/meta?m=metafailed");
  }
  const subscribed = await subscribePage({ pageId: picked.id, token: unseal(picked.token, appSecret), appSecret, fetchImpl: fetchOf(deps) });
  if (!subscribed) {
    log("meta_connect_failed", { reason: "subscribe" });
    return redirect("/leads/meta?m=metarefused");
  }
  if (workspace.metaPageId && workspace.metaPageId !== picked.id) await forgetPage(workspace, deps);
  const saved = await deps.store.saveMetaPage({ id: picked.id, name: picked.name, workspaceId: workspace.id, token: picked.token, connectedAt: new Date().toISOString() });
  if (!saved) return redirect("/leads/meta?m=metataken");
  await deps.store.saveWorkspace({ ...workspace, metaPageId: picked.id });
  await deps.store.deleteSession(pickKey(workspace.id));
  log("meta_page_connected", {});
  return redirect("/leads/meta?m=metaon");
}

/**
 * Meta's check of the address: it sends a word and expects its own number
 * back. The word is one we made a moment ago (`hearAboutLeads`), or the one
 * in the settings when the webhook was set up by hand.
 */
export async function handleMetaVerify(ctx, deps) {
  const meta = metaConfig(deps.config);
  const challenge = ctx.query?.get("hub.challenge") ?? "";
  const word = ctx.query?.get("hub.verify_token") ?? "";
  const ok = meta.available && ctx.query?.get("hub.mode") === "subscribe" && /^[\w-]{1,200}$/.test(challenge)
    && ((Boolean(meta.verifyToken) && sameText(word, meta.verifyToken)) || await ourVerifyWord(deps.store, word));
  return ok ? { status: 200, rawText: challenge } : { status: 403, body: { error: "forbidden" } };
}

/**
 * Reads one new lead and adds it. Returns what happened: "saved", "unknown"
 * (a Page nobody here has connected), "refused" (Facebook will not give it
 * to us), "unusable", or "later".
 */
async function takeLead({ leadId, pageId }, appSecret, deps) {
  const page = await deps.store.getMetaPage(pageId);
  const workspace = page ? await deps.store.getWorkspace(page.workspaceId) : null;
  if (!workspace || workspace.metaPageId !== pageId) return "unknown";

  const token = unseal(page.token, appSecret);
  const read = token ? await readLead({ leadId, token, appSecret, fetchImpl: fetchOf(deps) }) : { failed: "refused" };
  if (read.failed === "later") return "later";
  if (read.failed) {
    // The owner sees this on their page, with a button to connect again.
    if (!page.problem) await deps.store.saveMetaPage({ ...page, problem: true });
    return "refused";
  }
  if (page.problem) await deps.store.saveMetaPage({ ...page, problem: false });

  const fields = leadFromMeta(read.data, { timezone: workspace.timezone });
  const result = await deps.leads.enquire(workspace.id, fields, { meta: true, source: fields.source, timezone: workspace.timezone });
  await deps.store.saveSession(seenKey(leadId), { purpose: "meta-lead" }, SEEN_SECONDS);
  if (!result.lead) return "unusable";
  await alertQuietly(deps, workspace.id);
  return "saved";
}

export async function handleMetaWebhook(ctx, deps) {
  const meta = metaConfig(deps.config);
  if (!meta.available) {
    log("meta_not_configured", {});
    return { status: 503, body: { error: "not configured" } };
  }
  if (!verifyMetaSignature({ secret: meta.appSecret, signature: header(ctx.headers, "x-hub-signature-256"), rawBody: ctx.rawBody })) {
    log("meta_rejected", {});
    return { status: 401, body: { error: "invalid signature" } };
  }
  let payload;
  try {
    payload = JSON.parse(ctx.rawBody.toString("utf8"));
  } catch {
    return { status: 400, body: { error: "malformed JSON body" } };
  }

  const counts = {};
  let taken = 0;
  let more = false;
  for (const lead of newLeadsIn(payload)) {
    // Meta sends a delivery again when it is not sure we got it. A lead added before is not read twice.
    let what = (await deps.store.getSession(seenKey(lead.leadId))) ? "seen" : "";
    if (!what && taken >= MAX_PER_DELIVERY) {
      more = true;
      break;
    }
    if (!what) {
      taken += 1;
      what = await takeLead(lead, meta.appSecret, deps);
    }
    counts[what] = (counts[what] ?? 0) + 1;
  }
  log("meta_leads", counts);
  // Anything but 200 makes Meta send the delivery again. Leads already added are skipped then.
  return counts.later || more ? { status: 503, body: { ok: false } } : { status: 200, body: { ok: true } };
}
