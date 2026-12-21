/**
 * Google Analytics (GA4) on the public pages: the home page, the search
 * pages and the sign-up form, so the owner can see how many people visit
 * and where they come from.
 *
 * Never the dashboard: its pages and addresses carry customers' leads.
 * A route opts in by wrapping its HTML in withAnalytics(); nothing is
 * tagged by default.
 *
 * Off unless GA_MEASUREMENT_ID is set. The tag switches Google's
 * advertising features off, because the privacy policy says visits are
 * only counted.
 */

// A measurement ID is public, but it is written into a <script>, so only
// the exact shape Google issues is accepted.
const MEASUREMENT_ID = /^G-[A-Z0-9]{4,20}$/;

function measurementId(config) {
  const id = String(config?.GA_MEASUREMENT_ID ?? "").trim();
  return MEASUREMENT_ID.test(id) ? id : "";
}

export const analyticsOn = (config) => Boolean(measurementId(config));

export function analyticsTag(config) {
  const id = measurementId(config);
  if (!id) return "";
  return `<script async src="https://www.googletagmanager.com/gtag/js?id=${id}"></script>
<script>window.dataLayer=window.dataLayer||[];function gtag(){dataLayer.push(arguments);}gtag('js',new Date());gtag('config','${id}',{allow_google_signals:false,allow_ad_personalization_signals:false});</script>`;
}

/** The page with the tag at the end of its <head>; unchanged when analytics is off. */
export function withAnalytics(html, config) {
  const tag = analyticsTag(config);
  return tag ? html.replace("</head>", () => `${tag}\n</head>`) : html;
}
