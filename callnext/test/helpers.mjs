/** A whole site in memory for a test: no disk, no network, and no log noise. */
import crypto from "node:crypto";
import { dispatch } from "../routes/router.mjs";
import { createDeps } from "../lib/http.mjs";
import { createStore } from "../lib/store.mjs";
import { COOKIE_NAME } from "../lib/auth.mjs";

export const SECRET = "whsec_test_only";
/** Made-up settings that switch on leads from Facebook and Instagram, for every business. */
export const META = {
  META_APP_ID: "1234567890", META_APP_SECRET: "meta-secret-test-only", META_VERIFY_TOKEN: "verify-word-test-only", META_LEADS_FOR: "all",
  PUBLIC_BASE_URL: "https://callnext.test",
};
export const GOOD_PASSWORD = "a-long-test-password";

export async function quietly(fn) {
  const { log, error } = console;
  console.log = console.error = () => {};
  try { return await fn(); } finally { Object.assign(console, { log, error }); }
}

export function makeApp(env = {}) {
  const store = createStore(null);
  const deps = createDeps({ env: { SARVAM_WEBHOOK_SECRET: SECRET, ...env }, dir: "/nowhere", makeStore: () => store });
  const sent = [];
  deps.mailer = { configured: true, send: async (mail) => { sent.push(mail); return true; } };

  const request = (method, pathname, { cookie = "", query = {}, body = "", headers = {} } = {}) =>
    quietly(() => dispatch({
      method, pathname, query: new URLSearchParams(query), rawBody: Buffer.from(body),
      headers: { host: "callnext.test", ...(cookie ? { cookie } : {}), ...headers },
    }, deps));

  const app = {
    deps, store, sent,
    get: (pathname, options) => request("GET", pathname, options),
    post: (pathname, form = {}, options = {}) => request("POST", pathname, { ...options, body: new URLSearchParams(form).toString() }),
    /** Delivers a call the way Sarvam does: the raw body, signed with the shared secret. */
    deliver(payload, { secret = SECRET, at = Date.now(), signature } = {}) {
      const body = typeof payload === "string" ? payload : JSON.stringify(payload);
      const timestamp = String(Math.floor(at / 1000));
      const sig = signature ?? `sha256=${crypto.createHmac("sha256", secret).update(`${timestamp}.`).update(body).digest("hex")}`;
      return request("POST", "/webhook", { body, headers: { "sarvam-timestamp": timestamp, "sarvam-signature": sig } });
    },
    /** Delivers "this Page has a new lead" the way Meta does: the raw body, signed with the app secret. */
    metaDeliver(payload, { secret = META.META_APP_SECRET, signature } = {}) {
      const body = typeof payload === "string" ? payload : JSON.stringify(payload);
      const sig = signature ?? `sha256=${crypto.createHmac("sha256", secret).update(body).digest("hex")}`;
      return request("POST", "/meta/webhook", { body, headers: { "x-hub-signature-256": sig } });
    },
    /** Signs up, fills in the business, and returns the login cookie and the business. */
    async owner(email, name = "City Dental Clinic") {
      const signup = await app.post("/signup", { email, password: GOOD_PASSWORD });
      const cookie = cookieOf(signup);
      await app.post("/onboarding", { name, ownerName: "Test Owner", whatsapp: "98765 00000" }, { cookie });
      const user = await store.getUserByEmail(email);
      return { cookie, user, workspace: await store.getWorkspace(user.workspaceId) };
    },
  };
  return app;
}

/** The login cookie a response set, as the browser would send it back. */
export function cookieOf(res) {
  const set = [res?.headers?.["Set-Cookie"] ?? []].flat().find((c) => c.startsWith(`${COOKIE_NAME}=`));
  return set ? set.split(";")[0] : "";
}

/** An incoming call as Sarvam describes one, for the given business. */
export const incomingCall = (workspaceId, overrides = {}) => ({
  app_id: "agent-1", app_version: 3, deployment_id: "dep-1", interaction_id: "20261222/abc",
  user_phone_number: "+919876500001", agent_phone_number: "+918000000000", duration: 84,
  final_agent_variables: { call_summary: "Wants a cleaning on Saturday.", interest_level: "interested", need: "Cleaning", do_not_call: "no" },
  output_agent_variables: {},
  start_datetime: "2026-12-22T08:00:00Z", end_datetime: "2026-12-22T08:01:24Z",
  interaction_transcript: [
    { role: "agent", en_text: "Hello, I am an AI assistant.", indic_text: "నమస్తే, నేను AI అసిస్టెంట్‌ని." },
    { role: "user", en_text: "Tell me.", indic_text: "చెప్పండి." },
  ],
  metadata: { workspace_id: workspaceId },
  ...overrides,
});
