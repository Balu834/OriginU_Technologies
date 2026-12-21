/**
 * GET /privacy, /terms, /data-deletion — public, static legal pages.
 *
 * No session and no store: these must load for anyone, including Meta's
 * reviewers and a caller who has never had an account.
 */
import { privacyPage, termsPage, dataDeletionPage } from "../lib/legalViews.mjs";
import { analyticsOn } from "../lib/analytics.mjs";

// The policy names Google Analytics only while it is switched on.
export const handlePrivacy = (_ctx, deps) => ({ status: 200, html: privacyPage({ analytics: analyticsOn(deps?.config) }) });
export const handleTerms = () => ({ status: 200, html: termsPage() });
export const handleDataDeletion = () => ({ status: 200, html: dataDeletionPage() });
