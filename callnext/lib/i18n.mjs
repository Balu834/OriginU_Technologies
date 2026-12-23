/**
 * The signed-in screens in English, Telugu or Hindi.
 *
 * The English words stay in the pages, where they are read and tested.
 * `t("Leads")` gives the same words in the reader's language from the table
 * in lib/words.mjs, and the English when the table has none.
 *
 * Whose language: a cookie on the reader's own browser, set by the language
 * buttons on every signed-in page (POST /lang). The router reads it once per
 * request and runs the page inside `asReader`, so no page has to pass the
 * language along by hand.
 *
 * What is never translated: anything a person typed, anything a call said,
 * and anything that is saved. A lead's history is saved in English and its
 * automatic lines are put into the reader's language only when shown
 * (lib/leadViews.mjs), so two people at one business can each read it in
 * their own language.
 */
import { AsyncLocalStorage } from "node:async_hooks";
import { parseCookies } from "./auth.mjs";
import { WORDS } from "./words.mjs";

export const LANGS = { en: "English", te: "తెలుగు", hi: "हिन्दी" };
export const LANG_COOKIE = "cn_lang";
/** Which place in a WORDS entry holds each language. */
const PLACE = { te: 0, hi: 1 };
const ENGLISH = { lang: "en", chosen: false, back: "" };

const current = new AsyncLocalStorage();

export const langCookie = (lang) => `${LANG_COOKIE}=${lang}; HttpOnly; Secure; SameSite=Lax; Path=/; Max-Age=31536000`;

/** Who is reading this request: their language, whether they ever picked one, and the page to return them to. */
export function readerOf(ctx) {
  let asked = "";
  try { asked = parseCookies(ctx.headers?.cookie)[LANG_COOKIE] ?? ""; } catch { /* a cookie we cannot read is no choice */ }
  const chosen = Object.hasOwn(LANGS, asked);
  const query = new URLSearchParams(ctx.query ?? "");
  query.delete("m"); // a "saved" note should not show a second time
  const search = query.toString();
  return { lang: chosen ? asked : "en", chosen, back: ctx.method === "GET" ? `${ctx.pathname}${search ? `?${search}` : ""}` : "" };
}

export const asReader = (reader, fn) => current.run(reader, fn);
export const reader = () => current.getStore() ?? ENGLISH;
export const lang = () => reader().lang;

/** Set to a Set by the tests, to collect our own words that have no translation. */
export const watch = { missing: null };

/** `text` in one named language. "{name}" places are filled from `vars`. "Call|button" reads "Call": the part after | only tells two uses apart. */
export function wordsIn(language, text, vars) {
  const place = PLACE[language];
  let words = place === undefined ? undefined : WORDS[text]?.[place];
  if (words === undefined) {
    if (place !== undefined) watch.missing?.add(text);
    words = text.includes("|") ? text.slice(0, text.indexOf("|")) : text;
  }
  return vars ? words.replace(/\{(\w+)\}/g, (all, name) => (name in vars ? String(vars[name]) : all)) : words;
}

/** Our own words, in the reader's language. */
export const t = (text, vars) => wordsIn(lang(), text, vars);

/** For a count: English picks `one` or `many`; Telugu and Hindi use the words for `many`, written to fit any number. */
export const tn = (n, one, many, vars) => t(lang() === "en" && n === 1 ? one : many, { n, ...vars });

/** The words a page's own script shows, as an object the script is handed: `(function(M){ … })(${scriptWords({ … })})`. */
export const scriptWords = (english) =>
  JSON.stringify(Object.fromEntries(Object.entries(english).map(([key, text]) => [key, t(text)]))).replace(/</g, "\\u003c");

const MONTHS = {
  te: ["జన", "ఫిబ్ర", "మార్చి", "ఏప్రి", "మే", "జూన్", "జూలై", "ఆగ", "సెప్టెం", "అక్టో", "నవం", "డిసెం"],
  hi: ["जन॰", "फ़र॰", "मार्च", "अप्रैल", "मई", "जून", "जुल॰", "अग॰", "सित॰", "अक्तू॰", "नव॰", "दिस॰"],
};

/** A YYYY-MM-DD day as "24 Dec" in the reader's language. `english` is what the page shows in English. */
export function dayWords(day, english, withYear = false) {
  const months = MONTHS[lang()];
  if (!months) return english;
  const [year, month, date] = String(day).split("-").map(Number);
  return `${date} ${months[month - 1]}${withYear ? ` ${year}` : ""}`;
}

const ENGLISH_MONTHS = ["jan", "feb", "mar", "apr", "may", "jun", "jul", "aug", "sep", "oct", "nov", "dec"];

/** A day that was saved as English words ("24 Dec", "3 Sept 2027"), in the reader's language. */
export function savedDayWords(words) {
  const months = MONTHS[lang()];
  const found = /^(\d{1,2}) ([A-Za-z]{3})[a-z]*\.?( \d{4})?$/.exec(String(words));
  const month = found ? ENGLISH_MONTHS.indexOf(found[2].toLowerCase()) : -1;
  return months && month >= 0 ? `${found[1]} ${months[month]}${found[3] ?? ""}` : words;
}
