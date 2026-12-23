/**
 * The owner's page for leads from Facebook and Instagram lead ads: connect a
 * Page, pick it after Facebook, see it connected, disconnect it. It is handed
 * Page names only, never a Page's access token.
 */
import { escapeHtml as e } from "./html.mjs";
import { crmPage, flash } from "./leadViews.mjs";
import { OWNER_STYLES } from "./enquiryViews.mjs";
import { t } from "./i18n.mjs";

const STYLES = `${OWNER_STYLES}
  .pagepick { display:grid; gap:10px; margin-top:14px; }
  .pagepick label { display:flex; align-items:center; gap:12px; min-height:52px; padding:10px 14px; border:1px solid var(--line); border-radius:12px; background:var(--card); font-weight:600; cursor:pointer; }
  .pagepick input { width:20px; height:20px; accent-color:var(--accent); flex:none; }
`;
const BOLD = { b: "<b>", endb: "</b>" };

const picker = (workspace, pages) => `<section class="card panel">
  <div class="panel-head"><h2>${t("Pick your Page")}</h2></div>
  <p class="sub">${t("New leads from this Page's lead ads will come to {business}.", { business: e(workspace.name) })}</p>
  <form method="post" action="/leads/meta">
    <div class="pagepick">${pages.map((page, i) =>
      `<label><input type="radio" name="page" value="${e(page.id)}"${i === 0 ? " checked" : ""}>${e(page.name || page.id)}</label>`).join("")}</div>
    <div class="linkrow"><button class="btn btn-primary" type="submit">${t("Use this Page")}</button>
      <button class="btn btn-line" type="submit" name="do" value="forget">${t("Start again")}</button></div>
  </form>
</section>`;

const connected = (page, owner, ownerName) => `<section class="card panel">
  <div class="panel-head"><h2>${t("Connected to {page}", { page: e(page.name) })}</h2></div>
  ${page.problem ? `<p class="note note-error" role="status">${t("Facebook has stopped giving us this Page's leads. Connect the Page again.")}</p>` : ""}
  <p class="sub">${t("New leads from this Page's lead ads arrive here by themselves. They show under New leads in Follow-ups.")}</p>
  <p class="sub">${t("To hear about a new lead on your phone, {a}switch on alerts{enda}.", { a: `<a href="/alerts">`, enda: "</a>" })}</p>
  <p class="sub">${t("Leads from before you connected do not arrive by themselves. {a}Bring them in with the leads file{enda}.", { a: `<a href="/leads/import">`, enda: "</a>" })}</p>
  ${owner ? `<div class="linkrow"><a class="btn ${page.problem ? "btn-primary" : "btn-line"} btn-sm" href="/meta/connect">${t("Connect again")}</a></div>` : ""}
</section>
${owner ? `<section class="card panel">
  <div class="panel-head"><h2>${t("Disconnect the Page")}</h2></div>
  <p class="sub">${t("New leads from Facebook and Instagram then stop arriving here. The leads you already have stay.")}</p>
  <form method="post" action="/leads/meta" style="margin-top:14px"><input type="hidden" name="do" value="disconnect">
    <button class="btn btn-line btn-sm" type="submit">${t("Disconnect")}</button></form>
</section>` : `<p class="hintbar">${t("Only the owner, {owner}, can connect or disconnect the Page.", { owner: ownerName })}</p>`}`;

const start = (owner, ownerName) => `<section class="card panel">
  <div class="panel-head"><h2>${t("Connect your Facebook Page")}</h2></div>
  <p class="sub">${t("You do this once. After that, every new lead from your lead ads shows here as it comes in.")}</p>
  <ol class="howto">
    <li>${t("{b}Press the button{endb} and log in to Facebook. Use the Facebook account that is an admin of your Page.", BOLD)}</li>
    <li>${t("{b}Tick your Page{endb} on Facebook's screens and allow what it asks. CallNext only reads your new leads. It does not post, message or change your ads.", BOLD)}</li>
    <li>${t("{b}Pick the Page here.{endb} New leads then show under New leads in Follow-ups, with the ad they came from.", BOLD)}</li>
  </ol>
  ${owner ? `<div class="linkrow"><a class="btn btn-primary" href="/meta/connect">${t("Continue with Facebook")}</a></div>`
    : `<p class="hintbar">${t("Only the owner, {owner}, can connect or disconnect the Page.", { owner: ownerName })}</p>`}
</section>`;

export function metaLeadsPage({ workspace, owner = true, page = null, pages = null, message = "", helpUrl = "" }) {
  const ownerName = e(workspace.ownerName);
  return crmPage({
    workspace, active: "leads", title: t("Facebook and Instagram leads"), helpUrl, styles: STYLES,
    head: `<a class="back" href="/leads">← ${t("All leads")}</a><h1 style="margin-top:14px">${t("Facebook and Instagram leads")}</h1>
      <p class="lede">${t("People who fill in the lead form on your Facebook or Instagram ad become leads here, by themselves.")}</p>
      ${flash(message)}`,
    body: `${pages ? picker(workspace, pages) : ""}${page ? connected(page, owner, ownerName) : (pages ? "" : start(owner, ownerName))}`,
  });
}
