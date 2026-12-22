/**
 * The site on your own computer: `npm start`, then http://localhost:3000.
 *
 * It runs the same routes as production, with two differences: accounts and
 * calls are kept in data/db.json instead of Redis, and the files in public/
 * are served by this file instead of by Vercel.
 */
import http from "node:http";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { dispatch } from "./routes/router.mjs";
import { ctxFromRequest, readRawBody, sendResult, createDeps } from "./lib/http.mjs";
import { createStore } from "./lib/store.mjs";
import { notFoundPage } from "./lib/legalPages.mjs";
import { logError } from "./lib/logger.mjs";

const here = path.dirname(fileURLToPath(import.meta.url));
const PUBLIC_FILES = { "/og-callnext.png": "image/png", "/favicon.svg": "image/svg+xml" };

export function startServer(env = process.env) {
  const deps = createDeps({ env, dir: here, makeStore: () => createStore(path.join(deps.config.DATA_DIR, "db.json")) });

  const server = http.createServer(async (req, res) => {
    try {
      const { pathname } = new URL(req.url ?? "/", "http://localhost");
      if (req.method === "GET" && PUBLIC_FILES[pathname]) {
        res.setHeader("Content-Type", PUBLIC_FILES[pathname]);
        return res.end(fs.readFileSync(path.join(here, "public", pathname)));
      }
      const rawBody = req.method === "POST" ? await readRawBody(req) : Buffer.alloc(0);
      const result = await dispatch(ctxFromRequest(req, rawBody), deps);
      return sendResult(res, result ?? { status: 404, html: notFoundPage() });
    } catch (err) {
      if (err?.tooLarge) return sendResult(res, { status: 413, body: { error: "request body too large" } });
      logError("handler_error", err, { path: String(req.url ?? "").split("?")[0] });
      return sendResult(res, { status: 500, body: { error: "internal error" } });
    }
  });
  server.listen(deps.config.PORT, () => console.log(`CallNext is running at http://localhost:${deps.config.PORT}`));
  return server;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) startServer();
