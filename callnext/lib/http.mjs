/**
 * The plumbing between Node's request / response objects and the route
 * functions, shared by the Vercel functions (api/) and the local server
 * (server.mjs) so the two cannot drift apart.
 *
 * A route receives `ctx` and returns { status, html? | rawText? | body?,
 * headers? }.
 */
import { loadConfig } from "../config.mjs";
import { createAccountService } from "./accounts.mjs";
import { createLeadService } from "./leads.mjs";
import { createAlertService } from "./alerts.mjs";

/** Larger than any call Sarvam sends, small enough that nobody can fill memory. */
export const MAX_BODY_BYTES = 2 * 1024 * 1024;

export function ctxFromRequest(req, rawBody = Buffer.alloc(0)) {
  const url = new URL(req.url ?? "/", `http://${req.headers?.host ?? "localhost"}`);
  return { method: req.method, pathname: url.pathname, query: url.searchParams, headers: req.headers ?? {}, rawBody };
}

/** Reads the whole body. Rejects with `tooLarge` set when it passes the limit. */
export function readRawBody(req, limit = MAX_BODY_BYTES) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    let size = 0;
    req.on("data", (chunk) => {
      size += chunk.length;
      if (size > limit) {
        reject(Object.assign(new Error("request body too large"), { tooLarge: true }));
        req.destroy();
        return;
      }
      chunks.push(chunk);
    });
    req.on("end", () => resolve(Buffer.concat(chunks)));
    req.on("error", reject);
  });
}

export function sendResult(res, result) {
  res.setHeader("X-Content-Type-Options", "nosniff");
  res.setHeader("X-Frame-Options", "DENY");
  res.setHeader("Referrer-Policy", "strict-origin-when-cross-origin");
  for (const [name, value] of Object.entries(result.headers ?? {})) res.setHeader(name, value);
  res.statusCode = result.status;
  if (result.html !== undefined) {
    res.setHeader("Content-Type", "text/html; charset=utf-8");
    // Anything not explicitly public may show one business's leads.
    if (!res.getHeader("Cache-Control")) res.setHeader("Cache-Control", "no-store");
    return res.end(result.html);
  }
  if (result.rawText !== undefined) {
    res.setHeader("Content-Type", result.contentType ?? "text/plain; charset=utf-8");
    return res.end(result.rawText);
  }
  res.setHeader("Content-Type", "application/json; charset=utf-8");
  return res.end(JSON.stringify(result.body ?? {}));
}

/**
 * What every route is handed. `makeStore` is called on first use, so a page
 * that needs no database (the home page) still loads when none is connected.
 */
export function createDeps({ env = process.env, dir, makeStore }) {
  const config = loadConfig(env, dir);
  let store;
  let accounts;
  let leads;
  let alerts;
  return {
    config,
    get store() { return (store ??= makeStore()); },
    get accounts() { return (accounts ??= createAccountService(this.store)); },
    get leads() { return (leads ??= createLeadService(this.store)); },
    get alerts() { return (alerts ??= createAlertService(this)); },
  };
}
