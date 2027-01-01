import test from "node:test";
import assert from "node:assert/strict";
import { handleChat, chatLink, CHAT_GREETING, VOICE_GREETING } from "../routes/chat.mjs";
import { handleLanding } from "../routes/dashboard.mjs";
import { landingPage } from "../lib/landing.mjs";
import { dispatch } from "../routes/router.mjs";

const CONFIG = { SUPPORT_WHATSAPP_NUMBER: "+91 90000 00001" };
const ctxFor = (query = "") => ({ method: "GET", pathname: "/chat", query: new URLSearchParams(query), headers: {} });

function captureLogs(fn) {
  const lines = [];
  const original = console.log;
  console.log = (line) => lines.push(String(line));
  try { return { result: fn(), lines }; } finally { console.log = original; }
}

test("/chat opens a WhatsApp chat with the support number and a typed greeting", () => {
  const { result } = captureLogs(() => handleChat(ctxFor("from=site"), { config: CONFIG }));
  assert.equal(result.status, 302);
  assert.equal(result.headers.Location, `https://wa.me/919000000001?text=${encodeURIComponent(CHAT_GREETING)}`);
  assert.equal(result.headers["Cache-Control"], "no-store");
  assert.equal(CHAT_GREETING, "Hi, I'd like to know about MissedCall. My business is: ");
});

test("/chat?from=voice types a greeting about the AI lead caller, other links keep theirs", () => {
  const open = (from) => captureLogs(() => handleChat(ctxFor(`from=${from}`), { config: CONFIG })).result.headers.Location;
  assert.equal(open("voice"), `https://wa.me/919000000001?text=${encodeURIComponent(VOICE_GREETING)}`);
  assert.equal(open("site"), `https://wa.me/919000000001?text=${encodeURIComponent(CHAT_GREETING)}`);
  assert.notEqual(VOICE_GREETING, CHAT_GREETING);
});

test("/chat says in the greeting where the visitor saw us, for the six sources it can name", () => {
  const greeting = (from) => {
    const { result } = captureLogs(() => handleChat(ctxFor(`from=${from}`), { config: CONFIG }));
    return new URL(result.headers.Location).searchParams.get("text");
  };
  const rest = "I'd like to know about MissedCall. My business is: ";
  assert.equal(greeting("instagram"), `Hi, I saw you on Instagram. ${rest}`);
  assert.equal(greeting("facebook"), `Hi, I saw you on Facebook. ${rest}`);
  assert.equal(greeting("youtube"), `Hi, I saw you on YouTube. ${rest}`);
  assert.equal(greeting("linkedin"), `Hi, I saw you on LinkedIn. ${rest}`);
  assert.equal(greeting("status"), `Hi, I saw your WhatsApp Status. ${rest}`);
  assert.equal(greeting("google"), `Hi, I found you on Google. ${rest}`);
  assert.equal(greeting("Instagram"), greeting("instagram"));
  // Every other source, known or not, keeps the plain greeting.
  for (const from of ["site", "email", "x", "qr", "search", "", "tiktok", "constructor", "<script>"]) {
    assert.equal(greeting(from), CHAT_GREETING, from);
  }
});

test("/chat logs where the link was shared, and anything unknown as other", () => {
  const known = captureLogs(() => handleChat(ctxFor("from=Instagram"), { config: CONFIG }));
  assert.equal(JSON.parse(known.lines[0]).event, "chat_link_opened");
  assert.equal(JSON.parse(known.lines[0]).from, "instagram");
  for (const from of ["status", "google"]) {
    const { lines } = captureLogs(() => handleChat(ctxFor(`from=${from}`), { config: CONFIG }));
    assert.equal(JSON.parse(lines[0]).from, from);
  }

  const unknown = captureLogs(() => handleChat(ctxFor("from=<script>"), { config: CONFIG }));
  assert.equal(JSON.parse(unknown.lines[0]).from, "other");

  const none = captureLogs(() => handleChat(ctxFor(), { config: CONFIG }));
  assert.equal(JSON.parse(none.lines[0]).from, "other");
});

test("/chat without a usable support number goes back to the homepage", () => {
  for (const value of ["", "nonsense", undefined]) {
    const { result } = captureLogs(() => handleChat(ctxFor("from=site"), { config: { SUPPORT_WHATSAPP_NUMBER: value } }));
    assert.equal(result.headers.Location, "/");
  }
  assert.equal(chatLink({}), "");
});

test("/chat is routed", async () => {
  const { result } = captureLogs(() => dispatch(ctxFor("from=email"), { config: CONFIG }));
  const res = await result;
  assert.equal(res.status, 302);
  assert.match(res.headers.Location, /^https:\/\/wa\.me\/919000000001\?text=/);
});

test("the homepage offers the WhatsApp chat only when a support number is set", () => {
  const withChat = handleLanding({ query: new URLSearchParams(), headers: {} }, { config: CONFIG }).html;
  // The secondary button, in the hero and again at the bottom.
  const chatButtons = withChat.match(/<a class="btn btn-ghost btn-lg" href="\/chat\?from=site">Chat with us on WhatsApp<\/a>/g) ?? [];
  assert.equal(chatButtons.length, 2);
  assert.match(withChat, /class="wa-float" href="\/chat\?from=site"/);
  assert.match(withChat, /Can I ask questions before signing up\?/);
  // The support number itself never appears on the page; the link goes through /chat.
  assert.doesNotMatch(withChat, /9000000001/);

  const withoutChat = handleLanding({ query: new URLSearchParams(), headers: {} }, { config: {} }).html;
  assert.doesNotMatch(withoutChat, /\/chat/);
  assert.doesNotMatch(withoutChat, /wa-float"/);
  assert.equal(landingPage().includes("/chat"), false);
});

test("the homepage keeps the source a visitor came from in every chat link", () => {
  const home = (query) => handleLanding({ query: new URLSearchParams(query), headers: {} }, { config: CONFIG });
  const chatLinks = (html) => html.match(/\/chat\?from=[^"]*/g) ?? [];
  const plain = home("").html;
  const count = chatLinks(plain).length;
  assert.ok(count >= 3);

  for (const from of ["instagram", "facebook", "youtube", "linkedin", "status", "google"]) {
    const res = home(`from=${from}`);
    assert.deepEqual(chatLinks(res.html), Array(count).fill(`/chat?from=${from}`));
    // Nothing else on the page changes, and it is kept by the CDN like the plain page.
    assert.equal(res.html.replaceAll(`/chat?from=${from}`, "/chat?from=site"), plain);
    assert.equal(res.headers["Cache-Control"], home("").headers["Cache-Control"]);
  }
  assert.match(home("from=Instagram&fbclid=abc").html, /href="\/chat\?from=instagram"/);
  assert.match(home("ref=ravi&from=instagram").html, /href="\/chat\?from=instagram"/);

  // Anything else gives exactly the plain page: the value never reaches the HTML.
  for (const from of ["voice", "email", "tiktok", "constructor", '"><script>alert(1)</script>', "instagram\"x"]) {
    assert.equal(home(new URLSearchParams({ from }).toString()).html, plain, from);
  }
});
