/**
 * Log in, log out, create an account, and the one-time "your business" form.
 *
 * The same message is shown for a wrong password and for an email with no
 * account, and for a taken email and a bad one, so these forms cannot be
 * used to find out who has an account.
 */
import { createSession, sessionCookie, clearedCookie, loginRateLimited, parseCookies, COOKIE_NAME } from "../lib/auth.mjs";
import { actorFor, waitingInvite } from "../lib/accounts.mjs";
import { googleSignInAvailable } from "../lib/googleAuth.mjs";
import { createMailer } from "../lib/mailer.mjs";
import { loginPage, signupPage, onboardingPage } from "../lib/authViews.mjs";
import { withAnalytics } from "../lib/analytics.mjs";
import { formatPhone } from "../lib/calls.mjs";
import { log } from "../lib/logger.mjs";

export const redirect = (to, cookie) => ({
  status: 303,
  headers: { Location: to, "Cache-Control": "no-store", ...(cookie ? { "Set-Cookie": cookie } : {}) },
  body: {},
});
export const formOf = (ctx) => new URLSearchParams(ctx.rawBody?.toString("utf8") ?? "");
const homeOf = (actor) => (actor.workspace ? "/dashboard" : "/onboarding");

export async function handleLoginGet(ctx, deps) {
  const actor = await actorFor(ctx, deps.store);
  if (actor) return redirect(homeOf(actor));
  return { status: 200, html: loginPage({ google: googleSignInAvailable(deps.config) }) };
}

export async function handleLoginPost(ctx, deps) {
  const google = googleSignInAvailable(deps.config);
  if (await loginRateLimited(ctx, deps.store)) {
    return { status: 429, html: loginPage({ error: "Too many attempts. Try again in a few minutes.", google }) };
  }
  const form = formOf(ctx);
  const email = form.get("email") ?? "";
  const user = await deps.accounts.authenticate({ email, password: form.get("password") ?? "" });
  if (!user) {
    log("login_failed", {});
    return { status: 401, html: loginPage({ error: "That email and password don't match.", email, google }) };
  }
  log("login_succeeded", {});
  return redirect(user.workspaceId ? "/dashboard" : "/onboarding", sessionCookie(await createSession(deps.store, user.id)));
}

export async function handleLogout(ctx, deps) {
  const id = parseCookies(ctx.headers?.cookie)[COOKIE_NAME];
  if (id) await deps.store.deleteSession(id);
  return redirect("/login", clearedCookie());
}

export async function handleSignupGet(ctx, deps) {
  const actor = await actorFor(ctx, deps.store);
  if (actor) return redirect(homeOf(actor));
  return { status: 200, html: withAnalytics(signupPage({ google: googleSignInAvailable(deps.config) }), deps.config) };
}

export async function handleSignupPost(ctx, deps) {
  const google = googleSignInAvailable(deps.config);
  if (await loginRateLimited(ctx, deps.store)) {
    return { status: 429, html: signupPage({ error: "Too many attempts. Try again in a few minutes.", google }) };
  }
  const form = formOf(ctx);
  const email = form.get("email") ?? "";
  const user = await deps.accounts.signUp({ email, password: form.get("password") ?? "" });
  if (!user) {
    return {
      status: 400,
      html: signupPage({
        error: "Use a real email and a password of at least 10 characters. If you already have an account, log in instead.",
        email, google,
      }),
    };
  }
  log("signup_succeeded", {});
  return redirect("/onboarding", sessionCookie(await createSession(deps.store, user.id)));
}

export async function handleOnboardingGet(ctx, deps) {
  const actor = await actorFor(ctx, deps.store);
  if (!actor) return redirect("/login");
  if (actor.workspace) return redirect("/dashboard");
  // Somebody who opened an invite link and then logged in goes back to it, not to "your business".
  const invite = await waitingInvite(ctx, deps.store);
  if (invite) return redirect(invite);
  return { status: 200, html: onboardingPage() };
}

export async function handleOnboardingPost(ctx, deps) {
  const actor = await actorFor(ctx, deps.store);
  if (!actor) return redirect("/login");
  if (actor.workspace) return redirect("/dashboard");

  const form = formOf(ctx);
  const values = { name: form.get("name") ?? "", ownerName: form.get("ownerName") ?? "", whatsapp: form.get("whatsapp") ?? "" };
  const { workspace, error } = await deps.accounts.createWorkspaceFor(actor.user, values);
  if (error) return { status: 400, html: onboardingPage({ error, values }) };

  log("workspace_created", {});
  await tellUs(deps, workspace, actor.user);
  return redirect("/dashboard");
}

/** Emails us about a new sign-up, when email is set up. A failure never blocks the customer. */
async function tellUs(deps, workspace, user) {
  const mailer = deps.mailer ?? createMailer(deps.config);
  if (!mailer.configured || !deps.config.SUPPORT_EMAIL) return;
  await mailer.send({
    to: deps.config.SUPPORT_EMAIL,
    subject: `New CallNext sign-up: ${workspace.name}`,
    text: [
      "Someone created a CallNext account and has no AI caller yet.",
      "",
      `Business: ${workspace.name}`,
      `Name: ${workspace.ownerName}`,
      `WhatsApp: ${formatPhone(workspace.whatsapp)}`,
      `Login email: ${user.email}`,
      `Account ID: ${workspace.id}`,
    ].join("\n"),
  });
}
