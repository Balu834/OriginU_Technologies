/**
 * Leads from Facebook and Instagram lead ads, arriving by themselves.
 *
 * HOW IT WORKS. The owner connects their Facebook Page once: "Continue with
 * Facebook", then pick the Page. We ask Meta to tell us about every new lead
 * on that Page (`subscribed_apps`, field `leadgen`). From then on Meta calls
 * /meta/webhook with each new lead's id; we read the lead with the Page's
 * own access token and add it the way an enquiry is added.
 *
 * Nobody sets the webhook up by hand. The first time a Page is connected we
 * ask Meta to send this app's lead news to /meta/webhook (`hearAboutLeads`).
 * Meta checks the address with a word we made a moment before and keep for
 * ten minutes, so no person ever sees or types it.
 *
 * WHAT IS TRUSTED.
 * - A delivery counts only when its X-Hub-Signature-256 is the HMAC of the
 *   raw body with our app secret.
 * - Connecting starts and ends in the owner's browser. `state` is random,
 *   single use, expires in 10 minutes, belongs to one business and must
 *   match a cookie set on this browser.
 * - A Page's access token never leaves the server and is never shown. It is
 *   kept sealed (AES-256-GCM, key made from the app secret), so a copy of
 *   the database alone cannot be used to act on anyone's Page.
 *
 * Off unless META_APP_ID, META_APP_SECRET and a public base URL are set.
 * META_LEADS_FOR says which businesses are offered it: "all", or business
 * ids separated by commas while Meta has not yet approved the app for
 * everyone's Pages. META_LOGIN_CONFIG_ID is the id of the login
 * "configuration" saved in the Meta app (Facebook Login for Business): a
 * User access token with the permissions in SCOPES. META_VERIFY_TOKEN is
 * only for a webhook set up by hand in Meta's dashboard.
 */
import crypto from "node:crypto";
import { toE164 } from "./phone.mjs";
import { fieldOf } from "./leadImport.mjs";
import { dayKey } from "./leads.mjs";

const GRAPH = "https://graph.facebook.com/v27.0";
const DIALOG = "https://www.facebook.com/v27.0/dialog/oauth";

/**
 * What Meta's documentation asks for to hear about a Page's leads and to read
 * them. Nothing here posts or messages. business_management is here because
 * Meta leaves a Page that belongs to a business portfolio out of the list of
 * Pages without it (seen on the first real connection). A new Meta app chooses
 * these in its login configuration, in the dashboard; they are sent from here
 * only when no configuration id is set.
 */
export const SCOPES = ["pages_show_list", "pages_read_engagement", "pages_manage_metadata", "pages_manage_ads", "leads_retrieval", "ads_management", "business_management"];

export const STATE_TTL_SECONDS = 10 * 60;
export const STATE_COOKIE = "cn_mstate";
export const CALLBACK_PATH = "/meta/callback";
export const META_WEBHOOK_PATH = "/meta/webhook";

/** The name a Meta lead is filed under when Meta does not say which ad it came from, and who its history lines are by. */
export const META_FORM = "Meta lead form";

const ID = /^\d{1,30}$/;
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function metaConfig(config = {}) {
  const appId = String(config.META_APP_ID ?? "").trim();
  const appSecret = String(config.META_APP_SECRET ?? "").trim();
  const verifyToken = String(config.META_VERIFY_TOKEN ?? "").trim();
  const base = String(config.PUBLIC_BASE_URL || "").trim().replace(/\/$/, "");
  return {
    available: Boolean(appId && appSecret && base),
    appId, appSecret, verifyToken,
    loginConfig: String(config.META_LOGIN_CONFIG_ID ?? "").trim(),
    redirectUri: base ? `${base}${CALLBACK_PATH}` : "",
    webhookUrl: base ? `${base}${META_WEBHOOK_PATH}` : "",
  };
}

/** Is this business offered the connection? */
export function metaLeadsOpenTo(config, workspaceId) {
  if (!metaConfig(config).available) return false;
  const who = String(config?.META_LEADS_FOR ?? "").split(",").map((part) => part.trim()).filter(Boolean);
  return who.includes("all") || who.includes(workspaceId);
}

/** True when two pieces of text are the same, compared without leaking where they differ. */
export function sameText(a, b) {
  const x = Buffer.from(String(a ?? ""));
  const y = Buffer.from(String(b ?? ""));
  return x.length === y.length && crypto.timingSafeEqual(x, y);
}

/** Checks Meta's signature on a delivery: "sha256=" and the HMAC-SHA256 of the raw body with the app secret. */
export function verifyMetaSignature({ secret, signature, rawBody }) {
  const given = /^sha256=([0-9a-f]{64})$/.exec(String(signature ?? ""));
  if (!secret || !given) return false;
  const expected = crypto.createHmac("sha256", secret).update(rawBody ?? "").digest();
  return crypto.timingSafeEqual(expected, Buffer.from(given[1], "hex"));
}

/** The new leads one delivery names, as [{ leadId, pageId }]. Anything that is not a lead on a Page is left out. */
export function newLeadsIn(payload) {
  if (payload?.object !== "page" || !Array.isArray(payload.entry)) return [];
  return payload.entry
    .flatMap((entry) => (Array.isArray(entry?.changes) ? entry.changes : []))
    .filter((change) => change?.field === "leadgen")
    .map((change) => ({ leadId: String(change.value?.leadgen_id ?? ""), pageId: String(change.value?.page_id ?? "") }))
    // Ids are numbers. Checking that here also keeps anything else out of the addresses we ask Meta for.
    .filter((lead) => ID.test(lead.leadId) && ID.test(lead.pageId));
}

const sealKey = (secret) => crypto.createHash("sha256").update(`callnext page token:${secret}`).digest();

/** Locks a Page's access token for keeping. */
export function seal(text, secret) {
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv("aes-256-gcm", sealKey(secret), iv);
  const body = Buffer.concat([cipher.update(String(text), "utf8"), cipher.final()]);
  return [iv, cipher.getAuthTag(), body].map((part) => part.toString("base64url")).join(".");
}

/** Opens what `seal` locked. "" when it was changed, or locked with another secret. */
export function unseal(sealed, secret) {
  try {
    const [iv, tag, body] = String(sealed ?? "").split(".").map((part) => Buffer.from(part, "base64url"));
    const decipher = crypto.createDecipheriv("aes-256-gcm", sealKey(secret), iv);
    decipher.setAuthTag(tag);
    return Buffer.concat([decipher.update(body), decipher.final()]).toString("utf8");
  } catch {
    return "";
  }
}

const stateKey = (state) => `mstate-${crypto.createHash("sha256").update(String(state)).digest("hex")}`;

/** Starts one attempt to connect, for one business. Returns the state to send to Facebook. */
export async function beginMetaConnect(store, { workspaceId, userId }) {
  const state = crypto.randomBytes(32).toString("hex");
  await store.saveSession(stateKey(state), { purpose: "meta-connect", workspaceId, userId, createdAt: new Date().toISOString() }, STATE_TTL_SECONDS);
  return state;
}

/** Looks up and uses up a state. Null when unknown, expired or already used. */
export async function consumeMetaState(store, state) {
  if (typeof state !== "string" || !/^[0-9a-f]{64}$/.test(state)) return null;
  const record = await store.getSession(stateKey(state));
  if (record?.purpose !== "meta-connect") return null;
  await store.deleteSession(stateKey(state));
  return record;
}

// Lax, not Strict: Facebook sends the browser back with a top-level navigation, and a Strict cookie would be left off it.
export const stateCookie = (state) => `${STATE_COOKIE}=${state}; HttpOnly; Secure; SameSite=Lax; Path=/meta; Max-Age=${STATE_TTL_SECONDS}`;
export const clearedStateCookie = () => `${STATE_COOKIE}=; HttpOnly; Secure; SameSite=Lax; Path=/meta; Max-Age=0`;

export function metaLoginUrl({ appId, redirectUri, state, loginConfig = "" }) {
  const asks = loginConfig ? { config_id: loginConfig } : { scope: SCOPES.join(",") };
  return `${DIALOG}?${new URLSearchParams({ client_id: appId, redirect_uri: redirectUri, state, response_type: "code", ...asks })}`;
}

/** Error codes Meta uses for "try again later": unknown, service, too many calls. */
const LATER_CODES = [1, 2, 4, 17, 32, 613];

/**
 * One request to Meta's Graph API. Returns { data }, or { failed: "later" }
 * when trying again may work, or { failed: "refused" } when it will not.
 */
async function graph(fetchImpl, path, { method = "GET", params = {} } = {}) {
  const query = new URLSearchParams(params).toString();
  let res;
  let json = null;
  try {
    res = method === "POST"
      ? await fetchImpl(`${GRAPH}${path}`, { method, headers: { "Content-Type": "application/x-www-form-urlencoded" }, body: query })
      : await fetchImpl(`${GRAPH}${path}?${query}`, { method });
    json = await res.json();
  } catch {
    if (!res) return { failed: "later" };
  }
  if (res.ok && json && !json.error) return { data: json };
  const later = res.status >= 500 || json?.error?.is_transient === true || LATER_CODES.includes(json?.error?.code);
  return { failed: later ? "later" : "refused" };
}

/** A token with the proof that the call comes from our own server, as Meta recommends for server calls. */
const signed = (token, appSecret) => ({ access_token: token, appsecret_proof: crypto.createHmac("sha256", appSecret).update(token).digest("hex") });

/**
 * Swaps the code Facebook sent back for the Pages this person manages, each
 * with its own access token. Null when Facebook refuses.
 */
export async function pagesForCode({ code, appId, appSecret, redirectUri, fetchImpl = fetch }) {
  if (typeof code !== "string" || !code) return null;
  const first = await graph(fetchImpl, "/oauth/access_token", { params: { client_id: appId, client_secret: appSecret, redirect_uri: redirectUri, code } });
  if (!first.data?.access_token) return null;
  // A Page token made from a long-lived user token does not run out by itself.
  const long = await graph(fetchImpl, "/oauth/access_token", {
    params: { grant_type: "fb_exchange_token", client_id: appId, client_secret: appSecret, fb_exchange_token: first.data.access_token },
  });
  if (!long.data?.access_token) return null;
  const pages = await graph(fetchImpl, "/me/accounts", { params: { fields: "id,name,access_token", limit: "100", ...signed(long.data.access_token, appSecret) } });
  if (!Array.isArray(pages.data?.data)) return null;
  return pages.data.data
    .filter((page) => ID.test(String(page?.id ?? "")) && typeof page.access_token === "string" && page.access_token)
    .map((page) => ({ id: String(page.id), name: String(page.name ?? "").replace(/\s+/g, " ").trim().slice(0, 120), token: page.access_token }));
}

/** Asks Meta to tell us about every new lead on a Page. True when Meta agreed. */
export async function subscribePage({ pageId, token, appSecret, fetchImpl = fetch }) {
  const res = await graph(fetchImpl, `/${pageId}/subscribed_apps`, { method: "POST", params: { subscribed_fields: "leadgen", ...signed(token, appSecret) } });
  return res.data?.success === true;
}

/** Tells Meta to stop. Nothing depends on the answer: a Page we have forgotten is ignored anyway. */
export async function unsubscribePage({ pageId, token, appSecret, fetchImpl = fetch }) {
  await graph(fetchImpl, `/${pageId}/subscribed_apps`, { method: "DELETE", params: signed(token, appSecret) });
}

const verifyKey = (word) => `mverify-${crypto.createHash("sha256").update(String(word)).digest("hex")}`;

/** Is this a word we made, minutes ago, for Meta's check of our address? */
export async function ourVerifyWord(store, word) {
  if (typeof word !== "string" || !/^[0-9a-f]{64}$/.test(word)) return false;
  return (await store.getSession(verifyKey(word)))?.purpose === "meta-verify";
}

/**
 * Makes sure Meta sends this app's "new lead on a Page" news to our address.
 * Asked with the app's own token. When it is not set yet, we give Meta a
 * fresh random word; Meta calls the address with it before it agrees, and
 * `ourVerifyWord` knows it. True when the news is coming to us.
 */
export async function hearAboutLeads({ store, appId, appSecret, webhookUrl, fetchImpl = fetch }) {
  const access_token = `${appId}|${appSecret}`;
  const now = await graph(fetchImpl, `/${appId}/subscriptions`, { params: { access_token } });
  const list = Array.isArray(now.data?.data) ? now.data.data : [];
  const set = list.some((sub) => sub?.object === "page" && sub.active !== false && sub.callback_url === webhookUrl
    && (Array.isArray(sub.fields) ? sub.fields : []).some((field) => (field?.name ?? field) === "leadgen"));
  if (set) return true;
  const word = crypto.randomBytes(32).toString("hex");
  await store.saveSession(verifyKey(word), { purpose: "meta-verify" }, STATE_TTL_SECONDS);
  const made = await graph(fetchImpl, `/${appId}/subscriptions`, {
    method: "POST", params: { object: "page", callback_url: webhookUrl, fields: "leadgen", include_values: "true", verify_token: word, access_token },
  });
  return made.data?.success === true;
}

/** Reads one lead: what the person filled in, and which ad it came from. */
export function readLead({ leadId, token, appSecret, fetchImpl = fetch }) {
  return graph(fetchImpl, `/${leadId}`, { params: { fields: "id,created_time,field_data,campaign_name,platform", ...signed(token, appSecret) } });
}

const AD_PLATFORMS = { fb: "Facebook ad", ig: "Instagram ad" };
const tidy = (value, max) => String(value ?? "").replace(/\s+/g, " ").trim().slice(0, max);

/**
 * A lead as Meta describes it, as the fields a lead has here. The form's own
 * questions ("which_treatment?") are kept as words in `need`, so nothing the
 * person wrote is lost. A phone number we cannot read is kept there too.
 */
export function leadFromMeta(lead, { timezone = "Asia/Kolkata" } = {}) {
  const found = { name: "", first: "", last: "", phone: "", email: "", area: "" };
  const needs = [];
  const other = [];
  for (const item of Array.isArray(lead?.field_data) ? lead.field_data : []) {
    const key = String(item?.name ?? "");
    const value = tidy((Array.isArray(item?.values) ? item.values : []).filter(Boolean).join(", "), 300);
    if (!value) continue;
    const field = fieldOf(key);
    if (key === "first_name") found.first = value;
    else if (key === "last_name") found.last = value;
    else if (field === "name" && !found.name) found.name = value;
    else if (field === "phone" && !found.phone) {
      const number = toE164(value);
      if (number && number.replace(/\D/g, "").length >= 10) found.phone = number;
      else other.push(`Phone as typed: ${value}`);
    } else if (field === "email" && !found.email && EMAIL.test(value)) found.email = value.toLowerCase();
    else if (field === "area" && !found.area) found.area = value;
    else if (field === "need") needs.push(value);
    else other.push(`${tidy(key.replace(/_/g, " "), 80)}: ${value}`);
  }
  const ad = AD_PLATFORMS[String(lead?.platform ?? "").toLowerCase()];
  const campaign = tidy(lead?.campaign_name, 60);
  const created = Date.parse(lead?.created_time ?? "");
  const name = found.name || [found.first, found.last].filter(Boolean).join(" ");
  return {
    // A form that asked only for an email still gives a lead that can be opened and read.
    name: tidy(name || (found.phone ? "" : found.email), 120),
    phone: found.phone, email: tidy(found.email, 254), area: tidy(found.area, 120),
    need: tidy([...needs, ...other].join("; "), 300),
    source: tidy(ad ? (campaign ? `${ad}: ${campaign}` : ad) : META_FORM, 60),
    ...(Number.isFinite(created) && created <= Date.now() ? { enquiredOn: dayKey(timezone, created) } : {}),
  };
}
