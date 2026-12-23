/**
 * Every address on the site, in one table.
 *
 * POST /webhook is here for the local server and the tests. On Vercel it
 * has its own function (api/webhook.js), because it is called by an outside
 * system and should not share a failure with the pages. /meta/webhook has
 * its own too (api/meta-webhook.js), for the same reason.
 */
import {
  handleHome, handleSearchPage, SEARCH_PAGE_PATHS, handlePrivacy, handleTerms, handleChat, handleRobots, handleSitemap, handleHealth,
} from "./site.mjs";
import {
  handleLoginGet, handleLoginPost, handleLogout, handleSignupGet, handleSignupPost, handleOnboardingGet, handleOnboardingPost,
} from "./auth.mjs";
import { handleGoogleStart, handleGoogleCallback } from "./google.mjs";
import { handleForgotGet, handleForgotPost, handleResetGet, handleResetPost } from "./passwordReset.mjs";
import { handleDashboard, handleCall } from "./dashboard.mjs";
import {
  handleLeads, handleLeadNewGet, handleLeadNewPost, handleLead, handleLeadUpdate, handleLeadStage, handleLeadNote, handleLeadTask,
  handleLeadTaskDone, handleLeadDelete, handlePipeline, handleFollowUps, handleImportGet, handleImportPost, handleExport, handleReports,
} from "./leads.mjs";
import { handleEnquiryGet, handleEnquiryPost, handleFormLinkGet, handleFormLinkPost } from "./enquiry.mjs";
import { handleTeamGet, handleTeamInvite, handleTeamRemove, handleJoinGet, handleJoinPost } from "./team.mjs";
import { handleAlertsGet, handleAlertsOn, handleAlertsOff, handleAlertsTest, handleServiceWorker, handleManifest } from "./alerts.mjs";
import { handleLang } from "./lang.mjs";
import { handleWebhook } from "./webhook.mjs";
import { handleMetaPage, handleMetaPost, handleMetaConnect, handleMetaCallback, handleMetaVerify, handleMetaWebhook } from "./meta.mjs";
import { META_WEBHOOK_PATH } from "../lib/meta.mjs";
import { readerOf, asReader } from "../lib/i18n.mjs";

export const WEBHOOK_PATH = "/webhook";

const ROUTES = [
  ["GET", "/", handleHome],
  ...SEARCH_PAGE_PATHS.map((path) => ["GET", path, handleSearchPage]),
  ["GET", "/privacy", handlePrivacy],
  ["GET", "/terms", handleTerms],
  ["GET", "/chat", handleChat],
  ["GET", "/robots.txt", handleRobots],
  ["GET", "/sitemap.xml", handleSitemap],
  ["GET", "/health", handleHealth],

  ["GET", "/login", handleLoginGet],
  ["POST", "/login", handleLoginPost],
  ["POST", "/logout", handleLogout],
  ["GET", "/signup", handleSignupGet],
  ["POST", "/signup", handleSignupPost],
  ["GET", "/onboarding", handleOnboardingGet],
  ["POST", "/onboarding", handleOnboardingPost],
  ["GET", "/auth/google", handleGoogleStart],
  ["GET", "/auth/google/callback", handleGoogleCallback],
  ["GET", "/forgot-password", handleForgotGet],
  ["POST", "/forgot-password", handleForgotPost],
  ["GET", "/reset-password", handleResetGet],
  ["POST", "/reset-password", handleResetPost],

  ["GET", "/dashboard", handleDashboard],
  ["GET", "/call", handleCall],

  ["GET", "/leads", handleLeads],
  ["GET", "/leads/new", handleLeadNewGet],
  ["POST", "/leads/new", handleLeadNewPost],
  ["GET", "/leads/import", handleImportGet],
  ["POST", "/leads/import", handleImportPost],
  ["GET", "/leads/export.csv", handleExport],
  ["GET", "/leads/form", handleFormLinkGet],
  ["POST", "/leads/form", handleFormLinkPost],
  ["GET", "/leads/meta", handleMetaPage],
  ["POST", "/leads/meta", handleMetaPost],
  ["GET", "/meta/connect", handleMetaConnect],
  ["GET", "/meta/callback", handleMetaCallback],
  ["GET", "/alerts", handleAlertsGet],
  ["POST", "/alerts/on", handleAlertsOn],
  ["POST", "/alerts/off", handleAlertsOff],
  ["POST", "/alerts/test", handleAlertsTest],
  ["GET", "/sw.js", handleServiceWorker],
  ["GET", "/manifest.webmanifest", handleManifest],
  ["GET", "/team", handleTeamGet],
  ["POST", "/team/invite", handleTeamInvite],
  ["POST", "/team/remove", handleTeamRemove],
  ["GET", "/join", handleJoinGet],
  ["POST", "/join", handleJoinPost],
  ["GET", "/enquiry", handleEnquiryGet],
  ["POST", "/enquiry", handleEnquiryPost],
  ["GET", "/lead", handleLead],
  ["POST", "/lead/update", handleLeadUpdate],
  ["POST", "/lead/stage", handleLeadStage],
  ["POST", "/lead/note", handleLeadNote],
  ["POST", "/lead/task", handleLeadTask],
  ["POST", "/lead/task/done", handleLeadTaskDone],
  ["POST", "/lead/delete", handleLeadDelete],
  ["GET", "/pipeline", handlePipeline],
  ["GET", "/followups", handleFollowUps],
  ["GET", "/reports", handleReports],
  ["POST", "/lang", handleLang],

  ["POST", WEBHOOK_PATH, handleWebhook],
  ["GET", META_WEBHOOK_PATH, handleMetaVerify],
  ["POST", META_WEBHOOK_PATH, handleMetaWebhook],
];

/** True when a browser says the form was sent from another site. */
function fromAnotherSite(ctx) {
  const origin = ctx.headers?.origin;
  if (!origin) return false;
  try {
    return new URL(origin).host !== ctx.headers.host;
  } catch {
    return true;
  }
}

/** Runs the route for this request. Null when there is none. */
export async function dispatch(ctx, deps) {
  const route = ROUTES.find(([method, path]) => method === ctx.method && path === ctx.pathname);
  if (!route) return null;
  // Our forms are only ever sent from our own pages. The webhooks are not
  // forms and prove themselves with a signature instead.
  if (ctx.method === "POST" && ![WEBHOOK_PATH, META_WEBHOOK_PATH].includes(ctx.pathname) && fromAnotherSite(ctx)) {
    return { status: 403, body: { error: "forbidden" } };
  }
  // The page is written in the language this reader picked (lib/i18n.mjs).
  return asReader(readerOf(ctx), () => route[2](ctx, deps));
}
