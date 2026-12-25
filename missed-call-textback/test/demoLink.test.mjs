import test from "node:test";
import assert from "node:assert/strict";
import { handleDemo, demoLink, DEMO_MESSAGE } from "../routes/demo.mjs";
import { handleLanding } from "../routes/dashboard.mjs";
import { landingPage } from "../lib/landing.mjs";
import { dispatch } from "../routes/router.mjs";
import { extractFields, applyAwaitingFallback, nextMissingField } from "../lib/extract.mjs";
import { DEMO_GREETING, businessContext, loadBusinessRegistry } from "../lib/businesses.mjs";
import { greetingLine } from "../lib/voice.mjs";

const CONFIG = { DEMO_WHATSAPP_NUMBER: "+91 90000 00002" };
const ctxFor = (query = "") => ({ method: "GET", pathname: "/demo", query: new URLSearchParams(query), headers: {} });

function captureLogs(fn) {
  const lines = [];
  const original = console.log;
  console.log = (line) => lines.push(String(line));
  try { return { result: fn(), lines }; } finally { console.log = original; }
}

test("/demo opens a WhatsApp chat with the demo line and a customer's message typed", () => {
  const { result } = captureLogs(() => handleDemo(ctxFor("from=email"), { config: CONFIG }));
  assert.equal(result.status, 302);
  assert.equal(result.headers.Location, `https://wa.me/919000000002?text=${encodeURIComponent(DEMO_MESSAGE)}`);
  assert.equal(result.headers["Cache-Control"], "no-store");
});

test("the typed message is taken as what the customer needs, so the area is asked next", () => {
  const fields = applyAwaitingFallback(DEMO_MESSAGE, "problem", extractFields(DEMO_MESSAGE));
  assert.deepEqual(fields, { problem: DEMO_MESSAGE });
  assert.equal(nextMissingField(fields), "area");
});

test("/demo logs where the link was shared, and anything unknown as other", () => {
  const known = captureLogs(() => handleDemo(ctxFor("from=Email"), { config: CONFIG }));
  assert.equal(JSON.parse(known.lines[0]).event, "demo_link_opened");
  assert.equal(JSON.parse(known.lines[0]).from, "email");

  const unknown = captureLogs(() => handleDemo(ctxFor("from=<script>"), { config: CONFIG }));
  assert.equal(JSON.parse(unknown.lines[0]).from, "other");
});

test("/demo without a usable demo number goes to the demo video", () => {
  for (const value of ["", "nonsense", undefined]) {
    const { result } = captureLogs(() => handleDemo(ctxFor("from=site"), { config: { DEMO_WHATSAPP_NUMBER: value } }));
    assert.equal(result.headers.Location, "/#demo");
  }
  assert.equal(demoLink({}), "");
});

test("/demo is routed", async () => {
  const { result } = captureLogs(() => dispatch(ctxFor("from=site"), { config: CONFIG }));
  const res = await result;
  assert.equal(res.status, 302);
  assert.match(res.headers.Location, /^https:\/\/wa\.me\/919000000002\?text=/);
});

test("the homepage offers the WhatsApp demo only when a demo number is set", () => {
  const withDemo = handleLanding({ query: new URLSearchParams(), headers: {} }, { config: CONFIG }).html;
  assert.match(withDemo, /<a class="btn btn-primary btn-lg" href="\/demo\?from=site">Try it on WhatsApp<\/a>/);
  // The demo number itself never appears on the page; the link goes through /demo.
  assert.doesNotMatch(withDemo, /9000000002/);

  const withoutDemo = handleLanding({ query: new URLSearchParams(), headers: {} }, { config: {} }).html;
  assert.doesNotMatch(withoutDemo, /\/demo\?/);
  assert.equal(landingPage().includes("/demo?"), false);
});

test("the demo business says it is a demo, and a greeting saved in settings replaces it", async () => {
  const registryFor = (stored, config) => loadBusinessRegistry({ listBusinesses: async () => stored }, config);
  const other = { id: "b2", name: "City Electricals", phoneNumberId: "2" };

  const demo = await registryFor([other], CONFIG);
  assert.equal(greetingLine(businessContext(demo.list().find((b) => b.id === "default"))), DEMO_GREETING);
  assert.equal(greetingLine(businessContext(demo.list().find((b) => b.id === "b2"))), "");

  const saved = await registryFor([{ id: "default", greeting: "Hello from the demo." }], CONFIG);
  assert.equal(saved.list().find((b) => b.id === "default").greeting, "Hello from the demo.");

  const noDemoLine = await registryFor([], {});
  assert.equal(noDemoLine.list().find((b) => b.id === "default").greeting, "");
});
