/**
 * GET /api/heartbeat, called by the hosting platform's timer every five
 * minutes (see `crons` in vercel.json).
 *
 * It tells an outside watcher (Healthchecks.io) that this deployment is
 * serving requests and that its store answers, by calling
 * HEALTHCHECK_PING_URL. If the store fails it calls the same address with
 * /fail. If the whole hosting account is paused, nothing runs here at all,
 * the calls stop, and the watcher raises the alarm: that silence is the
 * point of this route.
 *
 * It needs no secret. The one thing it does is call the watcher, and the
 * claim below allows that once per four minutes, so calling this route by
 * hand can neither flood the watcher nor keep a dead deployment looking
 * alive. The same claim absorbs the timer firing twice, which the platform
 * says can happen.
 */
import { log, logError } from "../lib/logger.mjs";

const TICK_SECONDS = 4 * 60;
const PING_TIMEOUT_MS = 5000;

export async function handleHeartbeat(ctx, deps, fetchImpl = globalThis.fetch) {
  let healthy = true;
  let fresh = false;
  try {
    // One round trip to the store: it is both the health probe and the
    // once-per-tick guard.
    fresh = await deps.store.claimOnce("heartbeat:tick", TICK_SECONDS);
  } catch (err) {
    healthy = false;
    logError("heartbeat_store_failed", err, {});
  }

  const url = deps.config?.HEALTHCHECK_PING_URL ?? "";
  let pinged = false;
  if (url && (fresh || !healthy)) {
    try {
      const res = await fetchImpl(healthy ? url : `${url}/fail`, { signal: AbortSignal.timeout(PING_TIMEOUT_MS) });
      pinged = res.ok;
    } catch (err) {
      logError("heartbeat_ping_failed", err, {});
    }
  }

  log("heartbeat", { healthy, pinged });
  return { status: healthy ? 200 : 503, body: { ok: healthy, pinged } };
}
