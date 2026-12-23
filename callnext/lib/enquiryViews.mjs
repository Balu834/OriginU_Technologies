/**
 * The enquiry form a business shares with the public, and the owner's page
 * that holds its link. The public form shows the business's name and nothing
 * else of theirs.
 */
import { escapeHtml as e } from "./html.mjs";
import { appPage, brandHtml } from "./appShell.mjs";
import { crmPage, flash } from "./leadViews.mjs";
import { t, wordsIn } from "./i18n.mjs";

/** The languages the public form can be shown in. */
export const FORM_LANGS = { en: "English", te: "తెలుగు", hi: "हिन्दी" };

const WORDS = {
  en: {
    eyebrow: "Enquiry", title: "Send us your enquiry",
    lede: "Leave your number and what you need. We will get back to you.",
    name: "Your name", phone: "Phone number", example: "For example 98765 43210.", need: "What do you need?", send: "Send enquiry",
    fine: (b) => `Your details go only to ${b}, to contact you about this enquiry.`,
    thanks: "Thank you", got: (b) => `${b} has your enquiry and will get back to you.`,
    many: "Too many enquiries were sent from here. Please try again later.",
    full: (b) => `This form cannot take more enquiries right now. Please contact ${b} directly.`,
    needPhone: "Enter your phone number, so they can reach you.",
    badPhone: "That phone number doesn't look right. Use the full number, for example 98765 43210.",
  },
  te: {
    eyebrow: "ఎంక్వైరీ", title: "మీ ఎంక్వైరీ పంపండి",
    lede: "మీ ఫోన్ నంబర్, మీకు ఏం కావాలో రాయండి. మేము మిమ్మల్ని సంప్రదిస్తాము.",
    name: "మీ పేరు", phone: "ఫోన్ నంబర్", example: "ఉదాహరణకు 98765 43210.", need: "మీకు ఏం కావాలి?", send: "ఎంక్వైరీ పంపండి",
    fine: (b) => `మీ వివరాలు ${b} కు మాత్రమే వెళ్తాయి, ఈ ఎంక్వైరీ గురించి మిమ్మల్ని సంప్రదించడానికి.`,
    thanks: "ధన్యవాదాలు", got: (b) => `మీ ఎంక్వైరీ ${b} కు అందింది. వారు మిమ్మల్ని సంప్రదిస్తారు.`,
    many: "ఇక్కడి నుండి చాలా ఎంక్వైరీలు వచ్చాయి. దయచేసి కాసేపటి తర్వాత మళ్లీ ప్రయత్నించండి.",
    full: (b) => `ఈ ఫారం ప్రస్తుతం మరిన్ని ఎంక్వైరీలు తీసుకోలేదు. దయచేసి ${b} ను నేరుగా సంప్రదించండి.`,
    needPhone: "మీ ఫోన్ నంబర్ రాయండి. అప్పుడే వారు మిమ్మల్ని సంప్రదించగలరు.",
    badPhone: "ఈ ఫోన్ నంబర్ సరిగ్గా లేదు. పూర్తి నంబర్ రాయండి, ఉదాహరణకు 98765 43210.",
  },
  hi: {
    eyebrow: "पूछताछ", title: "अपनी पूछताछ भेजें",
    lede: "अपना फ़ोन नंबर और अपनी ज़रूरत लिखें। हम आपसे संपर्क करेंगे।",
    name: "आपका नाम", phone: "फ़ोन नंबर", example: "जैसे 98765 43210।", need: "आपको क्या चाहिए?", send: "पूछताछ भेजें",
    fine: (b) => `आपकी जानकारी केवल ${b} को जाती है, इस पूछताछ के बारे में आपसे संपर्क करने के लिए।`,
    thanks: "धन्यवाद", got: (b) => `आपकी पूछताछ ${b} को मिल गई है। वे आपसे संपर्क करेंगे।`,
    many: "यहाँ से बहुत सारी पूछताछ भेजी गई हैं। कृपया कुछ देर बाद फिर कोशिश करें।",
    full: (b) => `यह फ़ॉर्म अभी और पूछताछ नहीं ले सकता। कृपया ${b} से सीधे संपर्क करें।`,
    needPhone: "अपना फ़ोन नंबर लिखें, ताकि वे आपसे संपर्क कर सकें।",
    badPhone: "यह फ़ोन नंबर सही नहीं लगता। पूरा नंबर लिखें, जैसे 98765 43210।",
  },
};

/** The sentence for a problem (`many`, `full`, `needPhone`, `badPhone`) in the form's language. */
export function enquiryProblem(lang, key, workspace) {
  const words = WORDS[lang][key];
  return typeof words === "function" ? words(workspace.name) : words;
}

const FORM_STYLES = `
  body { background:var(--bg); }
  .enq-top { padding:34px 22px 86px; text-align:center; }
  .enq-top .eyebrow { letter-spacing:.14em; text-transform:uppercase; font-size:12.5px; font-weight:700; color:#e7b8ff; }
  .enq-top h1 { margin-top:10px; font-size:clamp(26px,6vw,38px); overflow-wrap:anywhere; }
  .enq-card { width:min(100% - 32px, 460px); margin:-58px auto 0; padding:26px 24px 24px; border-radius:20px; background:var(--card);
              border:1px solid var(--line); box-shadow:0 24px 60px -30px rgba(20,8,40,.45); position:relative; }
  .enq-card h2 { font-size:21px; }
  .enq-lang { display:flex; gap:6px 18px; flex-wrap:wrap; justify-content:center; margin:-6px 0 18px; font-size:14.5px; }
  .enq-lang a, .enq-lang b { padding:6px 2px; }
  .enq-lang a { color:var(--accent); }
  .enq-card .lede { margin:8px 0 20px; color:var(--muted); }
  .enq-card .fine { margin-top:16px; font-size:13.5px; color:var(--muted); }
  .enq-card .trap { position:absolute; left:-9999px; width:1px; height:1px; overflow:hidden; }
  .enq-foot { margin:26px auto 40px; text-align:center; font-size:13.5px; color:var(--muted); }
  .enq-foot a { color:inherit; }
  .enq-done { text-align:center; }
  .enq-done .tick { width:54px; height:54px; margin:0 auto 14px; border-radius:50%; display:grid; place-items:center; background:var(--accent-soft); color:var(--accent); }
`;

const shell = ({ title, name, card, lang }) => appPage({
  title,
  styles: FORM_STYLES,
  body: `<header class="enq-top night"><p class="eyebrow" lang="${lang}">${WORDS[lang].eyebrow}</p><h1>${e(name)}</h1></header>
<main class="enq-card" lang="${lang}">${card}</main>
<p class="enq-foot">Form by <a href="/">CallNext</a> · <a href="/privacy">Privacy</a></p>`,
});

/** The public form. `values` holds what the person typed when it comes back with an error. */
export function enquiryPage({ workspace, values = {}, error = "", lang = "en" }) {
  const w = WORDS[lang];
  const pick = Object.entries(FORM_LANGS).map(([key, label]) => (key === lang
    ? `<b lang="${key}" aria-current="true">${label}</b>`
    : `<a lang="${key}" href="/enquiry?b=${e(workspace.id)}&amp;lang=${key}">${label}</a>`)).join("");
  return shell({
    title: `${w.eyebrow} · ${workspace.name}`, name: workspace.name, lang,
    card: `<nav class="enq-lang" aria-label="Language">${pick}</nav>
  <h2>${w.title}</h2>
  <p class="lede">${w.lede}</p>
  ${error ? `<p class="note note-error" role="alert">${e(error)}</p>` : ""}
  <form method="post" action="/enquiry">
    <input type="hidden" name="b" value="${e(workspace.id)}">
    <input type="hidden" name="lang" value="${lang}">
    <div class="field"><label for="q-name">${w.name}</label>
      <input id="q-name" name="name" autocomplete="name" maxlength="80" value="${e(values.name ?? "")}"></div>
    <div class="field"><label for="q-phone">${w.phone}</label>
      <input id="q-phone" name="phone" type="tel" inputmode="tel" autocomplete="tel" required maxlength="30" value="${e(values.phone ?? "")}">
      <span class="hint">${w.example}</span></div>
    <div class="field"><label for="q-need">${w.need}</label>
      <input id="q-need" name="need" maxlength="200" value="${e(values.need ?? "")}"></div>
    <div class="trap" aria-hidden="true"><label for="q-website">Leave this empty</label><input id="q-website" name="website" tabindex="-1" autocomplete="off"></div>
    <button class="btn btn-primary btn-block" type="submit">${w.send}</button>
  </form>
  <p class="fine">${e(w.fine(workspace.name))}</p>`,
  });
}

export function enquiryThanksPage({ workspace, name = "", lang = "en" }) {
  const w = WORDS[lang];
  const first = String(name).trim().split(/\s+/)[0];
  return shell({
    title: `${w.thanks} · ${workspace.name}`, name: workspace.name, lang,
    card: `<div class="enq-done">
    <div class="tick"><svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg></div>
    <h2>${w.thanks}${first ? `, ${e(first)}` : ""}</h2>
    <p class="lede">${e(w.got(workspace.name))}</p>
  </div>`,
  });
}

/** Shown for a wrong link and for a form the owner has switched off. It names no business. */
export function enquiryClosedPage() {
  return appPage({
    title: "Form not available",
    styles: FORM_STYLES,
    body: `<header class="enq-top night">${brandHtml("/")}</header>
<main class="enq-card enq-done"><h2>This form is not available</h2>
  <p class="lede">The link may be wrong, or the business has closed its form. Please contact the business directly.</p></main>`,
  });
}

export const OWNER_STYLES = `
  .linkrow { display:flex; gap:10px; flex-wrap:wrap; margin-top:14px; }
  .linkrow select { flex:0 1 220px; min-height:46px; padding:0 12px; border-radius:12px; border:1px solid var(--line); background:var(--card); color:var(--ink); font:inherit; }
  .linkrow input { flex:1 1 260px; min-width:0; min-height:46px; padding:0 14px; border-radius:12px; border:1px solid var(--line); background:var(--wash); color:var(--ink); font:inherit; font-size:14.5px; }
  .howto { margin:18px 0 0; padding-left:22px; display:grid; gap:8px; color:var(--muted); }
  .howto li { display:list-item; }
  .howto b { color:var(--ink); }
`;

const BOLD = { b: "<b>", endb: "</b>" };

/** The owner's page: switch the form on, copy its link, or switch it off. Its words follow the reader; the line it shares follows the form. */
export function formLinkPage({ workspace, link, message = "", helpUrl = "", owner = true }) {
  const on = Boolean(workspace.enquiryForm);
  const formLang = Object.hasOwn(FORM_LANGS, workspace.enquiryLang ?? "") ? workspace.enquiryLang : "en";
  const share = `https://wa.me/?text=${encodeURIComponent(wordsIn(formLang, "Send your enquiry to {business} here: {link}", { business: workspace.name, link }))}`;
  const ownerName = e(workspace.ownerName);
  return crmPage({
    workspace, active: "leads", title: t("Enquiry form"), helpUrl, styles: OWNER_STYLES,
    head: `<a class="back" href="/leads">← ${t("All leads")}</a><h1 style="margin-top:14px">${t("Enquiry form")}</h1>
      <p class="lede">${t("A link you can share. Everyone who fills it in becomes a new lead here, by itself.")}</p>
      ${flash(message)}`,
    body: on ? `<section class="card panel">
      <div class="panel-head"><h2>${t("Your form link")}</h2></div>
      <p class="sub">${t("Anyone with this link can send you their name, number and what they need.")}</p>
      <p class="sub">${t("To hear about a new enquiry on your phone, {a}switch on alerts{enda}.", { a: `<a href="/alerts">`, enda: "</a>" })}</p>
      <div class="linkrow">
        <input id="form-link" readonly value="${e(link)}" aria-label="${t("Your form link")}" onfocus="this.select()">
        <button class="btn btn-primary btn-sm" type="button" data-copy="${e(link)}">${t("Copy link")}</button>
        <a class="btn btn-line btn-sm" href="${e(link)}" target="_blank" rel="noopener">${t("Open the form")}</a>
        <a class="btn btn-line btn-sm" href="${e(share)}" target="_blank" rel="noopener">${t("Share on WhatsApp")}</a>
      </div>
      <ol class="howto">
        <li>${t("{b}Share it{endb} in your Instagram bio, WhatsApp status, Google profile or website.", BOLD)}</li>
        <li>${t("{b}A person fills it in.{endb} They show under New leads in Follow-ups, with the day they asked.", BOLD)}</li>
        <li>${t("{b}You contact them.{endb} If the same number asks again, the same lead gets a follow-up for that day.", BOLD)}</li>
      </ol>
    </section>
    ${owner ? `<section class="card panel">
      <div class="panel-head"><h2>${t("Language of the form")}</h2></div>
      <p class="sub">${t("The form opens in this language. A person can also change it on the form.")}</p>
      <form method="post" action="/leads/form" class="linkrow">
        <select name="lang" aria-label="${t("Language of the form")}">${Object.entries(FORM_LANGS).map(([key, label]) =>
          `<option value="${key}"${key === formLang ? " selected" : ""}>${label}</option>`).join("")}</select>
        <button class="btn btn-line btn-sm" type="submit">${t("Save language")}</button></form>
    </section>
    <section class="card panel">
      <div class="panel-head"><h2>${t("Switch it off")}</h2></div>
      <p class="sub">${t("The link then shows nothing and takes no enquiries. Your leads stay. You can switch it on again with the same link.")}</p>
      <form method="post" action="/leads/form" style="margin-top:14px"><input type="hidden" name="on" value="no">
        <button class="btn btn-line btn-sm" type="submit">${t("Switch the form off")}</button></form>
    </section>` : `<p class="hintbar">${t("Only the owner, {owner}, can switch the form off or change its language.", { owner: ownerName })}</p>`}` : `<section class="card panel">
      <div class="panel-head"><h2>${owner ? t("Your form is off") : t("The form is off")}</h2></div>
      ${owner ? `<p class="sub">${t("Switch it on to get a link. People who open the link see your business name and three boxes: name, phone number, what they need.")}</p>
      <form method="post" action="/leads/form" style="margin-top:14px"><input type="hidden" name="on" value="yes">
        <button class="btn btn-primary" type="submit">${t("Switch my form on")}</button></form>`
    : `<p class="sub">${t("Only the owner, {owner}, can switch it on.", { owner: ownerName })}</p>`}
    </section>`,
  });
}
