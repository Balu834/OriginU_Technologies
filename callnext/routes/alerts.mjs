/**
 * GET  /alerts                 switch alerts on or off for the device in your hand.
 * POST /alerts/on, /alerts/off the page tells us this device's push address, or to forget it.
 * POST /alerts/test            sends one alert to your own devices.
 * GET  /sw.js                  the service worker that shows an alert.
 * GET  /manifest.webmanifest   lets a phone keep the site on its Home Screen (an iPhone needs that for alerts).
 */
import { alertsPage, serviceWorker, MANIFEST } from "../lib/alertViews.mjs";
import { signedIn, HELP_URL } from "./dashboard.mjs";
import { formOf } from "./auth.mjs";

const answer = (status, body) => ({ status, body, headers: { "Cache-Control": "no-store" } });
const endpointOf = (ctx) => String(formOf(ctx).get("endpoint") ?? "");

export async function handleAlertsGet(ctx, deps) {
  const actor = await signedIn(ctx, deps);
  if (actor.away) return actor.away;
  return { status: 200, html: alertsPage({ workspace: actor.workspace, publicKey: await deps.alerts.publicKey(), helpUrl: HELP_URL }) };
}

export async function handleAlertsOn(ctx, deps) {
  const actor = await signedIn(ctx, deps);
  if (actor.away) return answer(401, { ok: false });
  const ok = await deps.alerts.addDevice(actor.workspace, actor.user, endpointOf(ctx));
  return answer(ok ? 200 : 400, { ok });
}

export async function handleAlertsOff(ctx, deps) {
  const actor = await signedIn(ctx, deps);
  if (actor.away) return answer(401, { ok: false });
  await deps.alerts.removeDevice(actor.workspace, actor.user, endpointOf(ctx));
  return answer(200, { ok: true });
}

export async function handleAlertsTest(ctx, deps) {
  const actor = await signedIn(ctx, deps);
  if (actor.away) return answer(401, { ok: false });
  const { sent } = await deps.alerts.notify(actor.workspace.id, { userId: actor.user.id });
  return answer(200, { ok: true, sent });
}

export const handleServiceWorker = async () => ({
  status: 200, rawText: serviceWorker(), contentType: "text/javascript; charset=utf-8", headers: { "Cache-Control": "no-cache" },
});

export const handleManifest = async () => ({
  status: 200, rawText: MANIFEST, contentType: "application/manifest+json; charset=utf-8", headers: { "Cache-Control": "public, max-age=3600" },
});
