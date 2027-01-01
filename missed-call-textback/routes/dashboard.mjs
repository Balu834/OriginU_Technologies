import { currentSession, createSession, verifyPassword, afterSignIn, clearedCookie, parseCookies, loginRateLimited, COOKIE_NAME } from "../lib/auth.mjs";
import { referralCookieFor, withCookie } from "../lib/referrals.mjs";
import { loginPage, dashboardPage, leadDetailPage } from "../lib/views.mjs";
import { googleSignInAvailable } from "../lib/googleAuth.mjs";
import { isValidStatus, isValidPriority, canTransition, formatOwnerNotification } from "../lib/leads.mjs";
import { sendOwnerAlert } from "../lib/ownerAlert.mjs";
import { createMessage, providerMessageId } from "../lib/messages.mjs";
import { scopedToBusiness } from "../lib/store.redis.mjs";
import { resolveActor, can } from "../lib/users.mjs";
import { integrationState } from "../lib/integrations.mjs";
import { ownerAlertClientForBusiness } from "../lib/outbound.mjs";
import { deleteLead } from "../lib/deleteLead.mjs";
import { landingPage, PUBLIC_PAGE_CACHE } from "../lib/landing.mjs";
import { withAnalytics } from "../lib/analytics.mjs";
import { PLAN_ENTITLEMENTS, formatPrice, FREE_TRIAL } from "../lib/billing.mjs";
import { log } from "../lib/logger.mjs";
import { chatLink, homeChatSource } from "./chat.mjs";
import { demoLink } from "./demo.mjs";

/**
 * GET / — the public pitch. No auth, no customer data on it.
 *
 * Plan prices and limits are read from the billing configuration rather
 * than written into the page, so the pitch cannot end up advertising a
 * price or an allowance the product no longer offers.
 */
export function landingPlans() {
  return Object.fromEntries(
    ["FREE", "PRO"].map((name) => [name, {
      price: formatPrice(name),
      leads: PLAN_ENTITLEMENTS[name].leadsPerMonth,
      messages: PLAN_ENTITLEMENTS[name].messagesPerMonth,
      // Free is a first-month trial; the page says how long, from the same source.
      trialDays: name === "FREE" ? FREE_TRIAL.days : null,
    }])
  );
}

export function handleLanding(ctx, deps) {
  const plans = landingPlans();
  // Deliberately no businessName. This is the shared marketing page every
  // visitor sees, not a tenant's own dashboard, and BUSINESS_NAME is the
  // legacy single-tenant config — passing it here printed one customer's
  // name in the footer of the public homepage.
  // A marketer's ?ref= link remembers their code until onboarding.
  // The WhatsApp chat buttons show only when a support number is configured.
  const chat = Boolean(chatLink(deps?.config));
  // /?from=instagram keeps its source in those buttons. The CDN stores each
  // query string as its own copy, so one source's page never reaches another's visitor.
  const chatFrom = homeChatSource(ctx);
  // "Try it on WhatsApp" shows only when a demo line is configured.
  const tryDemo = Boolean(demoLink(deps?.config));
  const page = { status: 200, html: withAnalytics(landingPage({ plans, chat, chatFrom, tryDemo }), deps?.config) };
  // A ?ref= link is never stored: a stored copy would reach the next visitor without the cookie.
  if (ctx?.query?.get?.("ref")) return withCookie(page, referralCookieFor(ctx));
  return { ...page, headers: { "Cache-Control": PUBLIC_PAGE_CACHE } };
}

/** GET /leads — the leads dashboard, or the login form when there's no valid session. */
export async function handleDashboard(ctx, deps) {
  const { store } = deps;
  const session = await currentSession(ctx, store);
  if (!session) return { status: 200, html: loginPage({ google: googleSignInAvailable(deps.config) }) };

  const query = {
    q: ctx.query?.get("q") ?? "",
    status: ctx.query?.get("status") ?? "",
    urgency: ctx.query?.get("urgency") ?? "",
  };

  // Leads are read through a store scoped to the session's business, so
  // the dashboard cannot return another tenant's data even if a filter is
  // wrong — the keys simply aren't reachable.
  const tenant = await tenantFor(session, deps);
  if (!tenant) return noTenantResult(session, deps);

  const leads = await tenant.store.listLeads();

  // The persisted integration status, read exactly as Overview reads it
  // (routes/overview.mjs) rather than re-derived here. It is used for one
  // thing: deciding whether an empty leads list should explain itself by
  // pointing at the unconnected WhatsApp. Never assumed connected — with
  // no integration layer wired this resolves to NOT_CONNECTED, which is
  // the truthful answer for a deployment that cannot send anything.
  const integration = await deps.integrations?.forBusiness(tenant.actor.businessId);
  const connection = integrationState(integration);

  return {
    status: 200,
    html: dashboardPage(leads, query, {
      deleted: ctx.query?.get("deleted") === "1",
      business: tenant.business, actor: tenant.actor,
      whatsappStatus: connection,
    }),
  };
}

/**
 * Resolves the tenant a signed-in session is allowed to touch, or null.
 *
 * The business comes from the stored membership, never from the request,
 * so a crafted query string can't select someone else's tenant — and
 * never from a default, either. An earlier version fell back to the
 * `default` business whenever the session named none, which meant anyone
 * who signed up and had not yet created a business was handed the default
 * tenant's leads. A session that does not resolve to a business gets
 * nothing; "which tenant?" has no sensible default answer.
 *
 * Membership is re-read on every request rather than trusted from the
 * session, so removing someone from a business ends their access now
 * instead of whenever their cookie happens to expire.
 */
async function tenantFor(session, { store, businesses, accounts }) {
  const actor = await resolveActor(session, accounts);
  if (!actor?.businessId) return null;

  if (!businesses) return { actor, business: null, store };
  const business = businesses.byId(actor.businessId);
  if (!business) return null;
  return { actor, business, store: scopedToBusiness(store, business.id) };
}

/** What a session that resolves to no tenant should be shown. */
function noTenantResult(session, deps) {
  // Signed in but with no business yet: onboarding, not an error.
  if (session?.userId) return { status: 302, headers: { Location: "/onboarding" }, body: {} };
  return { status: 200, html: loginPage({ error: "That session is no longer valid. Please sign in again.", google: googleSignInAvailable(deps?.config) }) };
}

/**
 * GET /lead?id=… — one lead with its full transcript.
 *
 * The lead is fetched through the session's tenant-scoped store, so an id
 * belonging to another business simply doesn't resolve — there is no
 * separate ownership check to forget.
 */
export async function handleLeadDetail(ctx, deps) {
  const { store } = deps;
  const session = await currentSession(ctx, store);
  if (!session) return { status: 200, html: loginPage({ google: googleSignInAvailable(deps.config) }) };

  const tenant = await tenantFor(session, deps);
  if (!tenant) return noTenantResult(session, deps);

  const id = ctx.query?.get("id") ?? "";
  const lead = await tenant.store.getLead(id);
  if (!lead) return { status: 404, html: dashboardPage(await tenant.store.listLeads(), {}) };

  // Older leads predate transcript storage; an empty list renders a plain
  // note rather than inventing history that was never recorded.
  const messages = tenant.store.listMessages ? await tenant.store.listMessages(lead.callerNumber) : [];
  return {
    status: 200,
    html: leadDetailPage(lead, messages, {
      canDelete: can(tenant.actor.role, "manageSettings"),
      role: tenant.actor.role,
      business: tenant.business, actor: tenant.actor,
    }),
  };
}

/**
 * POST /leads/status — moves one lead along the follow-up flow.
 *
 * Session-gated like the dashboard itself, and the status is checked
 * against the known set rather than written through, so a crafted form
 * post can't put arbitrary values on a lead.
 */
export async function handleLeadStatus(ctx, deps) {
  const session = await currentSession(ctx, deps.store);
  if (!session) return { status: 302, headers: { Location: "/leads" }, body: {} };

  // Same scoping as the read path: a lead id from another tenant simply
  // doesn't resolve here, so it can't be mutated across the boundary.
  const tenant = await tenantFor(session, deps);
  if (!tenant) return noTenantResult(session, deps);
  const tenantStore = tenant.store;

  const form = new URLSearchParams(ctx.rawBody?.toString("utf8") ?? "");
  const id = form.get("id") ?? "";
  const status = form.get("status") ?? "";
  const back = form.get("back") ?? "";

  if (!isValidStatus(status)) {
    log("lead_status_rejected", { reason: "unknown status" });
    return { status: 302, headers: { Location: "/leads" }, body: {} };
  }

  const lead = await tenantStore.getLead(id);
  if (!lead) {
    log("lead_status_rejected", { reason: "unknown lead" });
    return { status: 302, headers: { Location: "/leads" }, body: {} };
  }

  // The transition itself is validated, not just the destination value —
  // otherwise a lead could jump straight from new to completed and the
  // workflow would record something that never happened.
  const current = isValidStatus(lead.status) ? lead.status : "new";
  if (current !== status && !canTransition(current, status)) {
    log("lead_status_rejected", { reason: "invalid transition", from: current, to: status });
    return { status: 302, headers: { Location: "/leads" }, body: {} };
  }

  const now = new Date().toISOString();
  await tenantStore.saveLead({
    ...lead,
    status,
    updatedAt: now,
    statusChangedAt: current === status ? (lead.statusChangedAt ?? now) : now,
    lastActivityAt: now,
  });
  log("lead_status_changed", { leadId: id, from: current, to: status });

  // `back` only ever carries our own filter params; rebuilding it through
  // URLSearchParams keeps a crafted value from turning into an open redirect.
  const params = new URLSearchParams(back).toString();
  return { status: 302, headers: { Location: params ? `/leads?${params}` : "/leads" }, body: {} };
}

/**
 * POST /lead/priority — flips a lead between NORMAL and URGENT.
 *
 * Separate from status on purpose: how fast this needs attention is a
 * different question from where it sits in the follow-up workflow.
 */
export async function handleLeadPriority(ctx, deps) {
  const session = await currentSession(ctx, deps.store);
  if (!session) return { status: 302, headers: { Location: "/leads" }, body: {} };

  const tenant = await tenantFor(session, deps);
  if (!tenant) return noTenantResult(session, deps);
  const tenantStore = tenant.store;
  const form = new URLSearchParams(ctx.rawBody?.toString("utf8") ?? "");
  const id = form.get("id") ?? "";
  const priority = form.get("priority") ?? "";

  if (!isValidPriority(priority)) {
    log("lead_priority_rejected", { reason: "unknown priority" });
    return { status: 302, headers: { Location: "/leads" }, body: {} };
  }

  const lead = await tenantStore.getLead(id);
  if (!lead) {
    log("lead_priority_rejected", { reason: "unknown lead" });
    return { status: 302, headers: { Location: "/leads" }, body: {} };
  }

  const now = new Date().toISOString();
  await tenantStore.saveLead({ ...lead, priority, updatedAt: now, lastActivityAt: now });
  log("lead_priority_changed", { leadId: id, priority });

  return { status: 302, headers: { Location: `/lead?id=${encodeURIComponent(id)}` }, body: {} };
}

/**
 * POST /lead/retry-notify — resends the owner alert for one existing lead.
 *
 * Deliberately narrow: it re-sends the notification and nothing else. It
 * does not touch the lead's status, does not re-run the conversation, and
 * cannot create a lead — the lead must already exist to be found. On
 * success `ownerNotified` flips to true; on failure it stays false so the
 * dashboard keeps showing the lead as undelivered rather than quietly
 * claiming success.
 */
export async function handleRetryNotification(ctx, deps) {
  const { store, config } = deps;
  const session = await currentSession(ctx, store);
  if (!session) return { status: 302, headers: { Location: "/leads" }, body: {} };

  const tenant = await tenantFor(session, deps);
  if (!tenant) return noTenantResult(session, deps);
  const tenantStore = tenant.store;

  const form = new URLSearchParams(ctx.rawBody?.toString("utf8") ?? "");
  const id = form.get("id") ?? "";

  const lead = await tenantStore.getLead(id);
  if (!lead) {
    log("notification_retry_rejected", { reason: "unknown lead" });
    return { status: 302, headers: { Location: "/leads" }, body: {} };
  }

  const business = tenant.business;
  const destination = business?.ownerWhatsApp ?? config.MOHAMED_WHATSAPP_NUMBER;

  // The retry goes out on this business's own integration. If it has none,
  // nothing is sent: a notification delivered from another tenant's
  // WhatsApp number is worse than one that visibly failed. (QR-route
  // businesses alert from MissedCall's official number: see
  // ownerAlertClientForBusiness.)
  const client = await ownerAlertClientForBusiness(tenant.actor.businessId, deps);
  if (!client) {
    log("notification_retry_failed", { leadId: id, reason: "no integration for this business" });
    await tenantStore.saveLead({ ...lead, ownerNotified: false, updatedAt: new Date().toISOString() });
    return { status: 302, headers: { Location: `/lead?id=${encodeURIComponent(id)}` }, body: {} };
  }

  // Same path as the original alert: the lead-alert template (no 24-hour
  // window), falling back to text if Meta has not approved it yet.
  const { result, via } = await sendOwnerAlert(client, {
    to: destination,
    lead,
    businessName: business?.name || config.BUSINESS_NAME,
    language: config.WHATSAPP_TEMPLATE_LANGUAGE || "en",
    text: formatOwnerNotification(lead),
  });
  const ownerNotified = result?.ok !== false;

  if (tenantStore.saveMessage) {
    await tenantStore.saveMessage(
      createMessage({
        conversationId: lead.callerNumber,
        leadId: lead.id,
        direction: "outbound",
        senderType: "owner",
        customerPhone: lead.callerNumber,
        messageId: providerMessageId(result),
        text: formatOwnerNotification(lead),
        metadata: { accepted: ownerNotified, retry: true, to: destination, via },
      })
    );
  }

  const now = new Date().toISOString();
  await tenantStore.saveLead({ ...lead, ownerNotified, updatedAt: now, lastActivityAt: now });
  log(ownerNotified ? "notification_retry_succeeded" : "notification_retry_failed", { leadId: id });

  return { status: 302, headers: { Location: `/lead?id=${encodeURIComponent(id)}` }, body: {} };
}

/**
 * POST /lead/delete — permanently removes one lead.
 *
 * A POST rather than a GET because it changes state, and the session
 * cookie is `SameSite=Strict`, which is this project's existing CSRF
 * convention for every other mutating route (`/leads/status`,
 * `/lead/priority`, `/lead/retry-notify`). A `confirm=delete` field is
 * required on top, so a stray or replayed POST cannot destroy data on its
 * own.
 *
 * The business is resolved from the session's membership. `businessId`,
 * `tenantId` and `ownerId` in the body are not validated — they are never
 * read. A lead belonging to another tenant is reported as 404, because
 * "403 Forbidden" would confirm that the id exists.
 */
export async function handleLeadDelete(ctx, deps) {
  const session = await currentSession(ctx, deps.store);
  if (!session) return { status: 401, body: { error: "not signed in" } };

  const tenant = await tenantFor(session, deps);
  if (!tenant) return { status: 403, body: { error: "no business for this account" } };

  // Deleting a customer's record is an owner/admin action.
  if (!can(tenant.actor.role, "manageSettings")) {
    log("lead_delete_denied", { role: tenant.actor.role });
    return { status: 403, body: { error: "your role cannot delete leads" } };
  }

  const form = new URLSearchParams(ctx.rawBody?.toString("utf8") ?? "");
  const id = form.get("id") ?? "";
  if (form.get("confirm") !== "delete") {
    return { status: 400, body: { error: "deletion must be confirmed" } };
  }

  const result = await deleteLead({
    store: tenant.store,
    businessId: tenant.actor.businessId,
    leadId: id,
    actor: tenant.actor,
  });

  if (!result.deleted) {
    // Already gone, never existed, or belongs to someone else — all
    // indistinguishable from here, deliberately. Repeating a delete is
    // safe and lands here.
    return { status: 404, body: { error: "lead not found" } };
  }

  return {
    status: 302,
    headers: { Location: "/leads?deleted=1" },
    body: {},
  };
}

/**
 * GET /login — renders the sign-in page.
 *
 * The page itself has always existed, but only as what `GET /leads` falls back
 * to when there is no session. Nothing answered GET /login, so the obvious URL —
 * the one the landing page's "Login" button invites you to guess, and the one a
 * browser autocompletes — fell through the dispatch table and returned the raw
 * `{"error":"not found"}` JSON. Signed-in visitors go to their leads instead of
 * being shown a login form they do not need.
 */
export async function handleLoginPage(ctx, { store, config }) {
  const session = await currentSession(ctx, store);
  if (session) return { status: 302, headers: { Location: "/leads" }, body: {} };
  return { status: 200, html: loginPage({ google: googleSignInAvailable(config) }) };
}

/** POST /login — verifies the password and starts a session. */
export async function handleLogin(ctx, { store, config, businesses, accounts }) {
  if (await loginRateLimited(ctx, store)) {
    log("dashboard_login_rate_limited", {});
    return { status: 429, html: loginPage({ error: "Too many attempts. Try again later.", google: googleSignInAvailable(config) }) };
  }

  const submitted = new URLSearchParams(ctx.rawBody?.toString("utf8") ?? "").get("password") ?? "";

  // The credential decides the tenant. Binding the session to whichever
  // business owns the password is what keeps a second tenant's login from
  // landing in the first tenant's data — and it means the browser never
  // gets to nominate a businessId at all.
  const email = new URLSearchParams(ctx.rawBody?.toString("utf8") ?? "").get("email") ?? "";

  // A real account signs in with email + password and gets a session
  // carrying its user id; the business and role are then resolved from
  // the stored membership on every request.
  if (email && accounts) {
    const user = await accounts.authenticate({ email, password: submitted });
    if (!user) {
      log("dashboard_login_failed", {});
      return { status: 401, html: loginPage({ error: "Incorrect email or password.", google: googleSignInAvailable(config) }) };
    }
    const memberships = await accounts.membershipsOf(user.id);
    const first = memberships[0] ?? null;
    const id = await createSession(store, first?.businessId ?? null, { userId: user.id });
    log("dashboard_login_succeeded", { hasBusiness: Boolean(first) });
    const next = afterSignIn(ctx, id, first ? "/leads" : "/onboarding");
    return { status: 302, headers: { Location: next.page, "Set-Cookie": next.cookies }, body: {} };
  }

  // TODO(remove): legacy per-business credential, kept so the existing
  // default business keeps working until it has a real account.
  //
  // DASHBOARD_PASSWORD_HASH is read HERE AND NOWHERE ELSE in this file, and
  // that is the point. It used to guard the top of this handler, of
  // handleLoginPage, of handleDashboard and of handleLeadDetail — which meant
  // a deployment that had not set the legacy deployment-wide secret returned
  // 503 to every real account holder, while signup carried on creating
  // accounts nobody could then sign in to. A leftover single-tenant
  // credential must not decide whether multi-tenant auth works.
  //
  // Nothing is weakened by moving it: verifyPassword returns false for an
  // empty or malformed stored hash, and businesses.byPassword skips any
  // business whose passwordHash is blank. An unset hash therefore fails this
  // branch closed, which is what the 503 was really achieving.
  const business = businesses?.byPassword(submitted, verifyPassword) ?? null;
  const authorised = businesses ? Boolean(business) : verifyPassword(submitted, config.DASHBOARD_PASSWORD_HASH);

  if (!authorised) {
    log("dashboard_login_failed", {});
    return { status: 401, html: loginPage({ error: "Incorrect password.", google: googleSignInAvailable(config) }) };
  }

  const id = await createSession(store, business?.id ?? "default");
  log("dashboard_login_succeeded", { businessId: business?.id ?? "default" });
  const next = afterSignIn(ctx, id, "/leads");
  return { status: 302, headers: { Location: next.page, "Set-Cookie": next.cookies }, body: {} };
}

/** POST /logout — destroys the session server-side, not just the cookie. */
export async function handleLogout(ctx, { store }) {
  const id = parseCookies(ctx.headers?.cookie)[COOKIE_NAME];
  if (id) await store.deleteSession(id);
  return {
    status: 302,
    headers: { Location: "/leads", "Set-Cookie": clearedCookie() },
    body: {},
  };
}
