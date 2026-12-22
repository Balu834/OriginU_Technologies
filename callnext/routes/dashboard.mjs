/**
 * GET /dashboard   the signed-in person's calls, with what is waiting in their leads today.
 * GET /call?id=    one of them.
 *
 * Whose calls are shown is decided only by the stored account of whoever is
 * signed in. The call id in the address is looked up inside that business's
 * own calls, so somebody else's id finds nothing.
 */
import { actorFor } from "../lib/accounts.mjs";
import { CALL_LIST_LIMIT } from "../lib/store.mjs";
import { exampleCalls } from "../lib/calls.mjs";
import { followUpsOf, freshLeads, dayKey } from "../lib/leads.mjs";
import { dashboardPage, callPage, callNotFoundPage } from "../lib/dashboardViews.mjs";
import { setupLink } from "../lib/support.mjs";
import { redirect } from "./auth.mjs";

export const HELP_URL = "/chat?from=dashboard";

export async function signedIn(ctx, deps) {
  const actor = await actorFor(ctx, deps.store);
  if (!actor) return { away: redirect("/login") };
  if (!actor.workspace) return { away: redirect("/onboarding") };
  return actor;
}

export async function handleDashboard(ctx, deps) {
  const { away, user, workspace } = await signedIn(ctx, deps);
  if (away) return away;

  const [calls, leads] = await Promise.all([deps.store.listCalls(workspace.id, CALL_LIST_LIMIT), deps.store.listLeads(workspace.id)]);
  const example = calls.length === 0;
  const due = followUpsOf(leads, dayKey(workspace.timezone));
  return {
    status: 200,
    html: dashboardPage({
      workspace, user,
      todo: { due: due.overdue.length + due.today.length, overdue: due.overdue.length, fresh: freshLeads(leads).length },
      calls: example ? exampleCalls() : calls,
      example,
      capped: calls.length === CALL_LIST_LIMIT,
      setupUrl: setupLink(deps.config, workspace),
      helpUrl: HELP_URL,
    }),
  };
}

export async function handleCall(ctx, deps) {
  const { away, workspace } = await signedIn(ctx, deps);
  if (away) return away;

  const id = String(ctx.query?.get("id") ?? "");
  let call = id ? await deps.store.getCall(workspace.id, id) : null;
  let example = false;
  // The example calls exist only while the business has none of its own.
  if (!call && id.startsWith("example-") && (await deps.store.listCalls(workspace.id, 1)).length === 0) {
    call = exampleCalls().find((c) => c.id === id) ?? null;
    example = Boolean(call);
  }
  if (!call) return { status: 404, html: callNotFoundPage({ workspace, helpUrl: HELP_URL }) };
  return { status: 200, html: callPage({ workspace, call, example, helpUrl: HELP_URL }) };
}
