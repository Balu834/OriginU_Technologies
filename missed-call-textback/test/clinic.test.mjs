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

// One group at a time, so a failure names what is no longer caught.
const EMERGENCIES_BY_GROUP = {
  heart: ["dad says his chest feels like a stone is kept on it", "left shoulder and jaw paining since one hour, sweating a lot", "gunde daggara baruvu ga undi", "dil ki dhadkan bahut tez hai", "గుండె చాలా వేగంగా కొట్టుకుంటోంది", "दिल का दौरा पड़ा है"],
  breathing: ["not getting air, please help", "short of breath while lying", "oxygen level 82", "gaali aadatledu naaku", "saans phool rahi hai baithe baithe", "గాలి ఆడటం లేదు", "दम घुट रहा है"],
  stroke: ["mother's mouth has gone to one side", "dad suddenly not able to lift his right hand", "dad fell and is not talking", "nanna ki kudi cheyi kaalu paniche yatledu", "muh tedha ho gaya hai papa ka", "మాట సరిగా రావడం లేదు", "एक तरफ का हाथ पैर काम नहीं कर रहा"],
  fits: ["my daughter is shaking and her eyes rolled up", "foam from mouth", "child had a fit now", "kallu paiki tirigayi, body bigusuku poyindi", "bachche ko daura pad raha hai", "నోట్లో నుంచి నురగ వస్తుంది", "आंखें ऊपर चढ़ गई हैं"],
  "not waking up": ["my father is not waking up", "she is not opening her eyes", "amma kallu teravatledu", "papa uth nahi rahe hain", "పిలిచినా పలకడం లేదు", "आंख नहीं खोल रहा"],
  bleeding: ["the wound won't stop bleeding", "she vomited blood", "small baby bleeding from nose", "raktam vaanthi chesukundi", "naak se khoon band nahi ho raha", "ముక్కు నుంచి రక్తం ఆగడం లేదు", "मुंह से खून आ रहा है"],
  swallowed: ["my 2 year old swallowed a battery", "kid ate my bp tablets", "daughter had floor cleaner by mistake", "babu phenyl tagesadu", "bete ne dawai ki puri strip kha li", "పాప మాత్రలు మింగేసింది", "बच्चे ने फिनाइल पी लिया", "peanut went in windpipe"],
  "bites and stings": ["brother bitten by snake", "thelu kuttindi", "saap ne kata hai", "పాము కాటేసింది", "साँप ने डसा", "bee sting face swelling"],
  burns: ["hot water fell on my daughter's legs", "pressure cooker burst on her face", "vedi neellu padindi paapa meeda", "garam paani gir gaya bacche par", "చేయి కాలింది", "आग लग गई"],
  "electric shock": ["got current shock from the motor", "husband touched live wire and fell", "shock kottindi annayya ki", "bijli ka jhatka laga", "కరెంట్ షాక్ కొట్టింది", "करंट लग गया"],
  "falls and accidents": ["son fell from terrace", "car hit my brother", "little boy fell in accident", "bandi meeda nunchi paddanu", "lorry guddindi", "gaadi ne takkar maar di", "మేడ మీద నుంచి పడ్డాడు", "छत से गिर गया"],
  pregnancy: ["wife is 8 months and bleeding", "my water bag burst", "no baby movement today", "baby kicks stopped", "noppulu start ayyayi 9 months", "pet me baccha hil nahi raha", "ఉమ్మనీరు పోయింది", "पानी की थैली फट गई"],
  "baby turning blue": ["newborn lips are blue", "babu neeli ga aipoyadu", "baby neela pad gaya", "పాప నీలంగా మారింది", "बच्चा नीला पड़ गया"],
  "swelling and allergy": ["lips swollen after injection", "throat is closing", "moham vaachipoyindi tablet vesukunnaka", "chehra sooj gaya hai dawai khane ke baad", "ముఖం వాచిపోయింది", "गला सूज गया है"],
  "low sugar": ["sugar is 40 what to do", "sugar 52 undi, chematalu", "sugar thaggipoyindi", "షుగర్ పడిపోయింది", "शुगर कम हो गई है"],
  "wanting to die": ["I don't want to live anymore", "thinking of killing myself", "naaku bathakalani ledu", "mujhe jeena nahi hai", "చనిపోవాలని ఉంది", "मरने का मन करता है"],
  "asking for help": ["please come fast my father is serious", "tondaraga randi amma ki baledu", "jaldi aao papa ki halat kharab hai"],
};

for (const [group, texts] of Object.entries(EMERGENCIES_BY_GROUP)) {
  test(`emergencies are caught: ${group}`, () => {
    assert.deepEqual(texts.filter((t) => !caught(t)), []);
  });
}

test("old, mild, report and price messages with an emergency word stay a normal chat", () => {
  const texts = [
    "bleeding gums since 1 month", "gums bleed when I brush", "piles bleeding sometimes", "nose bleeding sometimes in summer",
    "masudo se khoon aata hai brush karte time", "చిగుళ్ళ నుంచి రక్తం వస్తుంది బ్రష్ చేసేటప్పుడు", "मसूड़ों से खून आता है",
    "stroke follow up", "stroke patient monthly review", "my father had a stroke last year, need review appointment",
    "accident 2 years back, knee pain now", "minor accident last month, need dressing change", "fits stopped 2 years ago, tablet dose change",
    "breathing exercises class timings", "breathing test price", "labour ward charges?", "do you do painless delivery",
    "leg fracture plaster removal date", "burn scar treatment", "child speech delay", "mouth ulcer on one side", "eye power gone up",
    "acid in stomach", "sugar 110 fasting is it ok", "sugar since 20 years", "phone nahi uth raha", "kallu pain undi", "pannu padipoyindi",
  ];
  assert.deepEqual(texts.filter(caught), []);
});

test("an old or mild word does not hide that it is bad or back again", () => {
  const texts = [
    "had a stroke last year, now again stroke", "my son has epilepsy since 3 years, he is having fits", "tooth removed, gums bleeding not stopping",
    "piles since 2 years, heavy bleeding today", "light bleeding, 7 months pregnant", "fits since 2 years, fits vastunnayi",
    "bleeding from head after small fall", "accident, how much time will doctor take", "dog bit my baby, need appointment", "he has paralysis attack now, need appointment",
  ];
  assert.deepEqual(texts.filter((t) => !caught(t)), []);
});

test("a routine word does not hide something that has just happened", () => {
  const texts = [
    "accident just now, how much is the fee", "accident ayyindi, fee entha", "accident ayyindi, he has sugar since 5 years", "stroke vachindi, charges entha avutundi",
    "ambulance needed, insurance papers with us", "he drank poison, he has old fracture", "chest pain, need appointment tomorrow", "snake bite, diabetes since 5 years",
    "bleeding from head, he has bp since 5 years", "leg broken, x-ray price", "emergency, my father has pain since 2 months", "पापा को लकवा हो गया फीस कितनी", "యాక్సిడెంట్ అయింది ఫీజు ఎంత",
  ];
  assert.deepEqual(texts.filter((t) => !caught(t)), []);
});

test("long, mixed and misspelt messages are caught", () => {
  const texts = [
    "dad mouth went one side suddenly", "daughter ate grandpa bp tablets dont know how many", "new born not taking milk and body is cold",
    "sugar 42 showing on machine he is shivering and confused", "gas cylinder pelindi vadina ki mantalu antukunnay", "kadupulo baby kadalika ledu poddunnunchi bayam ga undi",
    "seedi se giri nani kamar tut gayi shayad uth nahi pa rahi", "తాత స్ప్రుహ లేదు లేపితే లేవట్లేదు", "నిద్ర మాత్రలు చాలా వేసుకుంది అక్క మత్తుగా పడుంది",
    "पेट मे बच्चा सुबह से घूम नही रहा 9वा महीना", "दमा का अटैक आया पंप से आराम नही होठ नीले",
    "9 month pregnant pain coming every 5 min", "insulin taken without food and now shivering", "ate prawns now neck and eyes swollen", "van hit my father on road",
    "didi seedhi se fisal gayi sar se khoon", "chelli nidra tablets motham vesukundi", "కడుపులో బిడ్డ కదలికలు తగ్గాయి",
  ];
  assert.deepEqual(texts.filter((t) => !caught(t)), []);
});

test("a newborn who does not feed, or is cold, limp, dull or hot, is an emergency", () => {
  const texts = [
    "new born not taking milk and body is cold", "puttina babu palu tagatle ollu challaga aipoindi", "15 din ka bacha tez bukhar doodh nahi pi raha sust pada hai",
    "10 दिन का बच्चा है पसली चल रही दूध भी नही पी रहा", "infant loose motions 15 times no urine eyes gone inside very dull", "baby born 5 days back not taking feed since night",
    "1 month baby 102 fever crying nonstop", "premature baby not sucking properly", "4 rojula paapa ollu vedi ga undi", "bachchi 5 din ki hai dudh nahi pi rahi",
    "పసిబిడ్డకి జ్వరం బాగా ఉంది", "5 రోజుల పాప పాలు తాగట్లేదు", "नवजात बच्चा दूध नहीं पी रहा",
  ];
  assert.deepEqual(texts.filter((t) => !caught(t)), []);
  const everyday = [
    "newborn hearing test cost", "new born baby checkup appointment monday", "15 days baby vaccination", "1 month baby weight check", "baby fever since 3 days",
    "7 months baby first tooth", "my baby is 10 months, not eating rice", "child dull in class", "శిశువు టీకా", "शिशु का टीका",
  ];
  assert.deepEqual(everyday.filter(caught), []);
});

test("more kinds of emergency: allergy, pregnancy, poison, self-harm, words typed together", () => {
  const texts = [
    "allergy came after tablet, lips fat, he is falling down", "she wrote a goodbye letter i am scared she will do something to herself", "ladka chuhe marne ki dawa khaliya",
    "chacha ko naag dasa khet me kuch dikh nahi raha unko", "biwi pet se hai bohot blood jaara", "9va mahina hai aankh ke samne andhera aur jhatka aya abhi",
    "after delivery fits came", "farmer sprayed pesticide now vomiting and saliva", "he is on the terrace saying he will jump", "well lo paddadu babu",
    "heartattack vachindi anukunta", "gundenoppi vastundi", "oopiriaadatledu", "paamukatesindi", "saansnahi aa rahi", "she took 15 crocin tablets",
  ];
  assert.deepEqual(texts.filter((t) => !caught(t)), []);
});

test("plain root words of an emergency are caught, in three languages", () => {
  const texts = [
    // Not conscious, fits
    "दादी बेहोस है", "uncle not answering when we call his name", "bhai lying on floor", "తాతయ్య కూలిపోయారు", "papa nahi uth ra", "dada jawab nai dera", "amma kallu telvatle",
    "kallu tela vesadu", "his eyes went up", "aankhen upar chad gayi", "बच्चे को झटके आ रहे हैं", "bachcha akad gaya",
    // Swallowed, bitten, cut
    "pilladu kerosin bottle notlo pettukunnadu", "beti ne tejab pi liya", "उसने तेजाब पी लिया", "chuhe marne wali dawa khaliya", "khet me naag tha pair pe dasa hai",
    "kisi ne chaku maar diya", "पेट में चाकू लगा है", "usne nas kaat li", "usne kalai kaat li", "నరం కోసుకుంది", "finger came off in machine", "వేళ్లు తెగిన రక్తం",
    // Falls, blood, burns
    "second floor nunchi paddadu", "deewar ke neeche dab gaya", "rod inside his leg", "haddi bahar dikh rahi", "raktham kakkindu", "kapde khoon se bheeg gaye", "2 hours lo 5 pads over", "बडे थक्के आ रहे",
    "మరిగే నీళ్లు పడ్డాయి", "మరిగే నూనె ఒలికింది", "boiling water padindi cheyyi meeda", "skin coming off after hot water", "తోలు ఊడిపోయింది",
    // Birth and babies
    "baby head seen", "bachche ka sar dikhne laga", "bachcha paida hogaya ghar pe rora nai", "baby not feeding and looks yellow", "baby doodh nahi pi raha bukhar hai",
    "baby motions eyes went inside", "baby crying no tears motions since morning", "aankh dhas gayi hai bachche ki", "babu netthi gunta padindi",
    // Breathing, sudden, sugar
    "finger machine 81", "oxygen 88 percent", "nails are blue", "puff vesina taggatle, no use", "worst headache of my life", "aisa sar dard kabhi nahi hua", "suddenly eye dark",
    "ek aankh andhera ho gaya", "urine not coming since last night", "peshab nai utra kal se", "शुगर लो",
  ];
  assert.deepEqual(texts.filter((t) => !caught(t)), []);
  const everyday = [
    "gave blood, report is ready or not", "ambulance number for our notice board", "stitches mark on forehead from last month", "burn healed but black mark", "gardan akad gayi", "nas dab gayi hai",
    "peshab nahi rukta", "dry eyes no tears in my eyes", "doctor not answering phone", "mera message ka jawab nahi diya", "naaku telvatle enti problem", "baby head shape doubt",
    "finger nail came off", "dead skin coming off feet", "rod inside leg since 2 years, xray needed", "dark circles suddenly increased", "शुगर की जांच करा लो", "జుట్టు కత్తిరించాలి", "Nag Das", "Nagesh Dasari",
  ];
  assert.deepEqual(everyday.filter(caught), []);
});

test("Hindi typed without its dots is caught too, and a mother-in-law is not a breath", () => {
  const texts = ["सीने मे दर्द", "सास नही ले पा रहे पापा", "होश नही है माँ को", "मुह टेढा हो गया", "आख नही खोल रहा बच्चा", "साप ने काटा खेत मे", "गले मे कुछ फस गया", "बोल नही पा रहे दादाजी"];
  assert.deepEqual(texts.filter((t) => !caught(t)), []);
  assert.deepEqual(["सास को घुटने में दर्द है", "सास का चेकअप कराना है"].filter(caught), []);
});

test("bills, old injuries, 'not an emergency' and local names stay a normal chat", () => {
  const texts = [
    "old fracture left hand, plaster removed last month. need review", "food poisoning admission last month, need bill copy for claim",
    "pls change emergency contact number in my file", "brother fits tablets refill, no fits since 2 yrs. new slip needed", "gums bleed little when brushing, cleaning required?",
    "icu bill copy needed for insurance, discharged in nov", "haath ka purana fracture thand me dard karta, dikhana tha", "ఎమర్జెన్సీ కాదు మామూలు చెకప్ ఫీజు ఎంత",
    "not an emergency, just want cleaning", "emergency nahi hai, sirf checkup", "इमरजेंसी नही है, चेकअप कराना है", "had snake bite 5 years back, allergy test needed?",
    "heart attack was in 2021, want yearly review appt", "no emergency just want to show reports to dr", "saans wali exercise sikhate ho kya",
    "2 साल पुराने एक्सीडेंट का पैर दर्द, हड्डी वाले डॉक्टर हैं?", "pregnant want eye checkup", "can't see anything without glasses", "ooper wala daant dard", "I am Damu garu", "Nipun", "Pamuru", "Pamulapadu", "Kukatpally", "Dilsukhnagar", "Dammaiguda",
  ];
  assert.deepEqual(texts.filter(caught), []);
});

test("the 'which day' question names 108, for emergencies the word list misses", async () => {
  assert.equal(CLINIC.ask_day, "Okay, noted. Which day suits you for a visit? If it is an emergency, please call 108 now.");
  const w = world("Clinic");
  await w.say("knee pain");
  assert.deepEqual(w.toPatient(), [CLINIC.ask_day]);
  for (const other of [CLINIC.ask_problem, CLINIC.ask_name, CLINIC.lead_confirmation]) assert.doesNotMatch(other, /108/);
});

test("a gunde noppi message gets the approved line and an instant alert, like chest pain", async () => {
  const w = world("Clinic");
  await w.say("nanna ki gunde noppi vastundi");
  assert.deepEqual(w.toPatient(), [CLINIC.emergency_safety, CLINIC.ask_name]);
  assert.equal(w.toOwner().length, 1);
  assert.match(w.toOwner()[0].body, /URGENT/);
});

test("a very long message cannot hold up the chat", () => {
  for (const part of ["chest blood head face he baby stomach sudden ", "not ", "my crown ", "severe stomach ", "రక్తం గుండె ", "a", "a ", "दर्द aaaaaaaa", "appointment now ", "since 2 years bleeding "]) {
    const text = part.repeat(Math.ceil(4096 / part.length));
    // The fastest of three, so that a busy computer does not fail the test.
    const times = [1, 2, 3].map(() => {
      const started = performance.now();
      caught(text);
      return performance.now() - started;
    });
    assert.ok(Math.min(...times) < 200, `${part}: ${Math.min(...times)} ms`);
  }
});
