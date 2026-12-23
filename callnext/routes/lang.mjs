/**
 * POST /lang   the language buttons: English, Telugu or Hindi for the signed-in screens.
 *
 * The choice is kept in a cookie on the reader's own browser, so each person
 * and each device has its own. Nothing about it is saved with the business.
 */
import { LANGS, langCookie } from "../lib/i18n.mjs";
import { redirect, formOf } from "./auth.mjs";

/** Only a page of our own: a path, never another site's address. */
const ownPage = (back) => (/^\/(?!\/)[\w\-./?=&%+*:]{0,300}$/.test(back) ? back : "/dashboard");

export async function handleLang(ctx) {
  const form = formOf(ctx);
  const to = String(form.get("to") ?? "");
  const back = ownPage(String(form.get("back") ?? ""));
  return redirect(back, Object.hasOwn(LANGS, to) ? langCookie(to) : undefined);
}
