/**
 * Self-service accounts, onboarding and settings.
 *
 * Authorization is always: session -> membership -> role. A businessId or
 * role arriving in a request body is ignored entirely rather than
 * checked, because the only safe way to handle client-supplied authority
 * is not to read it.
 */
import { signInFirst, currentSession, createSession, sessionCookie, loginRateLimited, COOKIE_NAME, parseCookies } from "../lib/auth.mjs";
import { resolveActor, can, isValidRole, isValidEmail, isAcceptablePassword, normaliseEmail } from "../lib/users.mjs";
import { businessRecord, onboardingStatus } from "../lib/businesses.mjs";
import { publicView, integrationState, PHONE_NUMBER_CLAIMED } from "../lib/integrations.mjs";
import { VERIFIED_MESSAGE, FAILURE_MESSAGES } from "../lib/metaVerify.mjs";
import { embeddedSignupConfig, signupMessage } from "../lib/embeddedSignup.mjs";
import { googleSignInAvailable } from "../lib/googleAuth.mjs";
import { withAnalytics } from "../lib/analytics.mjs";
import { supportWhatsAppDigits } from "./whatsappAssist.mjs";
import {
  signupPage, onboardingPage, whatsappSettingsPage, teamSettingsPage,
} from "../lib/settingsViews.mjs";
import { log, logError } from "../lib/logger.mjs";
import { notifyFounder, shortLabel } from "../lib/founderAlert.mjs";
import { toE164 } from "../lib/phone.mjs";
import { referralCookieFor, referralFromRequest, clearedReferralCookie, withCookie } from "../lib/referrals.mjs";
import { qrOfferedTo, actorEmail, QR_FAILURE_MESSAGES } from "../lib/qrGateway.mjs";
import crypto from "node:crypto";

const redirect = (to) => ({ status: 302, headers: { Location: to }, body: {} });

/**
 * Where a signed-out visitor is sent.
 *
 * NOT `/login`: that route is POST-only, so redirecting a browser there
 * produced a bare 404 for anyone who followed a settings link while
 * signed out — including the "Connect WhatsApp" link this product now
 * puts in front of every new customer. `/leads` renders the sign-in form
 * (lib/views.mjs), which is what the landing page has always linked to
 * for exactly the same reason.
 */
const SIGN_IN = "/leads";

const formOf = (ctx) => new URLSearchParams(ctx.rawBody?.toString("utf8") ?? "");

/** Resolves the acting user/business/role, or null. */
async function actorFor(ctx, { store, accounts }) {
  const session = await currentSession(ctx, store);
  return resolveActor(session, accounts);
}

// ---------------------------------------------------------------- signup

export function handleSignupGet(ctx, deps) {
  // A marketer's ?ref= link remembers their code until onboarding.
  return withCookie({ status: 200, html: withAnalytics(signupPage({ google: googleSignInAvailable(deps?.config) }), deps?.config) }, referralCookieFor(ctx));
}

export async function handleSignupPost(ctx, deps) {
  const { store, accounts } = deps;

  if (await loginRateLimited(ctx, store)) {
    return { status: 429, html: signupPage({ error: "Too many attempts. Try again later.", google: googleSignInAvailable(deps.config) }) };
  }

  const form = formOf(ctx);
  const email = form.get("email") ?? "";
  const password = form.get("password") ?? "";

  if (!isValidEmail(email)) return { status: 400, html: signupPage({ error: "Enter a valid email address.", email, google: googleSignInAvailable(deps.config) }) };
  if (!isAcceptablePassword(password)) {
    return { status: 400, html: signupPage({ error: "Password must be at least 10 characters.", email, google: googleSignInAvailable(deps.config) }) };
  }

  const user = await accounts.signUp({ email, password });
  if (!user) {
    // Deliberately the same message whether the email is taken or the
    // input was rejected — signup must not reveal who already has an account.
    return { status: 400, html: signupPage({ error: "Could not create that account.", email, google: googleSignInAvailable(deps.config) }) };
  }

  const sessionId = await createSession(store, null, { userId: user.id });
  log("account_created", {});
  return { status: 302, headers: { Location: "/onboarding", "Set-Cookie": sessionCookie(sessionId) }, body: {} };
}

// ------------------------------------------------------------ onboarding

export async function handleOnboardingGet(ctx, deps) {
  const session = await currentSession(ctx, deps.store);
  if (!session?.userId) return redirect("/signup");

  // Only bounce to the dashboard when it will actually accept this session;
  // otherwise /leads sends them straight back here and the browser loops.
  if (await resolveActor(session, deps.accounts)) return redirect("/leads");
  return { status: 200, html: onboardingPage() };
}

export async function handleOnboardingPost(ctx, deps) {
  const { store, accounts } = deps;
  const session = await currentSession(ctx, store);
  if (!session?.userId) return redirect("/signup");

  const user = await store.getUser(session.userId);
  if (!user) return redirect("/signup");

  const form = formOf(ctx);
  const name = (form.get("name") ?? "").trim();
  const ownerName = (form.get("ownerName") ?? "").trim();
  const ownerWhatsAppRaw = (form.get("ownerWhatsApp") ?? "").trim();
  // The template's {{owner_name}} cannot be empty (Meta rejects it, so no
  // missed-call message would ever send), and the alert number is where
  // every lead goes, so both are required here rather than discovered on
  // the first real missed call.
  const ownerWhatsApp = toE164(ownerWhatsAppRaw);
  const values = Object.fromEntries(
    ["name", "industry", "businessPhone", "ownerName", "ownerWhatsApp", "areas", "services", "timezone"]
      .map((k) => [k, (form.get(k) ?? "").trim()])
  );
  const fail = (error) => ({ status: 400, html: onboardingPage({ error, values }) });
  if (!name) return fail("Business name is required.");
  if (!ownerName) return fail("Owner name is required. Customers are told this person will call them back.");
  if (!ownerWhatsAppRaw) return fail("Enter the WhatsApp number where lead alerts should go.");
  if (!ownerWhatsApp) return fail("That WhatsApp number doesn't look right. Use the full number, e.g. +919876543210.");

  const business = businessRecord({
    // Server-generated: a client cannot choose a business id and so cannot
    // collide with, or impersonate, an existing tenant.
    id: crypto.randomUUID(),
    name,
    industry: (form.get("industry") ?? "").trim(),
    businessPhone: (form.get("businessPhone") ?? "").trim(),
    timezone: (form.get("timezone") ?? "Asia/Kolkata").trim(),
    ownerName,
    // E.164 ("9985324880" -> "+919985324880"), validated above.
    ownerWhatsApp,
    areas: (form.get("areas") ?? "").split(",").map((s) => s.trim()).filter(Boolean),
    services: (form.get("services") ?? "").split(",").map((s) => s.trim()).filter(Boolean),
    // Which marketer's link this signup came through, from the cookie set
    // when they opened it. Never from the form, so it can't be typed in.
    referralCode: referralFromRequest(ctx),
  });

  await accounts.createBusinessFor(user, business);

  // Re-issue the session now bound to the business the user just created.
  const sessionId = await createSession(store, business.id, { userId: user.id });
  log("business_created", { businessId: business.id, referralCode: business.referralCode || null });
  const trade = shortLabel(business.industry);
  await notifyFounder(deps, {
    id: `business_created:${business.id}`,
    text: `MissedCall: a new business signed up${trade ? ` (${trade})` : ""}. Their next step is to connect WhatsApp.`,
  });

  const done = { status: 302, headers: { Location: "/settings/whatsapp", "Set-Cookie": sessionCookie(sessionId) }, body: {} };
  // The code has been used; drop it so it can't land on a second business.
  return business.referralCode ? withCookie(done, clearedReferralCookie()) : done;
}

// ------------------------------------------------- WhatsApp settings UI

export async function handleWhatsappSettingsGet(ctx, deps) {
  const actor = await actorFor(ctx, deps);
  if (!actor) return signInFirst("whatsapp");
  return { status: 200, html: await whatsappSettingsHtml(ctx, deps, actor) };
}

/**
 * The WhatsApp settings page for `actor`, exactly as GET renders it.
 *
 * The POST error responses render through here too. They used to build
 * the page from `{ error }` alone, which dropped the actor's role, so an
 * ADMIN whose save failed was told they were STAFF and lost the very
 * form they needed to correct the mistake.
 */
async function whatsappSettingsHtml(ctx, deps, actor, { error } = {}) {
  const business = deps.businesses?.byId(actor.businessId) ?? null;
  const integration = await deps.integrations.forBusiness(actor.businessId);

  // The state shown is the state stored. It is not re-derived from the
  // business record, and it is certainly not read back out of the markup.
  const connection = integrationState(integration);

  return whatsappSettingsPage({
    business,
    // Safe metadata only — publicView never carries a credential, not
    // even the ciphertext.
    integration: publicView(integration),
    status: connection,
    onboarding: onboardingStatus(business ?? {}, { connection }),
    verification: verificationNotice(ctx.query?.get("v")),
    templates: templatesNotice(ctx.query?.get("t")),
    testMessage: testMessageNotice(ctx.query?.get("m")),
    // A Meta flow that didn't finish, as one of OUR sentences. The
    // marker is looked up in a fixed table, so a crafted ?e= can only
    // produce a message this codebase already contains.
    failure: ctx.query?.get("e") ? signupMessage(ctx.query.get("e")) : null,
    // The two public identifiers the browser needs to open Meta's flow,
    // plus whether it can be opened at all. No secret is in here.
    signup: embeddedSignupConfig(deps.config ?? {}),
    // "We'll set it up for you": the saved request, the outcome marker
    // from the assist POST (looked up in a fixed table), and the support
    // WhatsApp number when one is configured.
    assist: {
      request: business?.setupRequest ?? null,
      notice: ctx.query?.get("a") ?? null,
      supportDigits: supportWhatsAppDigits(deps.config),
    },
    canManage: can(actor.role, "manageSettings"),
    role: actor.role,
    actor,
    error,
    // The unofficial QR-code option: offered only with the flag on, a
    // gateway wired, and this business on the allow-list. `q` is one of a
    // fixed set of markers.
    qr: {
      available: Boolean(deps.qrGateway) && qrOfferedTo(deps.config ?? {}, {
        businessId: actor.businessId, email: await actorEmail(actor, deps.store),
      }),
      notice: ctx.query?.get("q") ?? null,
      polling: ctx.query?.get("q") === "started",
    },
  });
}

/**
 * Turns the ?t= marker left by the templates route into three counts.
 * Anything that is not exactly "n.n.n" is ignored, so a crafted value can
 * only ever produce small numbers in one of our own sentences.
 */
function templatesNotice(marker) {
  const m = /^(\d{1,2})\.(\d{1,2})\.(\d{1,2})$/.exec(String(marker ?? ""));
  if (!m) return null;
  return { submitted: Number(m[1]), existing: Number(m[2]), failed: Number(m[3]) };
}

/** What the "Send test message" button did, as one of our own sentences. */
const TEST_MESSAGE_OUTCOMES = {
  sent: { ok: true, message: "Test message sent. It should arrive on WhatsApp within a few seconds." },
  wait: { ok: false, message: "A message went to that number in the last 10 minutes, so this one was not sent. Try again later." },
  own: { ok: false, message: "That is the number your leads are sent to, so no message was sent. Use a different number." },
  number: { ok: false, message: "Enter the number with its country code, for example +919876543210." },
  limit: { ok: false, message: "Your plan's monthly message limit has been reached, so the test was not sent." },
  unconnected: { ok: false, message: "WhatsApp is not connected for this business yet, so nothing could be sent." },
  failed: { ok: false, message: "WhatsApp did not accept the message. Check that the number is on WhatsApp and try again." },
  // The specific reasons Meta gives, said so the owner knows what to do.
  allowlist: { ok: false, message: "This is Meta's free test number, which can only message up to 5 numbers you add first. In Meta for Developers, open your app, then WhatsApp > API Setup > To > Manage phone number list, add the number and verify it. Or connect your real business number, which can message anyone." },
  notwa: { ok: false, message: "That number isn't on WhatsApp, or can't receive messages right now. Try a number that uses WhatsApp." },
  template: { ok: false, message: "Your missed-call message isn't approved by Meta yet. Press Create message templates, then try again once Meta approves it (usually within minutes, sometimes up to a day)." },
  payment: { ok: false, message: "Meta needs a payment method on your WhatsApp account before it sends this message. Open business.facebook.com/wa/manage/home and press Add payment method, then try again." },
  unregistered: { ok: false, message: "Your WhatsApp number isn't fully registered with Meta yet. Press Test Connection, or connect WhatsApp again." },
  token: { ok: false, message: "Your WhatsApp connection has expired. Connect WhatsApp again to renew it." },
  access: { ok: false, message: "MissedCall has lost permission to send from your WhatsApp number, so missed callers are not getting messages. Press Test Connection, then Connect WhatsApp and log in with the Facebook account that owns your WhatsApp Business account. Choose your existing number from the list. Your leads and settings are kept." },
  busy: { ok: false, message: "Too many messages went to that number in a short time. Wait a few minutes and try again." },
  qroffline: { ok: false, message: "MissedCall isn't connected to your WhatsApp right now, so nothing was sent. Press Reconnect, then try again." },
};

function testMessageNotice(marker) {
  return Object.hasOwn(TEST_MESSAGE_OUTCOMES, marker ?? "") ? TEST_MESSAGE_OUTCOMES[marker] : null;
}

/** Turns the ?v= marker left by a redirect back into something readable. */
function verificationNotice(code) {
  if (!code) return null;
  if (code === "ok") return { ok: true, message: VERIFIED_MESSAGE };
  if (code === "qrok") return { ok: true, message: "MissedCall is linked to your WhatsApp and running." };
  return { ok: false, message: FAILURE_MESSAGES[code] ?? QR_FAILURE_MESSAGES[code] ?? "Verification failed." };
}

export async function handleWhatsappSettingsPost(ctx, deps) {
  const actor = await actorFor(ctx, deps);
  if (!actor) return redirect(SIGN_IN);

  if (!can(actor.role, "manageSettings")) {
    log("settings_change_denied", { role: actor.role });
    return {
      status: 403,
      html: await whatsappSettingsHtml(ctx, deps, actor, { error: "Your role cannot change integration settings." }),
    };
  }

  const form = formOf(ctx);
  const phoneNumberId = (form.get("phoneNumberId") ?? "").trim();
  const accessToken = (form.get("accessToken") ?? "").trim();

  if (!phoneNumberId || !accessToken) {
    return {
      status: 400,
      html: await whatsappSettingsHtml(ctx, deps, actor, { error: "Phone number ID and access token are required." }),
    };
  }

  const wabaId = (form.get("wabaId") ?? "").trim();
  let integration;

  try {
    integration = await deps.integrations.register({
      // The business comes from the membership, never from the form.
      businessId: actor.businessId,
      phoneNumberId,
      wabaId,
      displayPhoneNumber: (form.get("displayPhoneNumber") ?? "").trim(),
      accessToken,
      appSecret: (form.get("appSecret") ?? "").trim(),
      verifyToken: (form.get("verifyToken") ?? "").trim(),
      // Never CONNECTED on save: credentials that have not been exercised
      // against Meta are configuration, not a working connection.
      status: "CONFIGURED",
    });
    log("integration_registered", { businessId: actor.businessId });
  } catch (err) {
    logError("integration_register_failed", err, { businessId: actor.businessId });
    // Only a genuine claim conflict is reported as one. Anything else gets
    // a generic sentence (the real error is in the log above), and neither
    // says anything about which business holds the number.
    const claimed = err?.code === PHONE_NUMBER_CLAIMED;
    return {
      status: claimed ? 409 : 400,
      html: await whatsappSettingsHtml(ctx, deps, actor, {
        error: claimed
          ? "That WhatsApp number is already registered to another business. If this is your number, " +
            "sign in to the MissedCall account that first connected it, or disconnect it there first."
          : "Could not save these WhatsApp details. Please check them and try again.",
      }),
    };
  }

  // Now ask Meta whether any of this is true. The credentials are already
  // stored — storing them is what lets the owner correct a typo — but the
  // integration stays CONFIGURED until Meta itself confirms it, and moves
  // to ERROR if Meta says no. Storing a credential is not evidence of
  // anything, and this is the only place CONNECTED can come from.
  if (!deps.metaVerifier) {
    log("integration_verification_skipped", { businessId: actor.businessId, reason: "no verifier wired" });
    return redirect("/settings/whatsapp");
  }

  const result = await deps.metaVerifier.verify({ phoneNumberId, wabaId, accessToken });

  if (result.ok) {
    await deps.integrations.markVerified(integration);
    log("integration_verified", { businessId: actor.businessId });
  } else {
    await deps.integrations.markVerificationFailed(integration, result.reason);
    // Meta's own code and message are API metadata, not credentials, and
    // without them "verification failed" is undiagnosable.
    log("integration_verification_failed", {
      businessId: actor.businessId,
      reason: result.reason,
      metaCode: result.meta?.code ?? null,
      metaMessage: result.meta?.message ?? null,
    });
  }

  return redirect(`/settings/whatsapp?v=${encodeURIComponent(result.ok ? "ok" : result.reason)}`);
}

// --------------------------------------------------------- team settings

export async function handleTeamGet(ctx, deps) {
  const actor = await actorFor(ctx, deps);
  if (!actor) return redirect(SIGN_IN);

  const memberships = await deps.accounts.membersOf(actor.businessId);
  const members = [];
  for (const m of memberships) {
    const user = await deps.store.getUser(m.userId);
    members.push({ id: m.id, role: m.role, email: user?.email ?? "(unknown)", createdAt: m.createdAt });
  }

  return {
    status: 200,
    html: teamSettingsPage({ members, canManage: can(actor.role, "manageTeam"), role: actor.role }),
  };
}

export async function handleTeamPost(ctx, deps) {
  const actor = await actorFor(ctx, deps);
  if (!actor) return redirect(SIGN_IN);

  if (!can(actor.role, "manageTeam")) {
    log("team_change_denied", { role: actor.role });
    return { status: 403, html: teamSettingsPage({ error: "Only the owner can manage team members." }) };
  }

  const form = formOf(ctx);
  const action = form.get("action") ?? "";

  if (action === "remove") {
    await deps.accounts.removeMember({ businessId: actor.businessId, membershipId: form.get("membershipId") ?? "" });
    return redirect("/settings/team");
  }

  const role = form.get("role") ?? "";
  if (!isValidRole(role) || role === "OWNER") {
    return { status: 400, html: teamSettingsPage({ error: "Choose ADMIN or STAFF." }) };
  }

  const added = await deps.accounts.addMember({
    businessId: actor.businessId,
    email: normaliseEmail(form.get("email") ?? ""),
    role,
  });

  if (!added) {
    // No invitation email infrastructure exists, so a member must already
    // have signed up. Said plainly rather than faking an invite.
    return {
      status: 400,
      html: teamSettingsPage({ error: "No account with that email. They must sign up first — invitations aren't available yet." }),
    };
  }

  return redirect("/settings/team");
}
