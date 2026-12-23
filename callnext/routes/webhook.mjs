/**
 * POST /webhook: where Sarvam delivers each finished call.
 *
 * Nothing is trusted until the signature has been checked against the raw
 * body, exactly as it arrived. After that, the signed `metadata.workspace_id`
 * says whose call it is; a call for a business we do not know is dropped.
 *
 * A delivery we cannot use is still answered 200, so Sarvam does not keep
 * sending it again. Only a bad signature or a body we cannot read is
 * refused. See lib/calls.mjs for what is kept.
 *
 * A saved call is also written onto the lead with that phone number
 * (lib/leads.mjs), making the lead when the number is new.
 */
import { verifySarvamSignature, callFromSarvam, outcomeOf } from "../lib/calls.mjs";
import { alertQuietly } from "../lib/alerts.mjs";
import { log, logError } from "../lib/logger.mjs";

const header = (headers, name) => {
  const value = headers?.[name];
  return Array.isArray(value) ? value[0] : value;
};

export async function handleWebhook(ctx, deps) {
  const secret = deps.config.SARVAM_WEBHOOK_SECRET;
  if (!secret) {
    log("webhook_not_configured", {});
    return { status: 503, body: { error: "not configured" } };
  }

  const signed = verifySarvamSignature({
    secret,
    timestamp: header(ctx.headers, "sarvam-timestamp"),
    signature: header(ctx.headers, "sarvam-signature"),
    rawBody: ctx.rawBody,
  });
  if (!signed) {
    log("webhook_rejected", {});
    return { status: 401, body: { error: "invalid signature" } };
  }

  let payload;
  try {
    payload = JSON.parse(ctx.rawBody.toString("utf8"));
  } catch {
    return { status: 400, body: { error: "malformed JSON body" } };
  }

  const parsed = callFromSarvam(payload);
  if (!parsed) {
    log("webhook_ignored", { why: "no workspace or call id" });
    return { status: 200, body: { ok: true, saved: false } };
  }
  const workspace = await deps.store.getWorkspace(parsed.workspaceId);
  if (!workspace) {
    log("webhook_ignored", { why: "unknown workspace" });
    return { status: 200, body: { ok: true, saved: false } };
  }

  await deps.store.saveCall(parsed.workspaceId, parsed.call);
  log("call_saved", { direction: parsed.call.direction, connected: parsed.call.connected });
  // The call is safe by now. If writing it onto its lead fails, the call
  // still shows on the dashboard, and Sarvam is not asked to send it again.
  try {
    await deps.leads.recordCall(parsed.workspaceId, parsed.call, { timezone: workspace.timezone });
  } catch (err) {
    logError("lead_not_updated", err, {});
  }
  // The owner hears about a call worth acting on: somebody interested, or asking to be called back.
  if (["interested", "callback"].includes(outcomeOf(parsed.call))) await alertQuietly(deps, parsed.workspaceId);
  return { status: 200, body: { ok: true, saved: true } };
}
