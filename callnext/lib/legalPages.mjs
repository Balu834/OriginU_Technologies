/**
 * The Privacy and Terms pages.
 *
 * The privacy page lists what this code really stores and which outside
 * services handle it. If the code starts storing something new, or a service
 * changes, change this page in the same commit.
 *
 * The wording is the owner's to approve: it is plain language written from
 * how the product works, not text reviewed by a lawyer.
 */
import { escapeHtml } from "./html.mjs";
import { appPage, brandHtml } from "./appShell.mjs";

const LEGAL_STYLES = `
  .top { background:var(--night); color:var(--night-ink); }
  .top-in { display:flex; align-items:center; justify-content:space-between; gap:16px; min-height:64px; }
  .legal { width:min(100% - 40px, 760px); margin:0 auto; padding:44px 0 72px; }
  .legal h1 { font-size:clamp(30px,5vw,44px); }
  .legal .when { margin-top:10px; color:var(--muted); font-size:14.5px; }
  .legal h2 { font-size:21px; margin:34px 0 10px; }
  .legal p, .legal li { font-size:16.5px; line-height:1.65; }
  .legal p + p { margin-top:12px; }
  .legal ul { margin:8px 0 0; padding-left:22px; display:grid; gap:6px; }
`;

function legalPage({ title, updated, body }) {
  return appPage({
    title,
    styles: LEGAL_STYLES,
    body: `<header class="top"><div class="wrap top-in">${brandHtml("/")}<a class="btn btn-night btn-sm" href="/login">Log in</a></div></header>
<main class="legal">
  <h1>${escapeHtml(title)}</h1>
  <p class="when">Last updated: ${escapeHtml(updated)}</p>
  ${body}
</main>`,
  });
}

const UPDATED = "22 December 2026";

export function privacyPage({ supportEmail }) {
  const email = escapeHtml(supportEmail);
  return legalPage({
    title: "Privacy",
    updated: "23 December 2026",
    body: `
  <p>CallNext is an AI lead caller run by OriginU Technologies, Hyderabad, India. This page says what we keep and why, in plain words.</p>

  <h2>What we keep about you</h2>
  <ul>
    <li>Your email address, to log you in.</li>
    <li>Your password, stored scrambled so that nobody, including us, can read it.</li>
    <li>Your business name, your name and your WhatsApp number, to set up your AI caller and to reach you about it.</li>
    <li>If you use "Continue with Google", Google tells us your email address and an account number. We never see your Google password, contacts or files.</li>
  </ul>

  <h2>What we keep about calls</h2>
  <p>For every call your AI caller makes or answers for your business, we keep the other person's phone number, the time and length of the call, a short summary, the answers the AI noted, and the written conversation.</p>
  <p>Only someone logged in to your account can see your calls. We look at them only to set up, fix or support your account.</p>

  <h2>What we keep about your leads</h2>
  <p>Your leads are the people you add yourself, bring in from a file, or who fill in your enquiry form or the lead form on your Facebook or Instagram ad. For each lead we keep the name, phone number, email address and other answers that were given, where the lead came from, its stage, your notes and your follow-up dates.</p>
  <p>If you connect your Facebook Page, Facebook tells us when that Page's lead ads get a new lead, and we read that lead's answers from Facebook. For this we keep an access key that Facebook gives us for your Page, kept encrypted. We only read your new leads. We do not post, message or change your ads. You can disconnect the Page at any time, and new leads then stop arriving.</p>
  <p>Only you and the staff you add to your account can see your leads. We look at them only to set up, fix or support your account.</p>

  <h2>Services that handle this information for us</h2>
  <ul>
    <li>Sarvam AI runs the phone calls and sends us the details of each finished call.</li>
    <li>Vercel hosts this website. Upstash stores the accounts, calls and leads.</li>
    <li>Google, if you choose to sign in with Google.</li>
    <li>Meta (Facebook and Instagram), if you connect your Facebook Page: it sends us the new leads from your lead ads.</li>
    <li>Resend sends password reset emails.</li>
    <li>Google Analytics may count visits to our public pages. It is never loaded on your dashboard or on a call page.</li>
  </ul>
  <p>We do not sell this information, and we do not use the people in your calls or leads for our own marketing.</p>

  <h2>Cookies</h2>
  <p>We set one cookie to keep you logged in, and one short-lived cookie while you sign in with Google. Google Analytics may set its own cookies on the public pages.</p>

  <h2>Deleting your information</h2>
  <p>Email <a href="mailto:${email}">${email}</a> from your login email and we will delete your account, its calls and its leads.</p>

  <h2>Questions</h2>
  <p>Write to <a href="mailto:${email}">${email}</a>.</p>`,
  });
}

export function termsPage({ supportEmail }) {
  const email = escapeHtml(supportEmail);
  return legalPage({
    title: "Terms",
    updated: UPDATED,
    body: `
  <p>These are the terms for using CallNext, an AI lead caller run by OriginU Technologies, Hyderabad, India. By creating an account you agree to them.</p>

  <h2>Early access</h2>
  <p>CallNext is in early access. Each AI caller is set up by hand with the business that will use it. Creating an account is free and does not by itself start any calls.</p>

  <h2>Who the AI may call</h2>
  <p>You may ask the AI to call only your own leads: people who enquired with your business, came from your own ads, or are your old leads and past customers. No bought lists and no strangers.</p>
  <p>You are responsible for having the right to call each number you give us, and for following the calling rules that apply to your business. If someone asks not to be called again, you must not ask the AI to call them again.</p>

  <h2>What the AI says</h2>
  <p>The AI does not pretend to be a person. If someone asks, it says truthfully that it is an AI assistant. It speaks from what you told us about your business, so what you tell us must be true.</p>

  <h2>Prices</h2>
  <p>The current plans and prices are on the <a href="/#pricing">home page</a>. We tell you the price before you pay anything.</p>

  <h2>No promise of results</h2>
  <p>We do not promise that calls will be answered or that any lead will buy. Calls depend on phone networks and outside services, and can sometimes fail.</p>

  <h2>Stopping</h2>
  <p>You can stop at any time by writing to us. We may pause or close an account that breaks these terms or is used to call people who should not be called.</p>

  <h2>Contact</h2>
  <p>Write to <a href="mailto:${email}">${email}</a>.</p>`,
  });
}

export function notFoundPage() {
  return legalPage({
    title: "Page not found",
    updated: UPDATED,
    body: `<p>There is nothing at this address.</p><p><a class="btn btn-primary" href="/">Go to the home page</a></p>`,
  }).replace(/<p class="when">.*?<\/p>/, "");
}
