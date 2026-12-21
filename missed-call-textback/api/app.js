/**
 * Every browser-facing page in one function.
 *
 * Vercel's Hobby plan caps a deployment at 12 serverless functions, and a
 * file-per-route layout exceeded it. The webhook and missed-call
 * endpoints keep their own functions — they are the externally called,
 * reliability-sensitive ones — while the pages share this dispatcher.
 */
import { dispatch, NON_JSON_POSTS } from "../routes/router.mjs";
import { getDeps, getRequestDeps, readRawBody, sendResult, ctxFromRequest } from "./_deps.mjs";
import { SEO_PAGES } from "../lib/seoContent.mjs";
import { logError } from "../lib/logger.mjs";

export const config = { api: { bodyParser: false } };

/**
 * The home page and the search pages read only config, so they skip the
 * per-request business registry, which is a round trip to the store.
 */
const CONFIG_ONLY_PAGES = new Set(["/", ...SEO_PAGES.map((p) => p.path)]);

export default async function handler(req, res) {
  try {
    const rawBody = req.method === "POST" ? await readRawBody(req) : Buffer.alloc(0);
    const ctx = ctxFromRequest(req, rawBody);

    if (req.method === "POST" && !NON_JSON_POSTS.has(ctx.pathname)) {
      try {
        ctx.json = JSON.parse(rawBody.toString("utf8") || "{}");
      } catch {
        return res.status(400).json({ error: "malformed JSON body" });
      }
    }

    const deps = req.method === "GET" && CONFIG_ONLY_PAGES.has(ctx.pathname) ? getDeps() : await getRequestDeps();
    const result = await dispatch(ctx, deps);
    if (!result) return res.status(404).json({ error: "not found" });
    return sendResult(res, result);
  } catch (err) {
    // The path only, never the query: an OAuth callback carries a code there.
    logError("app_handler_error", err, { path: String(req.url ?? "").split("?")[0] });
    return res.status(500).json({ error: "internal error" });
  }
}
