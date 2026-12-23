/**
 * The Team page (who can log in to a business) and the pages an invite link
 * opens. An invite page names the business only to somebody holding a link
 * that still works.
 */
import { escapeHtml as e } from "./html.mjs";
import { authPage } from "./authViews.mjs";
import { crmPage, flash } from "./leadViews.mjs";
import { OWNER_STYLES } from "./enquiryViews.mjs";
import { formatDay, dayKey } from "./leads.mjs";
import { MAX_STAFF } from "./accounts.mjs";
import { t } from "./i18n.mjs";

const TEAM_STYLES = `${OWNER_STYLES}
  .people { list-style:none; margin:14px 0 0; padding:0; display:grid; gap:10px; }
  .people li { display:grid; gap:2px; padding:14px 16px; border-radius:14px; border:1px solid var(--line); background:var(--wash); }
  .people b { font-size:16px; overflow-wrap:anywhere; }
  .people span { color:var(--muted); font-size:14.5px; overflow-wrap:anywhere; }
  .people .danger { margin-top:8px; }
`;

const BOLD = { b: "<b>", endb: "</b>" };

/** The owner's page: who is in, the invite link, and what staff can do. */
export function teamPage({ workspace, user, link = "", invite = null, message = "", helpUrl = "" }) {
  const members = workspace.members ?? [];
  const today = dayKey(workspace.timezone);
  const day = (iso) => formatDay(dayKey(workspace.timezone, Date.parse(iso)), today);
  const business = e(workspace.name);
  const share = `https://wa.me/?text=${encodeURIComponent(t("Join {business} on CallNext. Open this link and create your own login: {link}", { business: workspace.name, link }))}`;
  const adding = members.length >= MAX_STAFF
    ? `<p class="sub">${t("You have {n} staff logins, the most one business has. Remove one to add another.", { n: MAX_STAFF })}</p>`
    : invite ? `<p class="sub">${t("Send this link to one person. It works once, and stops working after {day}.", { day: e(day(invite.expiresAt)) })}</p>
      <div class="linkrow">
        <input id="invite-link" readonly value="${e(link)}" aria-label="${t("Invite link")}" onfocus="this.select()">
        <button class="btn btn-primary btn-sm" type="button" data-copy="${e(link)}">${t("Copy link")}</button>
        <a class="btn btn-line btn-sm" href="${e(share)}" target="_blank" rel="noopener">${t("Share on WhatsApp")}</a>
      </div>
      <ol class="howto">
        <li>${t("{b}They open the link{endb} on their own phone or computer.", BOLD)}</li>
        <li>${t("{b}They create their own login{endb}, with Google or with an email and a password.", BOLD)}</li>
        <li>${t("{b}They type their name and join.{endb} They show in the list above.", BOLD)}</li>
      </ol>
      <form method="post" action="/team/invite" style="margin-top:16px"><input type="hidden" name="do" value="cancel">
        <button class="btn btn-line btn-sm" type="submit">${t("Cancel this link")}</button></form>`
      : `<p class="sub">${t("Make a link and send it to one person. They create their own login and join {business}. Never share your own password.", { business })}</p>
      <form method="post" action="/team/invite" style="margin-top:14px"><input type="hidden" name="do" value="make">
        <button class="btn btn-primary" type="submit">${t("Make an invite link")}</button></form>`;
  return crmPage({
    workspace, active: "", title: t("Team"), helpUrl, styles: TEAM_STYLES,
    head: `<a class="back" href="/dashboard">← ${t("Calls")}</a><h1 style="margin-top:14px">${t("Team")}</h1>
      <p class="lede">${t("The people who can log in to {business}.", { business })}</p>
      ${flash(message)}`,
    body: `<section class="card panel">
      <div class="panel-head"><h2>${t("People")}</h2></div>
      <ul class="people">
        <li><b>${e(workspace.ownerName)}</b><span>${e(user.email)}</span><span>${t("Owner (you)")}</span></li>
        ${members.map((m) => `<li><b>${e(m.name)}</b><span>${e(m.email)}</span><span>${t("Staff · joined {day}", { day: e(day(m.joinedAt)) })}</span>
          <details class="danger"><summary>${t("Remove {name}", { name: e(m.name) })}</summary>
            <p>${t("They will no longer see {business}'s leads and calls. The notes they wrote stay.", { business })}</p>
            <form method="post" action="/team/remove"><input type="hidden" name="user" value="${e(m.userId)}">
              <button class="btn btn-line btn-sm" type="submit">${t("Yes, remove {name}", { name: e(m.name) })}</button></form>
          </details></li>`).join("")}
      </ul>
    </section>
    <section class="card panel">
      <div class="panel-head"><h2>${t("Add a staff login")}</h2></div>
      ${adding}
    </section>
    <section class="card panel">
      <div class="panel-head"><h2>${t("What staff can do")}</h2></div>
      <p class="sub">${t("Staff see and work on all your leads, calls and follow-ups, and can add and import leads. Only you can export the leads, delete a lead, change the enquiry form, and add or remove people.")}</p>
    </section>`,
  });
}

/** What a staff member sees on the Team page. */
export function staffPage({ workspace, user, helpUrl = "" }) {
  const business = e(workspace.name);
  return crmPage({
    workspace, active: "", title: t("Team"), helpUrl, styles: TEAM_STYLES,
    head: `<a class="back" href="/dashboard">← ${t("Calls")}</a><h1 style="margin-top:14px">${t("Team")}</h1>
      <p class="lede">${t("You are staff at {business}, logged in as {email}.", { business, email: e(user.email) })}</p>`,
    body: `<section class="card panel">
      <div class="panel-head"><h2>${t("What you can do")}</h2></div>
      <p class="sub">${t("You see and work on all of {business}'s leads, calls and follow-ups, and you can add and import leads. Only the owner, {owner}, can export the leads, delete a lead, change the enquiry form, and add or remove people.", { business, owner: e(workspace.ownerName) })}</p>
    </section>`,
  });
}

/**
 * The first stop of an invite link. A link opened from WhatsApp or email
 * arrives without the login cookie, so this page only moves on to the same
 * address from inside the site, where the cookie is sent.
 */
export function joinContinuePage(location) {
  const href = e(location);
  return `<!doctype html>
<html lang="en"><head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="robots" content="noindex, nofollow">
<meta http-equiv="refresh" content="0;url=${href}">
<title>Opening your invite</title>
</head><body style="font-family:system-ui,sans-serif;padding:40px;text-align:center">
<p>Opening your invite… <a href="${href}">Continue</a></p>
</body></html>`;
}

/** Somebody with a good link who is not logged in yet. */
export function joinStartPage({ workspace }) {
  return authPage({
    title: `Join ${workspace.name}`,
    heading: `Join ${e(workspace.name)}`,
    lede: `${workspace.ownerName} invited you to work on ${workspace.name}'s leads in CallNext. First create your own login. You come back here by yourself after that.`,
    content: `
  <a class="btn btn-primary btn-block" href="/signup">Create my login</a>
  <p class="alt">Already have a CallNext login? <a href="/login">Log in</a></p>`,
  });
}

/** The last step: their name, and the button that lets them in. */
export function joinPage({ workspace, user, token, name = "", error = "" }) {
  return authPage({
    title: `Join ${workspace.name}`,
    heading: `Join ${e(workspace.name)}`,
    lede: `You are logged in as ${user.email}. Type your name, so ${workspace.ownerName} can see who wrote each note.`,
    error,
    content: `
  <form method="post" action="/join">
    <input type="hidden" name="b" value="${e(workspace.id)}"><input type="hidden" name="k" value="${e(token)}">
    <div class="field"><label for="name">Your name</label>
      <input id="name" name="name" autocomplete="name" maxlength="80" required value="${e(name)}"></div>
    <button class="btn btn-primary btn-block" type="submit">Join ${e(workspace.name)}</button>
  </form>
  <form method="post" action="/logout"><p class="alt"><button class="btn btn-line btn-sm" type="submit">Log out</button></p></form>`,
  });
}

/** A login that already holds a business cannot also join another. */
export function joinTakenPage({ workspace, own, user }) {
  return authPage({
    title: "This login already has a business",
    heading: "This login already has a business",
    lede: `${user.email} is a login for ${own.name}. One login works for one business. To join ${workspace.name}, log out, open the invite link again and create a login with another email.`,
    content: `
  <a class="btn btn-primary btn-block" href="/dashboard">Go to ${e(own.name)}</a>
  <form method="post" action="/logout"><p class="alt"><button class="btn btn-line btn-sm" type="submit">Log out</button></p></form>`,
  });
}

/** A wrong, used, cancelled or old link. It names no business. */
export function joinGonePage() {
  return authPage({
    title: "This invite link does not work",
    heading: "This invite link does not work",
    lede: "It may have been used already, cancelled, or made more than a week ago. Ask the owner of the business for a new link.",
    content: `
  <p class="alt"><a href="/login">Log in to CallNext</a></p>`,
  });
}
