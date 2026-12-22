import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { analyticsTag, analyticsOn, withAnalytics } from "../lib/analytics.mjs";
import { handleLanding } from "../routes/dashboard.mjs";
import { handleSeoPage } from "../routes/seo.mjs";
import { handleSignupGet } from "../routes/accounts.mjs";
import { handlePrivacy, handleTerms } from "../routes/legal.mjs";
import { SEO_PAGES } from "../lib/seoContent.mjs";

const ON = { config: { GA_MEASUREMENT_ID: "G-TEST123456" } };
const OFF = { config: {} };
const ctx = (pathname = "/") => ({ pathname, query: new URLSearchParams(), headers: {} });

const publicPages = (deps) => ({
  home: handleLanding(ctx(), deps).html,
  search: handleSeoPage(ctx(SEO_PAGES[0].path), deps).html,
  signup: handleSignupGet(ctx("/signup"), deps).html,
});

test("without a measurement ID no public page loads anything from Google Analytics", () => {
  for (const [name, html] of Object.entries(publicPages(OFF))) {
    assert.doesNotMatch(html, /googletagmanager|gtag\(/, name);
  }
  assert.equal(analyticsOn(OFF.config), false);
});

test("with one, the home page, a search page and the sign-up form carry the tag once, inside <head>", () => {
  for (const [name, html] of Object.entries(publicPages(ON))) {
    const loads = html.match(/<script async src="https:\/\/www\.googletagmanager\.com\/gtag\/js\?id=G-TEST123456"><\/script>/g) ?? [];
    assert.equal(loads.length, 1, `${name}: one loader`);
    assert.match(html, /gtag\('config','G-TEST123456'/, name);
    assert.ok(html.indexOf("googletagmanager") < html.indexOf("</head>"), `${name}: tag sits in the head`);
    assert.equal(html.split("</head>").length, 2, `${name}: still one </head>`);
  }
});

test("the tag switches Google's advertising features off, as the privacy policy says", () => {
  const tag = analyticsTag(ON.config);
  assert.match(tag, /allow_google_signals:false/);
  assert.match(tag, /allow_ad_personalization_signals:false/);
});

test("anything that isn't a Google measurement ID is ignored, so nothing else can reach the page", () => {
  for (const bad of ['G-X"></script><script>alert(1)</script>', "UA-12345-1", "g-abc12345", "G-", " ", null, undefined]) {
    assert.equal(analyticsTag({ GA_MEASUREMENT_ID: bad }), "", String(bad));
    assert.equal(withAnalytics("<head></head>", { GA_MEASUREMENT_ID: bad }), "<head></head>");
  }
  assert.match(analyticsTag({ GA_MEASUREMENT_ID: "  G-AB12CD34EF " }), /id=G-AB12CD34EF"/, "spaces around a real ID are trimmed");
});

test("only the public pages opt in (seo.mjs twice: the search pages and the AI Lead Caller page); the dashboard and legal pages are never tagged", () => {
  const dir = path.join(path.dirname(fileURLToPath(import.meta.url)), "..", "routes");
  const callers = fs.readdirSync(dir)
    .filter((f) => f.endsWith(".mjs"))
    .flatMap((f) => (fs.readFileSync(path.join(dir, f), "utf8").match(/withAnalytics\(/g) ?? []).map(() => f))
    .sort();
  assert.deepEqual(callers, ["accounts.mjs", "dashboard.mjs", "seo.mjs", "seo.mjs"]);
  assert.doesNotMatch(handlePrivacy(ctx("/privacy"), ON).html, /googletagmanager/);
  assert.doesNotMatch(handleTerms(ctx("/terms"), ON).html, /googletagmanager/);
});

test("the privacy policy names Google Analytics only while it is switched on", () => {
  const on = handlePrivacy(ctx("/privacy"), ON).html;
  assert.match(on, /<strong>Website visits:<\/strong>/);
  assert.match(on, /<strong>Google \(Google Analytics\)<\/strong> counts visits to our public pages/);
  assert.match(on, /The dashboard is not measured/);
  const off = handlePrivacy(ctx("/privacy"), OFF).html;
  assert.doesNotMatch(off, /Google Analytics/);
  assert.doesNotMatch(handlePrivacy().html, /Google Analytics/, "still renders with no arguments");
});
