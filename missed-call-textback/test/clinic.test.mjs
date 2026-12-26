import test from "node:test";
import assert from "node:assert/strict";
import { createStore } from "../lib/store.mjs";
import { businessRecord, businessContext } from "../lib/businesses.mjs";
import { handleInboundMessage } from "../lib/conversation.mjs";
import { verticalFor } from "../lib/verticals.mjs";
import { isEmergency, MEDICAL_EMERGENCY_PATTERN } from "../lib/emergency.mjs";
import { extractClinicFields } from "../lib/extract.mjs";
import { TEST_CONFIG, createFakeWa } from "./helpers.mjs";
import templates from "../templates.json" with { type: "json" };

const PATIENT = "+919000000777";
const OWNER = "+919111111111";
const CLINIC = templates._conversation_clinic;

function world(industry = "Dental clinic", { ownerAlertApproved = false } = {}) {
  const store = createStore(null);
  const wa = createFakeWa({ ownerAlertApproved });
  const business = businessRecord({ id: "biz", name: "Sample Care", industry, ownerName: "Dr. Sameer", ownerWhatsApp: OWNER });
  const config = { ...TEST_CONFIG, OWNER_NAME: "Dr. Sameer", MOHAMED_WHATSAPP_NUMBER: OWNER };
  let n = 0;
  const say = (text) =>
    handleInboundMessage({ from: PATIENT, text, messageId: `m${++n}` }, { store, wa, config, templates, context: businessContext(business) });
  const toPatient = () => wa.sent.filter((s) => s.to === PATIENT).map((s) => s.body);
  const toOwner = () => wa.sent.filter((s) => s.to === OWNER);
  return { store, wa, say, toPatient, toOwner };
}

// ------------------------------------------------------- which businesses

test("clinics are recognised from the industry text alone, so no migration is needed", () => {
  for (const industry of [
    "Clinic", "Dental clinic", "dentist", "Doctor", "Hospital", "Hospitals", "Physiotherapy", "Physio", "Skin and hair clinic",
    "Eye care", "ENT", "Diagnostic centre", "Diagnostics", "Pathology lab", "Laboratory", "Orthopaedic", "Paediatrician",
    "Gynaecologist", "Dermatology", "Homeopathy", "Ayurvedic", "Nursing home", "Polyclinic", "Scanning centre",
  ]) {
    assert.equal(verticalFor({ industry }), "clinic", industry);
  }
});

test("a beauty clinic and a hair clinic are clinics; salons and makeup stay events", () => {
  for (const industry of ["Beauty clinic", "Hair clinic", "Skin and beauty clinic"]) {
    assert.equal(verticalFor({ industry }), "clinic", industry);
  }
  for (const industry of ["Beauty parlour", "Salon", "Skin care and beauty salon", "Eye makeup artist", "Photo lab", "Hospital catering"]) {
    assert.equal(verticalFor({ industry }), "events", industry);
  }
});

test("vets, repair shops and other trades do not change", () => {
  for (const industry of [
    "Vet", "Vet clinic", "Veterinary clinic", "Veterinary hospital", "Pet clinic", "Animal hospital", "Dog clinic",
    "Mobile clinic", "Phone doctor", "Laptop hospital", "Computer lab", "Car clinic", "Bike doctor", "Shoe hospital",
    "AC doctor", "Hospital equipment repair", "Car diagnostics", "Electrical", "Plumbing", "AC repair", "Pest control",
    "Client services", "Collaboration", "Independent electrician", "",
  ]) {
    assert.equal(verticalFor({ industry }), "services", industry);
  }
  assert.equal(verticalFor(null), "services");
});

// --------------------------------------------------------- the questions

test("a patient is asked what, which day and name, in that order, and nothing else", async () => {
  const w = world();
  await w.say("Hi doctor");
  await w.say("I am having tooth pain, Kothapet");
  await w.say("Tomorrow evening, after 6");
  const { leadCompleted, lead } = await w.say("I am Lakshmi");

  assert.ok(leadCompleted);
  assert.deepEqual(w.toPatient(), [
    CLINIC.ask_problem,
    CLINIC.ask_day,
    CLINIC.ask_name,
    CLINIC.lead_confirmation.replace("{{1}}", "Lakshmi"),
  ]);
  assert.equal(lead.problem, "I am having tooth pain, Kothapet", "kept as the patient wrote it");
  assert.equal(lead.urgency, "Tomorrow evening, after 6");
  assert.equal(lead.name, "Lakshmi");
  assert.equal(lead.priority, "NORMAL");
});

test("the clinic's alert carries the patient's words and no technician", async () => {
  const w = world();
  for (const t of ["Need teeth cleaning", "Monday", "Lakshmi"]) await w.say(t);

  assert.equal(w.toOwner().length, 1);
  const alert = w.toOwner()[0].body;
  assert.match(alert, /Name: Lakshmi/);
  assert.match(alert, /Problem: Need teeth cleaning/);
  assert.match(alert, /Monday/);
  assert.doesNotMatch(alert, /technician|URGENT/);
});

test("the approved alert template reads well for a clinic", async () => {
  const w = world("Clinic", { ownerAlertApproved: true });
  for (const t of ["Need teeth cleaning", "Monday", "Lakshmi"]) await w.say(t);
  const alert = w.toOwner()[0];
  assert.equal(alert.templateName, "new_lead_alert");
  assert.equal(alert.bodyParams.lead_need, "Need teeth cleaning (Monday)");
});

test("a day the patient already asked for is not asked again", async () => {
  const w = world();
  await w.say("Can I get an appointment tomorrow morning?");
  assert.deepEqual(w.toPatient(), [CLINIC.ask_name]);
  const { lead } = await w.say("Lakshmi");
  assert.equal(lead.urgency, "tomorrow morning");
});

test("patients' ordinary sentences are not misread as a name, an area or a day", () => {
  for (const text of [
    "I am having tooth pain", "I am suffering from fever", "Pain in knee since 2 days", "Fever, cough",
    "Cold and light fever", "Tooth pain since Monday", "Fever from today morning", "Hi, I have tooth pain",
    "I need an appointment for back pain since Monday",
  ]) {
    assert.deepEqual(extractClinicFields(text, "problem"), { problem: text }, text);
  }
  assert.deepEqual(extractClinicFields("I am free tomorrow", "urgency"), { urgency: "I am free tomorrow" });
  assert.deepEqual(extractClinicFields("My name is lakshmi, I have fever", "problem"), {
    problem: "My name is lakshmi, I have fever", name: "Lakshmi",
  });
});

test("greetings and empty messages are not answers", () => {
  for (const text of ["Hi", "Hello doctor", "Good morning doctor garu", "?", "   ", "🙏"]) {
    assert.deepEqual(extractClinicFields(text, "problem"), {}, text);
  }
});

test("a long description is kept instead of being asked for again", async () => {
  const w = world();
  await w.say("My mother is having knee pain for the last three months and she is not able to climb the steps, we live near the bus stop");
  assert.deepEqual(w.toPatient(), [CLINIC.ask_day]);
});

// ----------------------------------------------------------- emergencies

test("burning in my eyes: no electrical message for a clinic, still one for an electrician", async () => {
  const clinic = world("Eye clinic");
  const result = await clinic.say("burning in my eyes");
  assert.equal(result.emergency, false);
  assert.deepEqual(clinic.toPatient(), [CLINIC.ask_day]);
  assert.equal(clinic.toOwner().length, 0);

  const electrician = world("Electrical");
  const same = await electrician.say("burning in my eyes");
  assert.equal(same.emergency, true);
  assert.match(electrician.toPatient()[0], /switch off at the mains/);
  assert.match(electrician.toOwner()[0].body, /URGENT/);
});

test("no electrical signal word reaches a patient as electrical advice", async () => {
  for (const text of ["burning while passing urine", "water coming from my eyes", "nose leaking", "shock in my tooth when I drink water", "smoking since 10 years"]) {
    const w = world("Clinic");
    await w.say(text);
    assert.doesNotMatch(w.toPatient().join("\n"), /mains|sparking|switch off/i, text);
  }
});

test("a possible emergency gets the one plain line, and the owner is alerted in the same step", async () => {
  const w = world("Clinic");
  const result = await w.say("My father has chest pain");

  assert.equal(result.emergency, true);
  assert.equal(result.leadCompleted, false);
  assert.deepEqual(w.toPatient(), [CLINIC.emergency_safety, CLINIC.ask_name], "the line, then the name only: no 'which day'");
  assert.equal(w.toOwner().length, 1, "alerted before the patient has answered anything else");
  assert.match(w.toOwner()[0].body, /URGENT/);
  assert.match(w.toOwner()[0].body, /chest pain/);
  assert.doesNotMatch(w.toOwner()[0].body, /technician/);
  assert.deepEqual(w.wa.sent.map((s) => s.to), [PATIENT, OWNER, PATIENT]);

  const done = await w.say("Lakshmi");
  assert.ok(done.leadCompleted);
  assert.equal(done.lead.priority, "URGENT");
  assert.equal(w.toOwner().length, 2, "and again with the name");
});

test("the emergency line names 108, does not judge and does not promise", () => {
  assert.match(CLINIC.emergency_safety, /108/);
  assert.match(CLINIC.emergency_safety, /hospital/i);
  for (const line of [CLINIC.ask_problem, CLINIC.ask_day, CLINIC.ask_name, CLINIC.lead_confirmation, CLINIC.emergency_safety]) {
    assert.doesNotMatch(line, /sounds|serious|don't worry|appointment is|booked|mains|technician|\{\{2\}\}/i, line);
  }
});

test("medical emergency words are caught and everyday complaints are not", () => {
  for (const text of [
    "chest pain", "pain in my chest", "He had a heart attack", "she is not able to breathe", "breathing problem", "can't breathe",
    "He is unconscious", "she fainted", "my son is having fits", "seizure", "bleeding is not stopping", "bike accident",
    "This is an emergency", "swallowed poison", "snake bite", "stroke", "not responding",
  ]) {
    assert.equal(isEmergency(text, MEDICAL_EMERGENCY_PATTERN), true, text);
  }
  for (const text of [
    "burning in my eyes", "tooth pain", "bad breath", "chest x-ray report", "heart checkup", "Monday fits me", "acidity",
    "fever and cough", "hair fall", "root canal", "water in ear", "blood test",
  ]) {
    assert.equal(isEmergency(text, MEDICAL_EMERGENCY_PATTERN), false, text);
  }
});

const caught = (text) => isEmergency(text, MEDICAL_EMERGENCY_PATTERN);

const EMERGENCIES_ENGLISH = [
  "face is drooping and he cannot speak", "one side of body not moving", "left arm and leg not working suddenly", "paralysis",
  "my son swallowed a coin", "child swallowed a battery", "baby swallowed medicine", "he took too many tablets", "drank phenyl",
  "snake bit my brother", "dog bite", "head injury", "fell from stairs and vomiting", "blood vomiting", "vomiting blood",
  "blood in vomit", "water broke", "delivery pains started", "drowned", "severe allergy face swelling", "throat swelling",
  "high fever fits baby", "baby not moving", "baby turned blue", "sugar level very low he is sweating", "severe stomach pain",
  "need ambulance", "acid fell in eye", "cut finger deep", "fracture",
];
const EMERGENCIES_TELUGU_HINDI = [
  "gunde noppi", "chest lo noppi", "gunde lo noppi vastundi", "oopiri aadatledu", "swasa raavatledu", "spruha ledu",
  "paamu karichindi", "raktam aagatledu", "seene mein dard", "chaathi mein dard", "saans nahi aa rahi", "behosh ho gaya",
  "saanp ne kata", "khoon band nahi ho raha", "గుండె నొప్పి", "ఊపిరి ఆడటం లేదు", "స్పృహ లేదు", "పాము కరిచింది",
  "सीने में दर्द", "सांस नहीं आ रही", "बेहोश", "सांप ने काटा",
];
const EVERYDAY = [
  "tooth pain", "burning in my eyes", "knee pain", "fever since 2 days", "checkup", "skin rash", "back pain", "root canal cost",
  "blood test", "blood report", "sugar test", "ear pain", "chest x-ray report", "heart checkup", "vaccination for baby",
  "cough and cold", "breast feeding advice", "pregnancy checkup", "hair fall", "is doctor available today",
];

test("emergencies written in English are caught", () => {
  assert.deepEqual(EMERGENCIES_ENGLISH.filter((t) => !caught(t)), []);
});

test("emergencies in Telugu and Hindi are caught, in English letters and in their own script", () => {
  assert.deepEqual(EMERGENCIES_TELUGU_HINDI.filter((t) => !caught(t)), []);
});

test("everyday messages stay a normal chat", () => {
  assert.deepEqual(EVERYDAY.filter(caught), []);
});

test("other spellings and wordings of the same emergencies are caught", () => {
  const texts = [
    "sir my father is sweating a lot and has pain in chest", "heart attak", "he cannot breath", "fell unconcious", "took full strip of tablets",
    "9 months pregnant severe stomach pain", "bp 200", "i want to die", "seizure", "my son hit by a car", "slipped in bathroom and hit head",
    "gundello nopi", "upiri andatledu", "spruha tappi padipoyadu", "pamu kuttindi", "raktham vastundi", "purugula mandu thagadu",
    "sine me dard", "sans nahin aa rahi", "behoosh ho gayi", "samp ne kaata", "khun nikal raha hai", "zeher kha liya",
    "గుండెలో నొప్పిగా ఉంది", "ఊపిరాడటం లేదు", "రక్తం ఆగడం లేదు", "फिट्स", "साँस लेने में तकलीफ", "साँप ने डस लिया", "ज़हर खा लिया",
  ];
  assert.deepEqual(texts.filter((t) => !caught(t)), []);
});

test("everyday words that look like an emergency stay a normal chat", () => {
  const texts = [
    // teeth, eyes, hair, skin
    "severe tooth pain", "sir my tooth is broken", "my crown fell off", "bad breath problem", "food stuck in teeth", "wisdom tooth emerging",
    "watering eyes", "eye swelling", "hair fell a lot", "baal gir rahe hain", "juttu raalipotundi", "daant toot gaya", "salicylic acid face wash",
    // tests, reports, prices, vaccines, appointments
    "blood test report when will it come", "raktha pariksha entha", "khoon ki jaanch", "రక్త పరీక్ష రిపోర్ట్ ఎప్పుడు వస్తుంది", "खून की जांच",
    "gunde checkup entha", "dil ka checkup", "bp checkup", "uric acid test", "chest ct scan price", "dog bite vaccine price",
    "fracture follow up appointment", "physiotherapy for stroke patient", "delivery charges", "faint line on pregnancy test",
    // pains and answers that are not emergencies
    "stomach pain", "kadupu noppi", "body weakness", "slipped disc treatment", "Monday fits me", "tomorrow evening fits my schedule",
    "she is not working on Monday can she come", "save my number", "kharcha entha avutundi",
    // names
    "Kalindi", "Zahara", "Sanskruthi", "Neelam", "Srinivas", "Swathi", "Sampath", "Fatima",
  ];
  assert.deepEqual(texts.filter(caught), []);
});

test("a gunde noppi message gets the approved line and an instant alert, like chest pain", async () => {
  const w = world("Clinic");
  await w.say("nanna ki gunde noppi vastundi");
  assert.deepEqual(w.toPatient(), [CLINIC.emergency_safety, CLINIC.ask_name]);
  assert.equal(w.toOwner().length, 1);
  assert.match(w.toOwner()[0].body, /URGENT/);
});

test("a very long message cannot hold up the chat", () => {
  for (const part of ["chest blood head face he baby stomach sudden ", "not ", "my crown ", "severe stomach ", "రక్తం గుండె ", "a"]) {
    const text = part.repeat(Math.ceil(4096 / part.length));
    const started = performance.now();
    caught(text);
    assert.ok(performance.now() - started < 1000, part);
  }
});
