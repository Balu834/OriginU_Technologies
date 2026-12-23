/**
 * GET  /team            who can log in to the business. The owner manages it; staff only read it.
 * POST /team/invite     the owner makes, or cancels, the invite link.
 * POST /team/remove     the owner takes a staff login out.
 * GET  /join?b=&k=      what an invite link opens.
 * POST /join            the invited person, logged in, joins.
 *
 * A staff login is never made from an email address alone, because sign-up
 * does not prove who owns an email. The owner hands a secret link to the
 * person, and whoever holds it joins with a login of their own.
 */
import { actorFor, isOwner, openInviteOf, invitePath, joinCookie } from "../lib/accounts.mjs";
import { teamPage, staffPage, joinContinuePage, joinStartPage, joinPage, joinTakenPage, joinGonePage } from "../lib/teamViews.mjs";
import { log } from "../lib/logger.mjs";
import { signedIn, HELP_URL } from "./dashboard.mjs";
import { redirect, formOf } from "./auth.mjs";

const gone = () => ({ status: 404, html: joinGonePage() });

export async function handleTeamGet(ctx, deps) {
  const actor = await signedIn(ctx, deps);
  if (actor.away) return actor.away;
  const { workspace, user } = actor;
  if (!isOwner(actor)) return { status: 200, html: staffPage({ workspace, user, helpUrl: HELP_URL }) };
  const invite = openInviteOf(workspace);
  const site = String(deps.config.PUBLIC_BASE_URL ?? "").trim().replace(/\/$/, "");
  return {
    status: 200,
    html: teamPage({
      workspace, user, invite, link: invite ? `${site}${invitePath(workspace.id, invite.token)}` : "",
      message: ctx.query?.get("m") ?? "", helpUrl: HELP_URL,
    }),
  };
}

export async function handleTeamInvite(ctx, deps) {
  const actor = await signedIn(ctx, deps);
  if (actor.away) return actor.away;
  if (!isOwner(actor)) return redirect("/team");
  if (formOf(ctx).get("do") === "cancel") {
    await deps.accounts.cancelInvite(actor.workspace);
    return redirect("/team?m=uninvited");
  }
  const made = await deps.accounts.makeInvite(actor.workspace);
  return redirect(made.full ? "/team?m=teamfull" : "/team?m=invited");
}

export async function handleTeamRemove(ctx, deps) {
  const actor = await signedIn(ctx, deps);
  if (actor.away) return actor.away;
  if (!isOwner(actor)) return redirect("/team");
  const removed = await deps.accounts.removeMember(actor.workspace, String(formOf(ctx).get("user") ?? ""));
  if (removed) log("staff_removed", {});
  return redirect(removed ? "/team?m=removed" : "/team?m=problem");
}

export async function handleJoinGet(ctx, deps) {
  const b = String(ctx.query?.get("b") ?? "");
  const k = String(ctx.query?.get("k") ?? "");
  const workspace = await deps.accounts.openInvite(b, k);
  if (!workspace) return gone();
  if (ctx.query.get("go") !== "1") {
    return { status: 200, html: joinContinuePage(invitePath(b, k, true)), headers: { "Set-Cookie": joinCookie(`${b}.${k}`, 3600) } };
  }
  const actor = await actorFor(ctx, deps.store);
  if (!actor) return { status: 200, html: joinStartPage({ workspace }) };
  if (actor.workspace?.id === workspace.id) return redirect("/dashboard");
  if (actor.workspace) return { status: 409, html: joinTakenPage({ workspace, own: actor.workspace, user: actor.user }) };
  return { status: 200, html: joinPage({ workspace, user: actor.user, token: k }) };
}

export async function handleJoinPost(ctx, deps) {
  const actor = await actorFor(ctx, deps.store);
  if (!actor) return redirect("/login");
  if (actor.workspace) return redirect("/dashboard");
  const form = formOf(ctx);
  const k = String(form.get("k") ?? "");
  const name = String(form.get("name") ?? "");
  const result = await deps.accounts.join(actor.user, String(form.get("b") ?? ""), k, name);
  if (result.gone) return gone();
  if (result.error) return { status: 400, html: joinPage({ workspace: result.workspace, user: actor.user, token: k, name, error: result.error }) };
  log("staff_joined", {});
  return redirect("/dashboard", joinCookie("", 0));
}
