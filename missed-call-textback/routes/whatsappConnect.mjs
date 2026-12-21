/**
 * Finishing an Embedded Signup, and re-testing a finished one.
 *
 *   POST /settings/whatsapp/connect   the browser hands back what Meta gave it (computer: popup)
 *   POST /settings/whatsapp/start     send this tab to Meta's dialog (phone: same tab)
 *   GET  /settings/whatsapp/callback  Meta sends that tab back here with the code
 *   POST /settings/whatsapp/test      ask Meta again whether it still works
 *   POST /settings/whatsapp/templates create any of our message templates the WABA lacks
 *   POST /settings/whatsapp/send-test send the missed-call message to a number the owner types
 *
 * Both reuse the existing machinery rather than adding a second way to do
 * anything: the same session -> membership -> role authorization as every
 * other settings route, the same `integrations.register()` (so the same
 * uniqueness rule and the same encryption), and the same `metaVerifier` —
 * which remains the ONLY thing in this codebase that can make a connection
 * CONNECTED. A completed Meta popup is not evidence; Meta answering a
 * question about the stored credentials is.
 *
 * The browser supplies `code`, `phone_number_id` and `waba_id`. None of
 * them is trusted as authority:
 *
 *   - the business comes from the membership, never from the body;
 *   - the code is worthless without our app secret, which stays here;
 *   - the number/WABA pair is proven by verification, which asks Meta
 *     whether THIS token reaches THAT number and whether THAT WABA owns
 *     it, so a forged pair fails unless the caller genuinely owns it;
 *   - and `register()` still refuses a number another business holds.
 *
 * Nothing in either response contains a credential. The connect route
 * answers JSON with a redirect target and a sentence; the test route
 * answers a redirect carrying a status marker.
 */
import { currentSession, parseCookies } from "../lib/auth.mjs";
import { resolveActor, can } from "../lib/users.mjs";
import { embeddedSignupConfig, SIGNUP_FAILURES, signupMessage, TEMPLATE_DEFINITIONS } from "../lib/embeddedSignup.mjs";
import {
  SIGNUP_STATE_COOKIE, beginSignupRedirect, consumeSignupState, signupDialogUrl, signupRedirectUri,
  signupStateCookie, clearedSignupStateCookie, signupMode,
} from "../lib/embeddedSignupRedirect.mjs";
import { escapeHtml } from "../lib/views.mjs";
import { expiryFromSeconds } from "../lib/integrations.mjs";
import { reportMissedCall } from "./missedCall.mjs";
import { log, logError } from "../lib/logger.mjs";
import { OWNER_ALERT_TEMPLATE } from "../lib/ownerAlert.mjs";
import { MAIN_NUMBER_TEMPLATE } from "../lib/mainNumber.mjs";
import { QR_PROVIDER } from "../lib/qrGateway.mjs";

const redirect = (to) => ({ status: 302, headers: { Location: to }, body: {} });

/** Signed out: `/leads` renders the sign-in form. `GET /login` does not exist. */
const SIGN_IN = "/leads";

/** A failure the browser can show verbatim — sentence only, never a Meta error. */
const refuse = (status, reason) => ({
  status,
  body: { ok: false, reason, error: signupMessage(reason), redirect: `/settings/whatsapp?e=${reason}` },
});

/** Reads the JSON body in whichever shape the environment provides it. */
function readBody(ctx) {
  if (ctx.json && typeof ctx.json === "object") return ctx.json;
  const raw = ctx.rawBody?.toString("utf8") ?? "";
  if (!raw) return {};
  try {
    return JSON.parse(raw);
  } catch {
    return Object.fromEntries(new URLSearchParams(raw));
  }
}

/** The acting user, or null. Same path as every other authenticated route. */
async function actorFor(ctx, deps) {
  const session = await currentSession(ctx, deps.store);
  return resolveActor(session, deps.accounts);
}

export async function handleWhatsappConnect(ctx, deps) {
  const actor = await actorFor(ctx, deps);
  if (!actor?.businessId) return { status: 401, body: { ok: false, error: "Sign in to connect WhatsApp." } };

  if (!can(actor.role, "manageSettings")) {
    log("settings_change_denied", { role: actor.role });
    return { status: 403, body: { ok: false, error: "Your role cannot change integration settings." } };
  }

  const signup = embeddedSignupConfig(deps.config ?? {});
  if (!signup.available || !deps.embeddedSignup) {
    return refuse(503, SIGNUP_FAILURES.NOT_CONFIGURED);
  }

  const body = readBody(ctx);
  const code = String(body.code ?? "").trim();
  let phoneNumberId = String(body.phoneNumberId ?? body.phone_number_id ?? "").trim();
  let wabaId = String(body.wabaId ?? body.waba_id ?? "").trim();

  // Logged before refusing: an abandoned or half-delivered Meta flow is
  // otherwise invisible, because the browser is the only place it shows.
  // Only when there is no code: with a code the request goes on to Meta,
  // and the line that matters is Meta's answer — Vercel's log view shows
  // just the first line a request writes.
  if (!code) {
    log("embedded_signup_incomplete", {
      businessId: actor.businessId,
      hasCode: Boolean(code),
      hasPhoneNumberId: Boolean(phoneNumberId),
      hasWabaId: Boolean(wabaId),
      // Shape only, sanitised again here: never trust the browser to have
      // kept ids or codes out of it.
      metaMessages: Array.isArray(body.seen)
        ? body.seen.slice(0, 12).map((m) => ({
            origin: String(m?.origin ?? "").replace(/[^a-z0-9.:/-]/gi, "").slice(0, 60),
            type: String(m?.type ?? "").replace(/[^A-Z0-9_ a-z-]/g, "").slice(0, 40),
            event: String(m?.event ?? "").replace(/[^A-Z0-9_ a-z-]/g, "").slice(0, 40),
          }))
        : [],
    });
  }
  if (!code) return refuse(400, SIGNUP_FAILURES.MISSING_CODE);

  // The page that opened Meta's dialog, as candidates for the redirect_uri
  // Meta bound the code to. Only this deployment's own /settings/whatsapp
  // address is ever forwarded — a URL from the request body is otherwise
  // attacker-chosen text sent to Meta alongside our app secret.
  const base = String(deps.config?.WEBHOOK_BASE_URL ?? "").replace(/\/$/, "");
  const pageUrl = String(body.pageUrl ?? "");
  const redirectUris = [];
  // The redirect_uri Meta's own dialog was opened with, as read by the page.
  // Accepted only when it is one of Meta's relay addresses: it is sent to
  // Meta next to our app secret, so nothing else may ride in this field.
  const dialogRedirect = String(body.dialogRedirectUri ?? "");
  if (dialogRedirect.length < 1200 && /^https:\/\/([a-z0-9-]+\.)*facebook\.com\//.test(dialogRedirect)) {
    redirectUris.push(dialogRedirect, dialogRedirect.split("#")[0]);
  }
  if (base) {
    const settingsUrl = `${base}/settings/whatsapp`;
    if (pageUrl.startsWith(settingsUrl) && pageUrl.length < 300) redirectUris.push(pageUrl);
    redirectUris.push(settingsUrl, `${settingsUrl}/`, `${base}/`);
  }

  const done = await completeSignup(deps, actor, {
    via: "popup",
    code,
    exchange: { redirectUris: [...new Set(redirectUris)] },
    phoneNumberId,
    wabaId,
    coexistenceHint: body.coexistence === true,
  });
  if (!done.ok) return refuse(done.status, done.reason);

  // Safe metadata only. No token, no code, no WABA id — the settings page
  // reads the stored record for everything it displays.
  return {
    status: 200,
    body: {
      ok: done.verified,
      connected: done.verified,
      redirect: done.redirect,
      displayPhoneNumber: done.displayPhoneNumber,
    },
  };
}

/**
 * POST /settings/whatsapp/start — the same-tab flow phones use.
 *
 * A plain form post from either connect button (`mode` = "app" or "api"),
 * so it also works with no JavaScript at all. The signed-in owner's own
 * tab is sent to Meta's dialog; Meta sends it back to the callback below.
 * See lib/embeddedSignupRedirect.mjs for why phones cannot use the popup.
 */
export async function handleWhatsappConnectStart(ctx, deps) {
  const actor = await actorFor(ctx, deps);
  if (!actor?.businessId) return redirect(SIGN_IN);

  if (!can(actor.role, "manageSettings")) {
    log("settings_change_denied", { role: actor.role });
    return redirect("/settings/whatsapp");
  }

  const signup = embeddedSignupConfig(deps.config ?? {});
  const redirectUri = signupRedirectUri(deps.config ?? {});
  if (!signup.available || !deps.embeddedSignup || !redirectUri) {
    return redirect(`/settings/whatsapp?e=${SIGNUP_FAILURES.NOT_CONFIGURED}`);
  }

  const mode = signupMode(new URLSearchParams(ctx.rawBody?.toString("utf8") ?? "").get("mode"));
  const { state } = await beginSignupRedirect(deps.store, {
    businessId: actor.businessId,
    userId: actor.user?.id ?? null,
    mode,
  });
  log("embedded_signup_redirect_started", { businessId: actor.businessId, mode });

  return {
    status: 302,
    headers: {
      Location: signupDialogUrl({
        appId: signup.appId, configId: signup.configId, graphVersion: signup.graphVersion,
        redirectUri, state, mode,
      }),
      "Set-Cookie": signupStateCookie(state),
      "Cache-Control": "no-store",
    },
    body: {},
  };
}

/**
 * GET /settings/whatsapp/callback — Meta sends the owner's tab back here.
 *
 * The query carries `state` and either `code` or Meta's `error`. The
 * session cookie is SameSite=Strict and is not sent on a navigation that
 * began on facebook.com, so the business comes from the state record that
 * the signed-in start request wrote, checked against this browser's state
 * cookie, and the membership and role are checked again here.
 *
 * Always answers with a small page that moves on to /settings/whatsapp
 * (not a 302: the Strict session cookie would be left off that request
 * too, and the owner would land on the sign-in page). That page replaces
 * its own address, which holds the code, and sends no Referer.
 */
export async function handleWhatsappConnectCallback(ctx, deps) {
  let target;
  try {
    target = await finishSignupRedirect(ctx, deps);
  } catch (err) {
    // Never let this throw to the request handler, whose error log would
    // record the URL, and with it the code.
    logError("embedded_signup_redirect_error", err, {});
    target = `/settings/whatsapp?e=${SIGNUP_FAILURES.EXCHANGE_FAILED}`;
  }
  return {
    status: 200,
    headers: {
      "Set-Cookie": clearedSignupStateCookie(),
      "Cache-Control": "no-store",
      "Referrer-Policy": "no-referrer",
    },
    html: continuePage(target),
  };
}

/** The settings address to continue to, with one fixed marker. */
async function finishSignupRedirect(ctx, deps) {
  const failed = (reason) => `/settings/whatsapp?e=${reason}`;
  const query = ctx.query ?? new URLSearchParams();

  const state = query.get("state") ?? "";
  const cookieState = parseCookies(ctx.headers?.cookie)[SIGNUP_STATE_COOKIE] ?? "";
  // Spent only when this browser holds the matching cookie, so a stray or
  // forged callback cannot burn a real attempt in progress.
  const record = state && state === cookieState ? await consumeSignupState(deps.store, state) : null;
  if (!record) {
    log("embedded_signup_redirect_failed", { reason: "state", hasState: Boolean(state), hasCookie: Boolean(cookieState) });
    return failed(SIGNUP_FAILURES.EXPIRED);
  }

  // The start request was signed in and allowed; this re-checks that it
  // still is, from the stored membership, never from the request.
  const actor = await resolveActor({ businessId: record.businessId, userId: record.userId }, deps.accounts);
  if (!actor?.businessId || actor.businessId !== record.businessId || !can(actor.role, "manageSettings")) {
    log("embedded_signup_redirect_failed", { reason: "membership", businessId: record.businessId });
    return failed(SIGNUP_FAILURES.EXPIRED);
  }

  const signup = embeddedSignupConfig(deps.config ?? {});
  const redirectUri = signupRedirectUri(deps.config ?? {});
  if (!signup.available || !deps.embeddedSignup || !redirectUri) return failed(SIGNUP_FAILURES.NOT_CONFIGURED);

  const code = String(query.get("code") ?? "").trim();
  if (!code) {
    // Meta's own refusal (the owner pressed Cancel, or Meta stopped the
    // flow). Its reason words are logged; its description is not shown.
    const metaError = String(query.get("error_reason") || query.get("error") || "").replace(/[^a-z0-9_]/gi, "").slice(0, 40);
    log("embedded_signup_incomplete", {
      businessId: actor.businessId,
      via: "redirect",
      mode: record.mode,
      hasCode: false,
      metaError: metaError || null,
    });
    return failed(metaError ? SIGNUP_FAILURES.CANCELLED : SIGNUP_FAILURES.MISSING_CODE);
  }

  const done = await completeSignup(deps, actor, {
    via: "redirect",
    code,
    exchange: { redirectUri },
    coexistenceHint: record.mode === "app",
  });
  return done.ok ? done.redirect : failed(done.reason);
}

/**
 * Everything after Meta has handed back a code, for both ways of getting
 * one: exchange it, find the number if the browser could not say, set the
 * number up, store it encrypted against THIS business, and ask Meta
 * whether it works. Returns `{ ok: false, status, reason }` for a refusal
 * before anything is stored, else `{ ok: true, verified, redirect, ... }`.
 */
async function completeSignup(deps, actor, {
  via, code, exchange, phoneNumberId = "", wabaId = "", coexistenceHint = false,
}) {
  const stop = (status, reason) => ({ ok: false, status, reason });

  const exchanged = await deps.embeddedSignup.exchangeCode(code, exchange);
  if (!exchanged.ok) {
    log("embedded_signup_failed", {
      businessId: actor.businessId,
      via,
      reason: exchanged.reason,
      idsFromBrowser: Boolean(phoneNumberId && wabaId),
      metaCode: exchanged.meta?.code ?? null,
      metaSubcode: exchanged.meta?.subcode ?? null,
      metaMessage: exchanged.meta?.message ?? null,
    });
    return stop(exchanged.reason === SIGNUP_FAILURES.NETWORK_ERROR ? 502 : 400, exchanged.reason);
  }
  const accessToken = exchanged.accessToken;

  // The browser did not say which number was chosen. Ask Meta what this
  // token was actually granted instead of guessing. Exactly one usable
  // number is connected; anything else is refused, because picking one of
  // several is exactly the assumption that files one tenant's traffic
  // under another.
  if ((!phoneNumberId || !wabaId) && deps.embeddedSignup.discoverAssets) {
    const found = await deps.embeddedSignup.discoverAssets(accessToken);
    const candidates = found.candidates ?? [];
    const free = [];
    const takenElsewhere = [];
    for (const c of candidates) {
      const owner = await deps.integrations.byPhoneNumberId?.(c.phoneNumberId);
      if (owner && owner.businessId !== actor.businessId) takenElsewhere.push(c);
      else free.push(c);
    }
    log("embedded_signup_discovered", {
      businessId: actor.businessId,
      ok: Boolean(found.ok),
      wabaCount: found.wabaCount ?? 0,
      numbers: candidates.length,
      free: free.length,
      takenElsewhere: takenElsewhere.length,
    });
    if (free.length === 1) {
      phoneNumberId = free[0].phoneNumberId;
      wabaId = free[0].wabaId;
    } else if (free.length === 0 && takenElsewhere.length > 0) {
      return stop(409, SIGNUP_FAILURES.NUMBER_TAKEN);
    } else {
      return stop(400, SIGNUP_FAILURES.MISSING_ASSETS);
    }
  }
  if (!phoneNumberId || !wabaId) return stop(400, SIGNUP_FAILURES.MISSING_ASSETS);

  // A number that stays on the owner's WhatsApp Business app ("coexistence")
  // is already registered, and Meta says not to register it again. Meta's
  // own answer decides; which button the owner pressed is only the fallback.
  const onApp = deps.embeddedSignup.isOnBusinessApp
    ? await deps.embeddedSignup.isOnBusinessApp(phoneNumberId, accessToken)
    : null;
  const coexistence = onApp ?? coexistenceHint === true;

  // Both best-effort, both reported. Neither can make a connection
  // CONNECTED and neither failing is allowed to discard a token the
  // customer just authorised — verification below is the judge.
  const registered = coexistence
    ? { ok: false, skipped: true, coexistence: true }
    : await deps.embeddedSignup.registerNumber(phoneNumberId, accessToken);
  const subscribed = await deps.embeddedSignup.subscribeApp(wabaId, accessToken);

  // Coexistence numbers must start the contacts and chat-history syncs
  // within 24 hours of onboarding, or the owner has to do it all again.
  // Started straight away, best-effort, and only ever once per connection.
  let synced = null;
  if (coexistence && deps.embeddedSignup.startAppSync) {
    const contacts = await deps.embeddedSignup.startAppSync(phoneNumberId, accessToken, "smb_app_state_sync");
    const history = await deps.embeddedSignup.startAppSync(phoneNumberId, accessToken, "history");
    synced = { contacts: Boolean(contacts.ok), history: Boolean(history.ok) };
  }
  const described = await deps.embeddedSignup.describeNumber(phoneNumberId, accessToken);

  let integration;
  try {
    integration = await deps.integrations.register({
      businessId: actor.businessId,
      phoneNumberId,
      wabaId,
      displayPhoneNumber: described.displayPhoneNumber,
      accessToken,
      // Not collected and not needed per business: Meta signs webhooks
      // with the APP secret and verifies the callback with the app's own
      // verify token, both of which belong to this platform's Meta app.
      // Storing empty strings is the honest record of that.
      appSecret: "",
      verifyToken: "",
      status: "CONFIGURED",
      // Embedded Signup tokens expire (60 days); recorded so sends can
      // refresh ahead of it and the settings page can warn.
      tokenExpiresAt: expiryFromSeconds(exchanged.expiresIn),
      coexistence,
    });
    log("integration_registered", { businessId: actor.businessId, via: "embedded_signup", flow: via });
  } catch (err) {
    logError("integration_register_failed", err, { businessId: actor.businessId, via: "embedded_signup", flow: via });
    return stop(409, SIGNUP_FAILURES.NUMBER_TAKEN);
  }

  // The customer's own WABA needs the missed-call template before a single
  // send can work. Submitting it is best-effort and only a REQUEST: Meta's
  // approval follows in minutes to a day, so this records what was asked,
  // never that it is usable.
  const templateName = deps.config?.WHATSAPP_MISSED_CALL_TEMPLATE || "missed_call_immediate";
  let template = { ok: false, skipped: true };
  if (deps.embeddedSignup.ensureTemplate) {
    template = await deps.embeddedSignup.ensureTemplate(wabaId, accessToken, {
      name: templateName,
      language: deps.config?.WHATSAPP_TEMPLATE_LANGUAGE || "en",
    });
    if (!template.skipped && deps.integrations.noteTemplate) {
      integration = await deps.integrations.noteTemplate(integration, {
        name: templateName,
        state: template.ok ? (template.existing ? "existing" : "submitted") : "failed",
      });
    }
    // The owner's lead alert needs its own template: plain text never
    // reaches an owner who hasn't messaged the business number in the last
    // 24 hours. Best-effort like the one above; until Meta approves it,
    // alerts fall back to text (lib/ownerAlert.mjs).
    const alert = await deps.embeddedSignup.ensureTemplate(wabaId, accessToken, {
      name: OWNER_ALERT_TEMPLATE,
      language: deps.config?.WHATSAPP_TEMPLATE_LANGUAGE || "en",
    });
    if (!alert.ok && !alert.skipped) log("owner_alert_template_failed", { businessId: actor.businessId });
    // Requested for everyone, used only by a business that saves a main
    // number (lib/mainNumber.mjs). Asking now means it is usually approved
    // by the time a second number is connected and the main one saved.
    const main = await deps.embeddedSignup.ensureTemplate(wabaId, accessToken, {
      name: MAIN_NUMBER_TEMPLATE,
      language: deps.config?.WHATSAPP_TEMPLATE_LANGUAGE || "en",
    });
    if (!main.ok && !main.skipped) log("main_number_template_failed", { businessId: actor.businessId });
  }

  const result = await verifyStored(deps, integration, {
    phoneNumberId,
    wabaId,
    accessToken,
    businessId: actor.businessId,
  });

  log("embedded_signup_completed", {
    businessId: actor.businessId,
    via,
    verified: result.ok,
    registered: registered.ok,
    registerSkipped: Boolean(registered.skipped),
    coexistence,
    synced,
    subscribed: subscribed.ok,
    template: template.skipped ? "skipped" : template.ok ? (template.existing ? "existing" : "submitted") : "failed",
  });

  return {
    ok: true,
    verified: result.ok,
    redirect: `/settings/whatsapp?v=${encodeURIComponent(result.ok ? "ok" : result.reason)}`,
    displayPhoneNumber: described.displayPhoneNumber,
  };
}

/**
 * The page the callback answers with: it moves straight on to `location`
 * (a fixed /settings/whatsapp address with one marker) and replaces the
 * callback's own address in history, because that address holds the code.
 */
function continuePage(location) {
  const href = escapeHtml(location);
  return `<!doctype html>
<html lang="en"><head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="robots" content="noindex, nofollow">
<meta name="referrer" content="no-referrer">
<meta http-equiv="refresh" content="0;url=${href}">
<title>Connecting WhatsApp</title>
</head><body style="font-family:system-ui,sans-serif;padding:40px;text-align:center">
<p>Finishing your WhatsApp connection… <a href="${href}">Continue</a></p>
<script>location.replace(${JSON.stringify(location).replace(/</g, "\\u003c")});</script>
</body></html>`;
}

/**
 * POST /settings/whatsapp/test — re-verify what is already stored.
 *
 * Exists so "Test Connection" means something: it decrypts the stored
 * credentials in memory, asks Meta the same two questions as the original
 * verification, and updates the persisted status either way. The customer
 * never re-enters anything, and nothing is displayed back to them beyond
 * the outcome sentence.
 */
export async function handleWhatsappTest(ctx, deps) {
  const actor = await actorFor(ctx, deps);
  if (!actor?.businessId) return redirect(SIGN_IN);

  if (!can(actor.role, "manageSettings")) {
    log("settings_change_denied", { role: actor.role });
    return redirect("/settings/whatsapp");
  }

  const integration = await deps.integrations.forBusiness(actor.businessId);
  if (!integration?.phoneNumberId) {
    return redirect(`/settings/whatsapp?e=${SIGNUP_FAILURES.MISSING_ASSETS}`);
  }

  // The unofficial QR route has no Meta to ask. Its evidence is the
  // gateway holding a live linked session for this business.
  if (integration.provider === QR_PROVIDER) {
    const reply = deps.qrGateway ? await deps.qrGateway.status(actor.businessId) : { ok: false };
    const live = reply.ok && reply.body?.status?.state === "connected";
    if (live) await deps.integrations.markVerified(integration);
    else await deps.integrations.markVerificationFailed(integration, "whatsapp_offline");
    log(live ? "integration_verified" : "integration_verification_failed", { businessId: actor.businessId, provider: QR_PROVIDER });
    return redirect(`/settings/whatsapp?v=${live ? "qrok" : "whatsapp_offline"}`);
  }

  const secrets = deps.integrations.secretsOf(integration);
  const result = await verifyStored(deps, integration, {
    phoneNumberId: integration.phoneNumberId,
    wabaId: integration.wabaId,
    accessToken: secrets?.accessToken ?? "",
    businessId: actor.businessId,
  });

  return redirect(`/settings/whatsapp?v=${encodeURIComponent(result.ok ? "ok" : result.reason)}`);
}

/**
 * POST /settings/whatsapp/templates — create the message templates this
 * platform knows the wording of, in the connected business's own WABA.
 *
 * Connecting already asks for the missed-call template, but that request
 * is best-effort and the only way to retry it was to connect all over
 * again. This asks for every template in TEMPLATE_DEFINITIONS; one Meta
 * already has is reported as existing, never as an error.
 *
 * Creating a template only SUBMITS it — Meta approves it afterwards — so
 * the redirect carries three counts and the page says "sent for approval",
 * never "ready". No template name, WABA id or token is put in the URL.
 */
export async function handleWhatsappTemplates(ctx, deps) {
  const actor = await actorFor(ctx, deps);
  if (!actor?.businessId) return redirect(SIGN_IN);

  if (!can(actor.role, "manageSettings")) {
    log("settings_change_denied", { role: actor.role });
    return redirect("/settings/whatsapp");
  }

  const integration = await deps.integrations.forBusiness(actor.businessId);
  if (!integration?.wabaId || !deps.embeddedSignup?.ensureTemplate) {
    return redirect(`/settings/whatsapp?e=${SIGNUP_FAILURES.MISSING_ASSETS}`);
  }

  const accessToken = deps.integrations.secretsOf(integration)?.accessToken ?? "";
  const language = deps.config?.WHATSAPP_TEMPLATE_LANGUAGE || "en";
  const missedCallTemplate = deps.config?.WHATSAPP_MISSED_CALL_TEMPLATE || "missed_call_immediate";

  const counts = { submitted: 0, existing: 0, failed: 0 };
  let current = integration;
  for (const name of Object.keys(TEMPLATE_DEFINITIONS)) {
    const result = await deps.embeddedSignup.ensureTemplate(integration.wabaId, accessToken, { name, language });
    const state = result.ok ? (result.existing ? "existing" : "submitted") : "failed";
    counts[state] += 1;
    // The settings page reports on the one template sends depend on.
    if (name === missedCallTemplate && deps.integrations.noteTemplate) {
      current = await deps.integrations.noteTemplate(current, { name, state });
    }
  }

  log("whatsapp_templates_requested", { businessId: actor.businessId, ...counts });
  return redirect(`/settings/whatsapp?t=${counts.submitted}.${counts.existing}.${counts.failed}`);
}

/**
 * POST /settings/whatsapp/send-test — "show me what my callers get".
 *
 * Sends the business's own missed-call template to a number the signed-in
 * owner types, through reportMissedCall() — the same path the phone
 * automation uses, so the 10-minute dedupe, the plan allowance and the
 * usage count all apply. It is a real send, and the page says so.
 *
 * The number travels in the form body and is never put in the redirect;
 * the URL carries one marker from a fixed list.
 */
/**
 * Meta's error code for a refused send, turned into one of the fixed
 * markers the settings page explains. An owner who sees "did not accept"
 * cannot act on it; "add this number to the test list" they can.
 */
const META_SEND_ERRORS = {
  131030: "allowlist", // Meta's free test number: recipient not on its allowed list
  131026: "notwa", // recipient is not on WhatsApp / cannot receive
  132000: "template", // template parameter mismatch
  132001: "template", // template does not exist / not approved in this language
  132015: "template", // template paused
  132016: "template", // template disabled
  131042: "payment", // no valid payment method on the WhatsApp account
  133010: "unregistered", // the business number is not registered with Cloud API
  190: "token", // access token expired or revoked
  10: "access", // the app no longer has permission for this action
  200: "access", // permission error: the token lost access to this asset
  131056: "busy", // too many messages to this pair in a short time
  130429: "busy", // throughput limit
};

/**
 * Code 100 is Meta's catch-all "invalid parameter". Only subcode 33 —
 * "object does not exist, cannot be loaded due to missing permissions" on
 * the business's own phone number ID — means the connection lost access;
 * any other 100 stays generic rather than sending the owner to reconnect
 * for what may be a bad request.
 */
const META_SEND_SUBCODE_ERRORS = {
  "100:33": "access",
};

export function testFailureMarker(metaCode, metaSubcode) {
  if (metaCode === "qr_not_connected") return "qroffline";
  const bySubcode = META_SEND_SUBCODE_ERRORS[`${Number(metaCode)}:${Number(metaSubcode)}`];
  return bySubcode ?? META_SEND_ERRORS[Number(metaCode)] ?? "failed";
}

export async function handleWhatsappSendTest(ctx, deps) {
  const actor = await actorFor(ctx, deps);
  if (!actor?.businessId) return redirect(SIGN_IN);

  if (!can(actor.role, "manageSettings")) {
    log("settings_change_denied", { role: actor.role });
    return redirect("/settings/whatsapp");
  }

  const business = deps.businesses?.byId(actor.businessId) ?? null;
  if (!business) return redirect("/settings/whatsapp");

  const typed = new URLSearchParams(ctx.rawBody?.toString("utf8") ?? "").get("number") ?? "";
  const callerNumber = typed.replace(/[\s()-]/g, "");

  const result = await reportMissedCall(business, { callerNumber }, deps, { saveUnsent: false });
  const body = result.body ?? {};
  const outcome = body.sent ? "sent"
    : body.deduped ? "wait"
    : body.reason ? "own"
    : result.status === 400 ? "number"
    : result.status === 402 ? "limit"
    : result.status === 503 ? "unconnected"
    : testFailureMarker(body.metaError?.code, body.metaError?.subcode);

  log("whatsapp_test_message", {
    businessId: actor.businessId, outcome,
    metaCode: body.metaError?.code ?? null, metaSubcode: body.metaError?.subcode ?? null,
  });
  return redirect(`/settings/whatsapp?m=${outcome}`);
}

/**
 * Ask Meta, then record what Meta said.
 *
 * Shared by both routes so a connection made through Embedded Signup and
 * one made through Advanced Setup reach CONNECTED by exactly the same
 * evidence. With no verifier wired the integration stays CONFIGURED —
 * assuming success because we could not check is how a broken connection
 * gets reported as working.
 */
async function verifyStored(deps, integration, { phoneNumberId, wabaId, accessToken, businessId }) {
  if (!deps.metaVerifier) {
    log("integration_verification_skipped", { businessId, reason: "no verifier wired" });
    return { ok: false, reason: "not_verified" };
  }

  const result = await deps.metaVerifier.verify({ phoneNumberId, wabaId, accessToken });

  if (result.ok) {
    await deps.integrations.markVerified(integration);
    log("integration_verified", { businessId });
    return { ok: true, reason: null };
  }

  await deps.integrations.markVerificationFailed(integration, result.reason);
  log("integration_verification_failed", {
    businessId,
    reason: result.reason,
    metaCode: result.meta?.code ?? null,
    metaMessage: result.meta?.message ?? null,
  });
  return { ok: false, reason: result.reason };
}
