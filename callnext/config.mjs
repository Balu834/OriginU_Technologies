/**
 * Configuration: .env (when present) merged with process.env, with defaults.
 *
 * Nothing here is required to start. Each feature switches itself on when
 * its keys are set, and the pages say so plainly when one is off:
 *
 *   KV_REST_API_URL / KV_REST_API_TOKEN   the database (Upstash Redis). Set by
 *                                         Vercel when the store is connected.
 *   SARVAM_WEBHOOK_SECRET                 lets Sarvam deliver finished calls.
 *   GOOGLE_CLIENT_ID / _SECRET            "Continue with Google".
 *   RESEND_API_KEY / RESET_EMAIL_FROM     "Forgot password?" emails.
 *   SUPPORT_WHATSAPP_NUMBER               the "Ask for a demo" WhatsApp chat.
 *   GA_MEASUREMENT_ID                     visit counting on the public pages.
 *   META_APP_ID / _SECRET / _VERIFY_TOKEN leads from Facebook and Instagram
 *   META_LOGIN_CONFIG_ID, META_LEADS_FOR  lead ads arriving by themselves.
 */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const here = path.dirname(fileURLToPath(import.meta.url));

export function readEnvFile(dir = here) {
  const p = path.join(dir, ".env");
  if (!fs.existsSync(p)) return {};
  return Object.fromEntries(
    fs
      .readFileSync(p, "utf8")
      .split(/\r?\n/)
      .filter((l) => l.trim() && !l.trim().startsWith("#") && l.includes("="))
      .map((l) => {
        const i = l.indexOf("=");
        return [l.slice(0, i).trim(), l.slice(i + 1).trim().replace(/^["']|["']$/g, "")];
      })
  );
}

export function loadConfig(env = process.env, dir = here) {
  const merged = { ...readEnvFile(dir), ...env };
  return {
    // Where this site lives. Reset links and the Google callback are built
    // from this, never from a request's Host header.
    PUBLIC_BASE_URL: merged.PUBLIC_BASE_URL || "https://callnext.originutech.in",
    // The signing secret Sarvam shows once when a webhook is created
    // (it starts with "whsec_"). Without it no call is accepted.
    SARVAM_WEBHOOK_SECRET: merged.SARVAM_WEBHOOK_SECRET ?? "",
    // A Google Cloud OAuth client (Web application) whose authorised redirect
    // URI is <PUBLIC_BASE_URL>/auth/google/callback. Without both, the Google
    // button is simply not shown.
    GOOGLE_CLIENT_ID: merged.GOOGLE_CLIENT_ID ?? "",
    GOOGLE_CLIENT_SECRET: merged.GOOGLE_CLIENT_SECRET ?? "",
    RESEND_API_KEY: merged.RESEND_API_KEY ?? "",
    RESET_EMAIL_FROM: merged.RESET_EMAIL_FROM ?? "",
    SUPPORT_WHATSAPP_NUMBER: merged.SUPPORT_WHATSAPP_NUMBER ?? "",
    SUPPORT_EMAIL: merged.SUPPORT_EMAIL ?? "support@originutech.in",
    GA_MEASUREMENT_ID: merged.GA_MEASUREMENT_ID ?? "",
    // The Meta app that reads leads from lead ads (lib/meta.mjs). The secret
    // signs what Meta sends us. The verify token is only for a webhook set up
    // by hand in Meta's dashboard; the code sets the webhook up by itself.
    // META_LEADS_FOR is "all", or business ids separated by commas: who is
    // offered "Connect your Facebook Page".
    META_APP_ID: merged.META_APP_ID ?? "",
    META_APP_SECRET: merged.META_APP_SECRET ?? "",
    META_VERIFY_TOKEN: merged.META_VERIFY_TOKEN ?? "",
    META_LOGIN_CONFIG_ID: merged.META_LOGIN_CONFIG_ID ?? "",
    META_LEADS_FOR: merged.META_LEADS_FOR ?? "",
    PORT: Number(merged.PORT ?? 3000),
    DATA_DIR: merged.DATA_DIR ?? path.join(dir, "data"),
  };
}
