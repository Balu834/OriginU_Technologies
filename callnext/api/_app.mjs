/**
 * What both Vercel functions share: one set of deps per warm function, and
 * one way to answer a request. The leading underscore keeps Vercel from
 * turning this file into a function of its own.
 */
import { dispatch } from "../routes/router.mjs";
import { ctxFromRequest, readRawBody, sendResult, createDeps } from "../lib/http.mjs";
import { createRedisStore } from "../lib/store.redis.mjs";
import { notFoundPage } from "../lib/legalPages.mjs";
import { logError } from "../lib/logger.mjs";

let deps = null;
const getDeps = () => (deps ??= createDeps({ dir: process.cwd(), makeStore: () => createRedisStore(process.env) }));

export async function answer(req, res) {
  try {
    const rawBody = req.method === "POST" ? await readRawBody(req) : Buffer.alloc(0);
    const result = await dispatch(ctxFromRequest(req, rawBody), getDeps());
    return sendResult(res, result ?? { status: 404, html: notFoundPage() });
  } catch (err) {
    if (err?.tooLarge) return sendResult(res, { status: 413, body: { error: "request body too large" } });
    // The path only, never the query: an OAuth callback carries a code there.
    logError("handler_error", err, { path: String(req.url ?? "").split("?")[0] });
    return sendResult(res, { status: 500, body: { error: "internal error" } });
  }
}
