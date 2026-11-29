/**
 * Sending from a second number while customers are pointed at the main one.
 *
 * A WhatsApp reply always goes back to the number that sent the message, so
 * a business whose usual number couldn't be connected sends from a second
 * one and names the usual one: in the first message (its own template, with
 * a fallback while Meta hasn't approved it), and as a contact card once the
 * lead is saved. Businesses without a main number must see no change at all.
 */
import test from "node:test";
import assert from "node:assert/strict";

import { createStore } from "../lib/store.mjs";
import { createIntegrationService } from "../lib/integrations.mjs";
import { createWhatsAppClientFor } from "../lib/whatsapp.mjs";
import { handleInboundMessage } from "../lib/conversation.mjs";
import { processInboundMessage } from "../lib/inbound.mjs";
import { applyBusinessProfile, businessRecord, publicBusiness } from "../lib/businesses.mjs";
import { businessSettingsPage } from "../lib/settingsViews.mjs";
import { TEMPLATE_DEFINITIONS } from "../lib/embeddedSignup.mjs";
import { isValidE164, toE164 } from "../lib/phone.mjs";
import { QR_PROVIDER } from "../lib/qrGateway.mjs";
import {
  MAIN_NUMBER_TEMPLATE, displayPhone, mainNumberFor, templateUnusable,
} from "../lib/mainNumber.mjs";
import { reportMissedCall } from "../routes/missedCall.mjs";
import { TEST_CONFIG, createFakeWa, createTestDeps } from "./helpers.mjs";
import templates from "../templates.json" with { type: "json" };

const MAIN = "+919885536488";
const SENDING_DISPLAY = "+91 79934 53846";
const PHONE_ID = "711000000000001";
const CALLER = "+919876500011";

// ------------------------------------------------------------- the rules

test("a main number is used only when it differs from the number sending", () => {
  const business = { mainWhatsApp: MAIN };
  assert.equal(mainNumberFor(business, { displayPhoneNumber: SENDING_DISPLAY }), MAIN);
  assert.equal(mainNumberFor(business, { displayPhoneNumber: "+91 98855 36488" }), null, "same number: nothing to point at");
  assert.equal(mainNumberFor({ mainWhatsApp: "" }, { displayPhoneNumber: SENDING_DISPLAY }), null);
  assert.equal(mainNumberFor({}, null), null);
  assert.equal(
    mainNumberFor(business, { provider: QR_PROVIDER, displayPhoneNumber: SENDING_DISPLAY }), null,
    "the QR route sends from the owner's own number"
  );
  assert.equal(mainNumberFor({ mainWhatsApp: "98855 36488" }, { displayPhoneNumber: SENDING_DISPLAY }), MAIN, "read as E.164");
});

test("the number is shown the way people write it", () => {
  assert.equal(displayPhone(MAIN), "+91 98855 36488");
  assert.equal(displayPhone("+14155550123"), "+14155550123");
});

test("only template problems trigger the fallback, not payment or access errors", () => {
  assert.equal(templateUnusable({ body: { error: { code: 132001 } } }), true);
  assert.equal(templateUnusable({ body: { error: { code: 132015 } } }), true);
  assert.equal(templateUnusable({ body: { error: { code: 131042 } } }), false);
  assert.equal(templateUnusable({ body: { error: { code: 100 } } }), false);
  assert.equal(templateUnusable({ ok: false, body: null }), false);
});

test("the main-number template is a plain utility template with no WhatsApp link", () => {
  const def = TEMPLATE_DEFINITIONS[MAIN_NUMBER_TEMPLATE];
  assert.equal(def.category, "UTILITY");
  assert.match(def.body, /\{\{main_number\}\}/);
  assert.doesNotMatch(def.body, /wa\.me|api\.whatsapp\.com|https?:/, "Meta rejects templates that link back into WhatsApp");
  assert.equal(templates[MAIN_NUMBER_TEMPLATE].body, def.body, "templates.json says the same thing");
  assert.ok(templates._conversation.main_number_card.includes("{{1}}"));
  assert.ok(templates._conversation_events.main_number_card.includes("{{1}}"));
});

test("a contact card goes out with the number's WhatsApp id, so the card shows Message", async () => {
  const calls = [];
  const fetchImpl = async (url, options) => {
    calls.push({ url: String(url), body: JSON.parse(options.body) });
    return { ok: true, status: 200, json: async () => ({ messages: [{ id: "wamid.CARD" }] }) };
  };
  const wa = createWhatsAppClientFor({ phoneNumberId: PHONE_ID, accessToken: "t" }, { fetchImpl });
  const res = await wa.sendContact(CALLER, { name: "Swachh Bharat Drainage Solutions", phone: MAIN });
  assert.equal(res.ok, true);
  assert.ok(calls[0].url.endsWith(`/${PHONE_ID}/messages`));
  assert.deepEqual(calls[0].body, {
    messaging_product: "whatsapp",
    to: CALLER,
    type: "contacts",
    contacts: [{
      name: { formatted_name: "Swachh Bharat Drainage Solutions", first_name: "Swachh Bharat Drainage Solutions" },
      phones: [{ phone: MAIN, type: "WORK", wa_id: "919885536488" }],
    }],
  });
});

// ------------------------------------------------- the first message

/**
 * A business with a stored integration, sending through the real client
 * against a fake Graph API. `mainApproved: false` models the hours before
 * Meta approves the new template.
 */
async function missedCallWorld({ mainWhatsApp = MAIN, displayPhoneNumber = SENDING_DISPLAY, mainApproved = true, failAllWith = null } = {}) {
  const store = createStore(null);
  const config = { ...TEST_CONFIG, INTEGRATION_ENCRYPTION_KEY: "e".repeat(64) };
  const integrations = createIntegrationService(store, config);
  const business = businessRecord({
    id: "biz-main", name: "Swachh Bharat Drainage Solutions", ownerName: "Rushendra",
    ownerWhatsApp: MAIN, mainWhatsApp,
  });
  await integrations.register({
    businessId: business.id, phoneNumberId: PHONE_ID, wabaId: "waba-main", displayPhoneNumber,
    accessToken: "TOKEN-MAIN", appSecret: "", verifyToken: "", status: "CONNECTED",
  });

  const posts = [];
  const original = globalThis.fetch;
  globalThis.fetch = async (url, options = {}) => {
    const body = JSON.parse(options.body ?? "{}");
    posts.push({ url: String(url), body });
    const json = (status, b) => ({ ok: status < 400, status, json: async () => b });
    if (failAllWith) return json(400, { error: { code: failAllWith, message: "refused" } });
    if (body.template?.name === MAIN_NUMBER_TEMPLATE && !mainApproved) {
      return json(404, { error: { code: 132001, message: "Template name does not exist in the translation" } });
    }
    return json(200, { messages: [{ id: `wamid.${posts.length}` }] });
  };
  const deps = { config, store, wa: createFakeWa(), integrations, templates };
  return { business, deps, posts, restore: () => { globalThis.fetch = original; } };
}

const templatePosts = (posts) => posts.filter((p) => p.body.type === "template").map((p) => p.body.template);
const params = (t) => Object.fromEntries(t.components[0].parameters.map((p) => [p.parameter_name, p.text]));

test("sending from a second number, the first message names the main number", async () => {
  const w = await missedCallWorld();
  try {
    const res = await reportMissedCall(w.business, { callerNumber: CALLER }, w.deps);
    assert.equal(res.status, 200);
    assert.equal(res.body.template, MAIN_NUMBER_TEMPLATE);
    const sent = templatePosts(w.posts);
    assert.equal(sent.length, 1);
    assert.equal(sent[0].name, MAIN_NUMBER_TEMPLATE);
    assert.deepEqual(params(sent[0]), {
      business_name: "Swachh Bharat Drainage Solutions", owner_name: "Rushendra", main_number: "+91 98855 36488",
    });
    assert.ok(w.posts[0].url.includes(`/${PHONE_ID}/messages`), "sent from the connected (second) number");
  } finally {
    w.restore();
  }
});

test("until Meta approves it, the usual template goes out instead and the customer still hears back", async () => {
  const w = await missedCallWorld({ mainApproved: false });
  try {
    const res = await reportMissedCall(w.business, { callerNumber: CALLER }, w.deps);
    assert.equal(res.status, 200);
    assert.equal(res.body.sent, true);
    assert.equal(res.body.template, "missed_call_immediate");
    assert.deepEqual(templatePosts(w.posts).map((t) => t.name), [MAIN_NUMBER_TEMPLATE, "missed_call_immediate"]);
    assert.deepEqual(params(templatePosts(w.posts)[1]), { business_name: "Swachh Bharat Drainage Solutions", owner_name: "Rushendra" });
  } finally {
    w.restore();
  }
});

test("a payment or access failure is reported, not retried with another template", async () => {
  const w = await missedCallWorld({ failAllWith: 131042 });
  try {
    const res = await reportMissedCall(w.business, { callerNumber: CALLER }, w.deps);
    assert.equal(res.status, 502);
    assert.equal(res.body.metaError.code, 131042);
    assert.equal(templatePosts(w.posts).length, 1, "one attempt only");
  } finally {
    w.restore();
  }
});

test("no main number, or the main number is the one sending: the usual template, unchanged", async () => {
  for (const options of [{ mainWhatsApp: "" }, { displayPhoneNumber: "+91 98855 36488" }]) {
    const w = await missedCallWorld(options);
    try {
      const res = await reportMissedCall(w.business, { callerNumber: CALLER }, w.deps);
      assert.equal(res.status, 200);
      assert.equal(res.body.template, "missed_call_immediate");
      const sent = templatePosts(w.posts);
      assert.deepEqual(sent.map((t) => t.name), ["missed_call_immediate"]);
      assert.deepEqual(params(sent[0]), { business_name: "Swachh Bharat Drainage Solutions", owner_name: "Rushendra" });
    } finally {
      w.restore();
    }
  }
});

// --------------------------------------------- after the lead is saved

async function completeLead(deps, context) {
  const from = CALLER;
  await handleInboundMessage({ from, text: "Kitchen drain blocked" }, { ...deps, context });
  await handleInboundMessage({ from, text: "Kukatpally" }, { ...deps, context });
  await handleInboundMessage({ from, text: "Ravi" }, { ...deps, context });
  return handleInboundMessage({ from, text: "today please" }, { ...deps, context });
}

const CONTEXT = { id: "biz-main", name: "Swachh Bharat Drainage Solutions", ownerName: "Rushendra" };

test("once the lead is saved the customer is told the main number and gets it as a contact", async () => {
  const deps = createTestDeps();
  const result = await completeLead(deps, { ...CONTEXT, mainWhatsApp: MAIN });
  assert.equal(result.leadCompleted, true);

  const toCustomer = deps.wa.sent.filter((m) => m.to === CALLER);
  const confirmation = toCustomer.find((m) => m.kind === "text" && /Rushendra will be in touch/.test(m.body));
  assert.ok(confirmation, "the usual confirmation still goes out");
  assert.match(confirmation.body, /main WhatsApp number, \+91 98855 36488/);

  const cards = toCustomer.filter((m) => m.kind === "contact");
  assert.equal(cards.length, 1);
  assert.deepEqual({ name: cards[0].name, phone: cards[0].phone }, { name: "Swachh Bharat Drainage Solutions", phone: MAIN });
  assert.ok(toCustomer.indexOf(cards[0]) > toCustomer.indexOf(confirmation), "the card follows the line that explains it");

  // The owner alert still goes to the owner, after the customer's messages.
  assert.ok(deps.wa.sent.some((m) => m.to === TEST_CONFIG.MOHAMED_WHATSAPP_NUMBER), "the owner is still alerted");

  // The card is on the transcript, under this lead.
  const messages = await deps.store.listMessages(CALLER);
  const recorded = messages.find((m) => m.text.startsWith("Contact card:"));
  assert.ok(recorded);
  assert.equal(recorded.leadId, result.lead.id);
  assert.equal(recorded.senderType, "assistant");
});

test("without a main number the conversation is exactly as before: no line, no card", async () => {
  const deps = createTestDeps();
  await completeLead(deps, { ...CONTEXT, mainWhatsApp: null });
  assert.equal(deps.wa.sent.filter((m) => m.kind === "contact").length, 0);
  assert.ok(deps.wa.sent.every((m) => !/main WhatsApp number/.test(m.body ?? "")));
});

test("inbound replies carry the main number only when it differs from the sending number", async () => {
  const seen = [];
  const run = async (business, integration) => {
    const wa = createFakeWa();
    await processInboundMessage(
      { id: `wamid.in.${seen.length}`, type: "text", from: CALLER, text: "Drain blocked" },
      {
        business, tenantStore: createStore(null), tenantWa: wa, tenantConfig: TEST_CONFIG,
        deps: { templates, integrations: { forBusiness: async () => { seen.push(business.id); return integration; } } },
      }
    );
    return wa;
  };
  const base = { id: "b1", name: "Swachh Bharat", ownerName: "Rushendra", ownerWhatsApp: "+919000000001" };

  await run({ ...base, mainWhatsApp: MAIN }, { displayPhoneNumber: SENDING_DISPLAY });
  assert.deepEqual(seen, ["b1"], "looked up because a main number is saved");

  await run({ ...base, id: "b2", mainWhatsApp: "" }, { displayPhoneNumber: SENDING_DISPLAY });
  assert.deepEqual(seen, ["b1"], "no main number: no extra read at all");
});

// ------------------------------------------------------------ settings

test("the main number is optional, stored in E.164, and a typo is refused", () => {
  const existing = businessRecord({ id: "b", name: "Swachh Bharat", ownerName: "Rushendra", ownerWhatsApp: MAIN });
  const opts = { isValidPhone: isValidE164, normalizePhone: (v) => toE164(v) ?? v };
  const base = { name: "Swachh Bharat", ownerName: "Rushendra", ownerWhatsApp: MAIN };

  const saved = applyBusinessProfile(existing, { ...base, mainWhatsApp: "98855 36488" }, opts);
  assert.deepEqual(saved.errors, {});
  assert.equal(saved.business.mainWhatsApp, MAIN);
  assert.equal(publicBusiness(saved.business).mainWhatsApp, MAIN);

  const empty = applyBusinessProfile(existing, { ...base, mainWhatsApp: "" }, opts);
  assert.deepEqual(empty.errors, {});
  assert.equal(empty.business.mainWhatsApp, "");

  const typo = applyBusinessProfile(existing, { ...base, mainWhatsApp: "98855" }, opts);
  assert.match(typo.errors.mainWhatsApp, /international format/);
});

test("the business settings page offers the field and explains when to use it", () => {
  const html = businessSettingsPage({ business: { name: "Swachh Bharat", mainWhatsApp: MAIN }, canManage: true });
  assert.match(html, /name="mainWhatsApp"/);
  assert.match(html, /value="\+919885536488"/);
  assert.match(html, /Fill this only if MissedCall sends from a different number/);
});
