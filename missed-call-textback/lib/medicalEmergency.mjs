/**
 * What a clinic's patient might write in a medical emergency: English,
 * Telugu and Hindi, the last two in their own script and in English letters.
 *
 * A match is not a judgement. The patient gets one fixed line (call 108 or go
 * to the nearest hospital) and the clinic is alerted at once. When in doubt a
 * message belongs here: a needless 108 line costs little, a missed one can
 * cost a life. Appointments, prices, reports and vaccines stay a normal chat,
 * and so do old or mild things ("accident 2 years back", "gums bleed when I
 * brush") unless the same message also says it is bad, sudden or back again.
 *
 * A word list always misses some messages, so nothing may rely on it having
 * caught an emergency.
 *
 * Root words are matched, not sentences, because spelling in English letters
 * varies (noppi / nopi, oopiri / upiri, saans / sans). JavaScript's \b only
 * knows English letters, so words in Telugu and Hindi script are matched
 * without it, as beginnings of words.
 */

/** Whole words in English letters. */
const word = (...list) => `\\b(?:${list.join("|")})\\b`;
const any = (...parts) => `(?:${parts.join("|")})`;
/** Both in one clause, close together, in either order. */
const GAP = "[^.,;?!।\\n]{0,30}?";
const near = (a, b) => `${a}${GAP}${b}|${b}${GAP}${a}`;
/** Counts only when the message has no routine word ("dog bite vaccine price"). */
const unless = (routine, words) => `^(?![^]*${routine})[^]*(?:${words})`;

/** Counts unless the message says it is mild or old, and nothing in it says it is bad or back. */
const unlessMild = (mild, words) => `^(?:(?=[^]*${BAD_OR_AGAIN})|(?![^]*${mild}))[^]*(?:${words})`;
/** A routine word, in a message that does not say it has just happened ("accident ayyindi, fee entha" does). */
const notJustNow = (routine) => `^(?![^]*${JUST_HAPPENED})[^]*${routine}`;
/** Hindi is often typed without its dots (नही, मे, होठ). Before स they stay: "सास" is a mother-in-law. */
const dotsOptional = (source) => source.replace(/[ंँ़](?!स)/g, "[ंँ़]?");
/** All of them anywhere in the message. */
const both = (...all) => `^${all.map((part) => `(?=[^]*(?:${part}))`).join("")}`;

const NOT = "(?:(?:not|no|never|stopped|cannot|can ?['’]?t|(?:could|does|did|is|are|was|wo|do|has) ?n['’]?t|unable)(?: able)?(?: to)?)";

const PAIN = any(
  word("(?:pai|pia|pei|pae|paii)n(?!less)\\w*", "pan(?! card)", "ach(?:e|es|ing)", "hurt\\w*", "tight\\w*", "heav(?:y|iness)", "squeez\\w*", "discomfort", "burning",
    "no+p+[iyu]\\w*", "manta\\w*", "baruvu\\w*", "dard\\w*", "jalan", "bha+ri", "pe+da"),
  "నొప్ప", "నోప్ప", "మంట", "బరువు", "పెయిన్", "दर्द", "जलन", "भारी", "पेन", "पी[ड\\u095c]"
);
const SEVERE = any(
  word("sever\\w*", "unbearable", "extreme\\w*", "terribl\\w*", "horribl\\w*", "worst", "sudden\\w*", "too much", "very (?:bad|high|strong)", "a lot", "cha+la", "ba+ga",
    "vipare+th?\\w*", "bharinch\\w*", "tat+uko\\w*", "bah[ou]t", "boh[ou]t", "te[zj]", "[zj]ya+da+", "bardasht", "asah\\w*"),
  "తీవ్ర", "చాలా", "బాగా", "విపరీత", "భరించ", "తట్టుకో", "तेज", "बहुत", "असहनीय", "ज्यादा", "बर्दाश्त"
);

// "chest x-ray report", "heart checkup" and "heart patient" are not chest pain.
const CHEST = any(
  "\\b(?:chest|he?art|gun+d[ei]\\w*|ch+h?a+t+h?[iy]\\w*|rom+u\\w*|se+ne|sine|se+na me\\w*|dil)\\b(?!\\s*-?\\s*(?:x|ct|scan|check|test|report|patient|doctor|dr|speciali|surgeon|hospital|operation|ka doctor|ki jaa?nch))",
  "గుండె", "ఛాతీ", "ఛాతి", "చాతీ", "చాతి", "రొమ్ము", "చెస్ట్", "హార్ట్", "सीने", "सीना", "छाती", "दिल", "चेस्ट", "हार्ट"
);
const ATTACK = any(word("att?ac?k\\w*"), "ఎటాక్", "అటాక్", "अटैक");
const HEART_TROUBLE = any(PAIN, word("stop+ed", "failure", "stone", "rock", "press(?:ed|ing)", "pull\\w*", "grip\\w*", "racing", "pounding", "jump\\w*", "flutter\\w*", "jak[ad]+an", "sweat\\w*", "chemat\\w*", "pase+na", "kot+ukun\\w*", "gh?abra\\w*", "(?<!\\bblood )pressure(?! (?:check|test))", "a+gi\\w*", "ban[dt]h? ho\\w*", "pot+u\\w*", "dada\\w*", "pat+[ei]y?s\\w*", "big[ui]s\\w*", "sitting", "da+u?ra+"), "పోటు", "దడ", "చెమట", "బిగు", "కొట్టుకుం", "పట్టే", "ఆగి", "दौरा", "पसीना", "घबरा");
const SWEAT = any(word("sweat\\w*", "chemat\\w*", "pase+na"), "చెమట", "पसीना");
const HEART_SIDE = any(word("jaw", "left (?:arm|hand|shoulder|side)", "shoulder", "edama \\w+", "bh?uja\\w*", "ba+ye?i?n? \\w+"), "ఎడమ", "భుజ", "बाएं", "कंधे");

// "blood test", "raktha pariksha" and "khoon ki jaanch" are not bleeding.
const BLOOD = any(
  "\\b(?:blood|rak+h?t+h?a\\w*|khoo+n|khu+n|koon)\\b(?!\\s*(?:is )?(?:less|low|level|takkuva|kam|test|report|group|sugar|pressure|bank|donat|check|sample|count|work|thin|relat|cancer|pari|pare|jaa?nch|ki (?:jaa?nch|report|kami|test)|ka (?:test|report)))",
  "రక్త(?!ం?\\s*(?:పరీక్ష|టెస్ట్|రిపోర్ట్|గ్రూప్|దాన|పోటు))", "బ్లడ్(?!\\s*(?:టెస్ట్|రిపోర్ట్|గ్రూప్|షుగర్|ప్రెషర్))",
  "[ख\u0959]\u093c?ून(?!\\s*(?:की\\s*(?:जांच|जाँच|कमी)|जांच|जाँच|टेस्ट|का\\s*टेस्ट|रिपोर्ट))", "ब्लड(?!\\s*(?:टेस्ट|रिपोर्ट|ग्रुप|शुगर|प्रेशर))"
);
const FLOWING = any(
  word("vom\\w*", "cough\\w*", "spit\\w*", "stools?", "motions?", "potty", "latrine", "toilet", "urine", "coming", "came", "not stop\\w*", "loss", "lost", "losing", "flow\\w*", "gush\\w*", "lots?",
    "too much", "heav(?:y|ily)", "pour\\w*", "clots?", "spots?", "drops?", "nose", "mouth", "ears?", "a+ga\\w*", "ka+r[aeiou]\\w*", "va+st?h?[au]\\w*", "vast\\w*", "vac+h\\w*", "po+th?u\\w*",
    "po+yi\\w*", "va+nt\\w*", "ekkuv\\w*", "kak+[ui]\\w*", "bh(?:ee|i+)g\\w*", "soak\\w*", "ban[dt]h?", "ruk\\w*", "be+h\\w*", "bah\\w*", "sra+v\\w*", "na+k", "noti\\w*", "muk+u\\w*", "nik[ae]l\\w*", "ulti\\w*", "gir\\w*", "aa? rah\\w*", "ja+ ?ra+h?\\w*"),
  "ఆగ", "కారు", "వస్త", "వచ్చ", "పోత", "పోయ", "వాంతి", "వాంతు", "కక్క", "ఎక్కువ", "స్రావ", "నుండి", "నుంచి", "भीग", "नाक", "मुंह", "मुँह", "बंद", "रुक", "बह", "निकल", "उल्टी", "आ रह", "जा रह", "गिर", "ज्यादा"
);

const STOMACH = any(word("stomach\\w*", "abdom\\w*", "tummy", "belly", "kadup\\w*", "pot+a\\w*", "pet"), "కడుపు", "పొట్ట", "पेट");
const HEAD = any(word("head", "thala\\w*", "talak\\w*"), "తలకి", "తలకు", "తలపై", "सिर");
const INJURY = any(word("injur\\w*", "hit", "hurt", "bang\\w*", "struck", "crack\\w*", "wound\\w*", "cut", "broken?", "fell", "deb+a\\w*", "ga+ya+[ml]\\w*", "chot\\w*"), "దెబ్బ", "గాయ", "चोट");
const THROAT_FACE = any(word("throat", "tongue", "lips?", "face", "gon+th?u\\w*", "gal[ae]", "na+luk\\w*", "mo+h?am\\w*", "mukham\\w*", "ch[ei]h?ra\\w*"), "గొంతు", "నాలుక", "ముఖం", "పెదవు", "गला", "गले", "जीभ", "चेहर");
const SWOLLEN = any(word("swel+\\w*", "swol+en", "clos(?:ed|ing)", "block\\w*", "stuck", "va+p\\w*", "va+chi\\w*", "iruk+u\\w*", "su+j\\w*", "so+j\\w*", "at[ak]k?\\w*"), "వాపు", "వాచ", "ఇరుక్కు", "सूज", "अटक", "फंस", "फस");

const LIMB_OR_SIDE = any(word("sides?", "arms?", "legs?", "hands?", "limbs?", "body", "face", "chey+i\\w*", "che+th?ul\\w*", "ka+l+u\\w*", "ha+th", "pair", "sharir"), "చేయి", "చెయ్యి", "కాలు", "हाथ", "पैर", "शरीर");
const NOT_WORKING = any(
  word(`${NOT} (?:mov|work|feel|lift|rais)\\w*`, "no (?:movement|feeling|sensation)", "droop\\w*", "pani ?ch\\w* ?\\w*(?:tl|le)\\w*", "kada?la\\w*", "et+a\\w* ?le\\w*", "ka+m nah?i\\w*", "sun+ (?:ho|pad)\\w*"),
  "పని చేయ", "పనిచేయ", "ఎత్తలే", "కదల", "काम नह", "सुन्न"
);
const PERSON = any(word("he", "she", "baby\\w*", "bab(?:u|a)", "infant", "new ?born", "toddler", "uncle", "aunt\\w*", "papa", "da+d[ai]?(?:ji)?", "daddy", "mummy", "amma", "nan+a\\w*", "that?h?a\\w*", "child", "kid", "son", "daughter", "boy", "girl", "father", "mother", "dad", "mom", "husband", "wife", "brother", "sister", "patient", "grand\\w*"), "బాబు", "పాప", "बच्च");

const CHILD = any(word("bab(?:y|u)", "pa+pa", "pil+a\\w*", "toddler", "infant", "child", "kid", "son", "daughter", "boy", "girl", "years? old", "bac+h?\\w*", "bet[aei]"), "బాబు", "పాప", "పిల్ల", "బిడ్డ", "बच्च", "बेट");
const SWALLOWED = any(word("drank", "drunk", "drink\\w*", "ate", "eaten", "eat", "took", "taken", "take", "consum\\w*", "swal+ow\\w*", "had", "lick\\w*", "th?a+g\\w*", "tin+a\\w*", "mi+ng\\w*", "pi+ (?:li|ga|liy)\\w*", "kha+ (?:li|ga|liy)\\w*", "kha+liy[ae]", "pi+liy[ae]"), "తాగ", "త్రాగ", "తిన్న", "మింగ", "पी ल", "पी ग", "खा ल", "खा ग", "निगल");
const NOT_FOOD = any(
  word("phen[yi]+l\\w*", "phinyl", "acid", "k[ei]ro[sz][ei]+ne?", "te[zj]a+b", "petrol", "diesel", "sanitis?z?er", "harpic", "lizol", "dettol", "hair oil", "perfume", "shampoo", "nail polish", "paint", "turpentine", "bleach\\w*", "detergent", "surf", "\\w*icides?", "cleaner", "thinner", "all ?out",
    "rat (?:paste|killer|cake|kill)", "mosquito\\w*", "napht\\w*", "sleeping (?:pill|tablet)\\w*", "(?:nidra|neend ki|nind ki) \\w+", "coins?", "batter(?:y|ies)", "magnets?", "pins?", "needles?", "buttons?", "beads?", "nails?", "glass pieces?", "mandu bill?alu", "chu+h[ae]\\w* (?:\\w+ )?(?:ki|ka|wa+l[aei]) (?:da\\w*|goli\\w*)", "(?:chi+mala|bod+inkala|do+mala) ma+n?du"), "(?:చీమల|ఎలుకల?|బొద్దింకల|దోమల) మందు", "चूहे (?:\\S+ )?(?:की|वाली) (?:दवा|गोली)", "ते(?:ज\\u093c?|\\u095b)ाब",
  "ఫినాయిల్", "ఫెనాయిల్", "యాసిడ్", "కిరోసిన్", "నాణెం", "బ్యాటరీ", "నిద్ర మాత్ర", "फिनाइल", "फिनायल", "एसिड", "सिक्का", "बैटरी", "नींद की गोल"
);

const SNAKE = any(word("snak\\w*(?! plant|[^.,;]{0,12}(?:years?|yrs?|months?) (?:back|ago))", "cobra", "viper", "scorpi\\w*", "pa+mu(?:lu|k\\w*)?", "sa+np\\w*", "saa+p", "sa+mp", "bich+h?u\\w*", "na+g (?:\\w+ ){0,3}(?:ne|das[aei]|ka+t\\w*)", "das (?:liya|gaya)", "dasa (?:hai|he)"), "नाग ने", "डस(?!्)", "పాము", "తేలు కు", "సాంప్", "सांप(?!्)", "सर्प", "बिच्छू");
const ANIMAL = any(word("dogs?", "pupp(?:y|ies)", "monkeys?", "cats?", "rats?", "pigs?", "animals?", "kuk+a\\w*", "koth?i", "pil+i", "kut+[ae]\\w*", "bandar", "bil+i"), "కుక్క", "కోతి", "పిల్లి", "कुत्ते", "कुत्ता", "बंदर", "बिल्ली");
const BIT = any(word("bit(?:e|es|ten|ing|ed)?", "scratch\\w*", "attack\\w*", "kar[iu]+ch\\w*", "ka+t\\w*"), "కరిచ", "కరచ", "కాటు", "काट");

const JUST_HAPPENED = any(
  word("just", "now", "got", "happened", "met with", "sudden\\w*", "immediately", "urgent\\w*", "what to do", "help", "bit", "bitten", "bro(?:ke|ken)", "ay+i?nd\\w*", "aindi", "jarig\\w*", "vac+h\\w*", "ippud\\w*", "karich\\w*", "virigi(?:ndi|po)\\w*", "hua", "hui", "ho ga[yi]\\w*", "aa?ya+", "abhi", "ka+t (?:li|di)\\w*", "t(?:oo|u+)t\\w*"),
  "అయ్యింది", "అయింది", "వచ్చింది", "జరిగింది", "ఇప్పుడ", "కరిచ", "విరిగ", "हुआ", "हो ग", "आया", "अभी", "काट", "टूट"
);

const PAPERS = word("bills?", "copy", "copies", "claims?", "certificates?", "discharged", "discharge (?:summary|card|papers?|date)", "(?:new|medical|op) slip", "papers?", "records?", "signature");
const CARE = any(PAPERS, word("reviews?", "refills?", "prescription", "reports?", "vac+in\\w*", "physio\\w*", "rehab\\w*", "therapy", "exercis\\w*", "follow ?-?up", "check ?-?ups?", "specialist", "plaster (?:\\w+ )?(?:remov\\w*|cut\\w*|date|te+[sy]\\w*)", "treatment (?:costs?|prices?|charges?|fees?|available|entha|for)"), "రిపోర్ట్", "ఫిజియో", "रिपोर्ट", "फिजियो", "चेकअप", "చెకప్");
const ROUTINE = any(CARE,
  word("reviews?", "refills?", "prescription", "prices?", "costs?", "fees?", "charges?", "rates?", "how much(?! (?:time|blood))", "reports?", "vac+in\\w*", "injections?", "physio\\w*", "rehab\\w*", "therapy", "exercis\\w*", "follow ?-?up", "check ?-?ups?", "x ?-?ray\\w*", "scan\\w*", "certificates?", "insurance", "enth?a(?! (?:time|sepu))", "kitn\\w*(?! (?:time|der))", "ti+ka"),
  "ధర", "ఫీజు", "ఖర్చు", "ఎంత", "రిపోర్ట్", "వ్యాక్సిన్", "టీకా", "ఇంజెక్షన్", "ఫిజియో", "फीस", "कितन", "रिपोर्ट", "टीका", "वैक्सीन", "इंजेक्शन", "फिजियो"
);
// "2 year old" is an age, so "old" alone does not count.
const AGO = any(
  word("(?:\\d+|one|two|three|few|some|many) (?:months?|years?|yrs?) (?:back|ago|before)", "last (?:month|year)", "(?:in )?20\\d\\d (?:me|lo)", "in 20\\d\\d", "when (?:i|he|she|we) (?:was|were)", "childhood", "chin+ap+ud\\w*", "bachpan", "long (?:back|ago)", "puran[aeio]", "pa+th?a (?:fracture|accident|stroke|debba|gayam)",
    "old (?:stroke|accident|fracture|injury|case|burn|wound|mark|scar)", "previous\\w*", "(?:nelala?|nela|samvats\\w*|e+l+a) (?:kritam|kindat\\w*)", "(?:mahine|ma+h|sa+l) (?:pehle|pahle)", "pic?h+le \\w+"),
  "(?:నెలల?|సంవత్సరాల?|ఏళ్[ళల]) (?:క్రితం|కింద)", "(?:महीने|महीनों|साल|सालों) पहले", "पिछले", "पुरान", "పాత "
);
const SINCE = any(
  word("(?:since|from|past|last|for) (?:\\w+ ){0,2}(?:months?|years?|yrs?)(?! (?:old|pregnan))", "(?:nelala?|nela|samvats\\w*|e+l+a) (?:nun\\w*|ga)", "(?:mahine|ma+h|sa+l) se"),
  "(?:నెలల?|సంవత్సరాల?|ఏళ్[ళల]) నుం", "(?:महीने|महीनों|साल|सालों) से"
);
const OLD_EVENT = any(AGO, notJustNow(SINCE));
const MILD = any(AGO, near(any(word("ble+a?d\\w*"), BLOOD, "బ్లీడింగ్", "ब्लीडिंग"), SINCE), word("sometimes", "occasional\\w*", "slight\\w*", "(?:minor|little|small) (?:bit |amount )?(?:of )?(?:blood|bleed\\w*)", "gums?", "brush\\w*", "periods?", "piles", "chig\\w*", "masu[dr]\\w*", "ap+udap+udu", "kabhi kabhi"),
  "చిగు", "చిగుళ్", "బ్రష్", "అప్పుడప్పుడు", "मसूड", "मसूढ", "ब्रश", "कभी कभी");
const BAD_OR_AGAIN = any(
  word("(?:not|never|wo ?n['’]?t|non ?-?|does ?n['’]?t|isn['’]?t) ?-?stop\\w*", "lots?", "too much", "heav(?:y|ily)", "severe\\w*", "again", "suddenly", "just now", "right now", "ippud[ei]", "abhi abhi", "having (?:a |an |another )?(?:fits|seizures?|strokes?)", "fits (?:va|aa? ra|ho ra)\\w*", "pregnan\\w*", "vomit\\w*", "cough\\w*", "faint\\w*", "dizz\\w*", "giddi\\w*",
    "a+gatl?\\w*", "a+gada\\w* le\\w*", "ekkuv\\w*", "mal+i", "ruk nah?i\\w*", "nah?i\\w* ruk\\w*", "band nah?i\\w*", "bah[ou]t", "dobara", "phir se", "garbh\\w*", "va+nt\\w*", "ulti\\w*"),
  "ఇప్పుడే", "अभी अभी", "ఆగడం లే", "ఆగట్లే", "ఎక్కువ", "మళ్[ళల]ీ", "వాంతి", "వాంతు", "గర్భ", "नहीं रुक", "रुक नह", "बंद नह", "बहुत", "फिर से", "दोबारा", "उल्टी", "गर्भ"
);
const APPOINTMENT = any(word("ap+oint?ment\\w*"), "అపాయింట్", "अपॉइंट", "अपॉइन्ट");

// A baby of days or weeks who does not feed, is cold, limp, very dull or hot cannot wait.
const BABY = "(?:bab\\w*|ba(?:c+h+)+[aei]\\w*|bid+a|pa+pa|child|boy|girl|son|daughter|shishu|beta|beti)";
const DAYS = "(?:\\d+|one|two|three|four|five|ek|do) ?-?(?:days?|din|ro[jz]u\\w*(?: la)?|weeks?|haft\\w*|va+ra+l\\w*)";
const NEWBORN = any(
  word("new ?born", "neonate", "infant", "just born", "nav?ja+t", "premature", "preterm", "paida ?h[ou]\\w*", "pasi ?(?:bid+a|pa+pa|ba+bu)\\w*", "nela ?ro[jz]u\\w*(?: la)?", `born (?:${DAYS}|today|yesterday|last week)`, `${BABY} (?:(?:is|just|only|has|was) )+${DAYS}`, `${BABY} ${DAYS} (?:ka|ki|old)`, `put+ina (?:\\w+ )?${BABY}`,
    `${DAYS}(?: (?:ka|ki|ke|old|na|la))? (?:old )?${BABY}`, `(?:1|2|one|two) (?:months?|mahin\\w*|nelal?a?)(?: (?:ka|ki|ke|old))? (?:old )?${BABY}`),
  "పుట్టిన (?:\\S+ )?(?:బాబు|పాప|బిడ్డ|శిశు)", "పసి ?(?:బిడ్డ|పాప|బాబు)", "\\d+ (?:రోజుల|వారాల) (?:బాబు|పాప|బిడ్డ|శిశు)", "\\d+ (?:दिन|हफ्ते|हफ़्ते) (?:का|की|के) (?:बच्च|शिशु|बेट)", "नवजात", "पैदा ह"
);
const NEWBORN_DANGER = any(
  word(`${NOT} (?:drink|feed|suck|cry|wak|mov)\\w*`, `${NOT} (?:tak|hav)\\w* (?:\\w+ )?(?:milk|feeds?|feeding)`, "refus\\w*", "pa+lu (?:\\w+ )?th?a+g\\w*(?:tl|le)\\w*", "pa+lu (?:\\w+ )?th?a+g\\w* le\\w*", "(?:doo?dh|du+dh|milk) (?:bhi )?nah?i\\w*",
    "(?:is|gone|became|turned|feels|very|so|body) cold", "chal+a(?:ga|ba)\\w*", "thand[ai]", "limp", "floppy", "(?:very|so) (?:dull|weak|sleepy)", "dull", "sust", "ni+rasam\\w*", "not (?:passed|passing) urine", "vomit\\w* (?:\\w+ )?(?:green|yellow)", "green vomit\\w*", "grunt\\w*", "ved[ie]", "hot", "blue", "(?:ro|rota|ro ?ra+h?\\w*) nah?i\\w*", "nah?i\\w* ro ?(?:ra|ya|ta)\\w*", "e+dav\\w*(?:tl|le)\\w*", "e+dav\\w* le\\w*", "lethargic", "drowsy", "fever", "bukha+r", "j[wv]aram", "breath\\w*"),
  "పాలు (?:\\S+ )?(?:తాగ|త్రాగ)(?:డం లే|ట్లే|లే)", "చల్లగా", "చల్లబ", "ఏడవ(?:డం లే|ట్లే|లే)", "వేడిగా", "జ్వరం", "నీరస", "మత్తు", "दूध (?:\\S+ )?नह", "ठंडा", "ठंडी", "रो नह", "नहीं रो", "सुस्त", "बुखार"
);
// The same for an older baby, once it no longer feeds.
const NOT_FEEDING = any(
  word(`${NOT} (?:drink|feed|suck)\\w*`, `${NOT} (?:tak|hav)\\w* (?:\\w+ )?(?:milk|feeds?|feeding)`, "refus\\w* (?:milk|feed\\w*)", "pa+lu (?:\\w+ )?th?a+g\\w* ?(?:tl|le)\\w*", "(?:doo?dh|du+dh) (?:bhi )?nah?i\\w*"),
  "పాలు (?:\\S+ )?(?:తాగ|త్రాగ)(?:డం లే|ట్లే|లే)", "दूध (?:\\S+ )?नह"
);
const COLD_LIMP_YELLOW_HOT = any(
  word("(?:is|gone|became|turned|feels|very|so|body) cold", "chal+a(?:ga|ba)\\w*", "thand[ai]", "limp", "floppy", "dull", "sust", "yellow\\w*", "pe+l[ai]", "pi+l[ai]", "pas+up\\w*", "fever", "bukha+r", "j[wv]aram"),
  "చల్లగా", "చల్లబ", "నీరస", "పసుపు", "పచ్చగా", "జ్వరం", "ठंडा", "ठंडी", "सुस्त", "पीला", "पीली", "बुखार"
);
const PREGNANT = any(word("pregnan\\w*", "garbh\\w*", "pet se (?:hai|hu+n?|thi)"), "గర్భ", "ప్రెగ్న", "गर्भ", "प्रेग", "पेट से (?:है|हूं)");
const LATE_MONTH = any(word("(?<!(?:since|from|for|last|past) )(?:[789]|nine|eight|seven|nau|aath)(?:th|va+n?|wa+n?|vi|ve)? (?:months?|nela\\w*|mahin\\w*)(?! (?:back|ago|se|nun\\w*|baby|babu|old))", "(?:tom+id\\w*|enimid\\w*) nela\\w*"), "(?:తొమ్మిద|ఎనిమిద|[789])\\S* నెల(?!ల? (?:క్రితం|నుం|కింద|బాబు|పాప))", "(?:[789]|नौ|आठ)\\S* महीन(?!\\S* (?:से|पहले|का|की))");

const EMERGENCIES = [
  // Said outright
  "(?<!\\b(?:not|no|non)(?: an?| any)?[ -])\\bemerg(?!ing|\\w* (?:contact|exit|ka+du|le+du|nah?i))\\w*", unless(word("notice ?board"), word("ambul[ae]?n\\w*(?! (?:bill|copy|receipt))")), word("(?<!food )poison\\w*"), unlessMild(any(OLD_EVENT, notJustNow(PAPERS)), word("icu", "critical", "food poison\\w*")),
  word("atyavasar\\w*", "(?:very|too|cha+la|ba+ga|bah[ou]t) seri\\w*", "serious (?:condition|problem|ga|hai|undi)", "(?<!hair )dying(?! (?:my )?hair)", "going to die", "save (?:him|her|me(?! an? )|my (?:father|mother|dad|mom|son|daughter|husband|wife|baby|child|brother|sister|life))",
    "cha(?:ni|chi)po\\w*", "ka+pa+d(?:andi|u)", "bacha+ ?(?:o|v|lo|lijiye)", "mar (?:rah|ja|gay)\\w*",
    "(?<!\\b(?:i|we|to|you) )(?:come|reach) (?:fast|quick\\w*|immediately|urgently)", "doctor (?:immediately|urgently|right now)", "(?:tond\\w*ga|tvaraga|ventane|jaldi) (?:ra+(?:ndi)?|a+o|a+[iy]+e|aa ?ja\\w*)"),
  near(PERSON, word("serious", "sinking", "will die")), near("(?<!\\b(?:hair|skin|teeth|tooth|gums?|nails?|knee) )" + any(word("condition", "ha+lat", "paristh?ith?i"), "పరిస్థితి", "हालत", "కండిషన్"), any(word("bad", "worse\\w*", "not good", "serious", "ba+go?le\\w*", "ba+le\\w*", "khara+b", "bigad\\w*", "na+zuk"), "బాగోలే", "బాలే", "బాగాలే", "विषम", "खराब", "ख़राब", "बिगड", "ना(?:ज\\u093c?|\\u095b)ुक", "गंभीर")),
  "తొందరగా రండి", "వెంటనే రండి", "త్వరగా రండి", "जल्दी आ",
  "అత్యవసర", "ఎమర్జెన్సీ(?! (?:కాదు|లేదు|ఏమీ|ఏం))", "అంబులెన్స్", "చనిపో", "చచ్చిపో", "కాపాడండి", "ప్రాణాపాయ", "సీరియస్", "सीरियस", "आपात", "इमर्?जेंसी(?! नह)", "एम्बुलेंस", "एंबुलेंस", "मर रह", "मर जा", "बचाओ", "बचा लो",
  // Heart and chest
  near(CHEST, HEART_TROUBLE), unlessMild(any(OLD_EVENT, notJustNow(PAPERS)), any(near(CHEST, ATTACK), word("he?artatt?ac?k\\w*"))), word("chest ?pa?ia?n\\w*", "gun+d[ei]\\s*pot+u\\w*", "gun+d[ei]\\w*no+p+\\w*", "cardiac arrest", "palpitat\\w*", "cold sweat\\w*"), near(CHEST, word("hold\\w*", "clutch\\w*", "grab\\w*", "pakad\\w*", "pat+uk\\w*")), both(SWEAT, near(HEART_SIDE, PAIN)),
  near(any(word("dh?adh?kan\\w*"), "धड़कन", "धड[\\u093c]?कन"), any(word("te[zj]", "[zj]ya+da+", "bah[ou]t", "bad\\w*", "ruk\\w*"), "तेज", "बहुत", "बढ", "रुक")),
  near(word("he?art ?(?:beat\\w*|rate)", "pulse"), word("fast", "slow", "stop+ed", "no", "not", "irregular", "very high")),
  // Breathing. "Bad breath" is a dentist's everyday work.
  word("breathl\\w*", "breathing(?!\\s*(?:exercis|test|fine|ok|normal|good|better|well))", "breathe", "breth\\w*", "brea?thng", "gasp\\w*", "panting", "suf+ocat\\w*", "chok(?:e|ed|es|ing)", "asth?ma attack", "wheez\\w*"),
  "(?<!\\b(?:bad|mouth|smelly|foul|morning|smell in|smell in my|smell from)\\s)\\bbreath\\b(?!\\s*(?:is\\s+)?(?:smel|bad|stink|odou?r|fresh|not fresh))",
  near(any(word("oxygen", "spo2", "o(?:x|ks)[iy]meter", "finger (?:machine|meter)"), "ఆక్సిజన్", "ऑक्सीजन"), word("low", "less", "drop\\w*", "down", "fall\\w*", "takkuva", "kam", "[5-8]\\d")),
  word("oo?p+ir\\w*(?!\\s*th?it)", "u+p+ir\\w*(?!\\s*th?it)", "ooperi\\w*", "sh?[vw]a+s(?!th)[aeiu]*\\w*", "dammu(?! gar[ui])", "damu (?:ra|va|ek|te|ag|a+g|ba|pat)\\w*", "a+ya+sam\\w*", "sa+n+s(?:e|ei?n|o|on|ei|i)?(?! (?:wa+li|ki|ka) (?:ex|kasrat|yoga|test|jaa?nch))", "sa+n+snah?i\\w*", "saa+s (?:nah|na |nhi|le|phool|ful|ruk)\\w*", "dam+ gh?[ou]+t\\w*"),
  word("(?:not getting|no|can ?['’]?t get|cannot get|not able to get) (?:any |enough )?(?:air|oxygen)", "ga+l+i (?:a+d|and)\\w*(?:le|tl)\\w*", "(?:hawa|hava) nah?i\\w*"), "గాలి ఆడ", "గాలి అంద", near(any(word("a+sth?ma\\w*", "dama"), "ఆస్తమా", "ఉబ్బసం", "दमा", "दमे", "अस्थमा"), any(ATTACK, word("very bad", "worse\\w*", "severe", "ekkuva", "a+ra+m nah?i\\w*", "te[zj]"), "ఎక్కువ", "आराम नह", "तेज", "बढ")), both(word("inhaler", "nebuli[sz]er", "puffs?"), word("no use", "no relief", "tag+a?tl\\w*", "tag+a\\w* le\\w*", "a+ra+m nah?i\\w*")), near(word("inhaler", "nebuli[sz]er"), word(`${NOT} (?:work|help)\\w*`, "no (?:relief|use|effect)")),
  "ఊపిర(?!ి\\s*తిత్తు)", "ఉపిరి", "శ్వాస", "స్వాస", "ఆయాసం", "బ్రీతింగ్", "(?:सांस|साँस)(?! (?:वाली|की) (?:एक्स|कसरत|योग|जांच|जाँच))", "सास (?:\\S+ )?(?:नह|लेने|लेते|फूल|अटक|रुक|की तकलीफ|में तकलीफ)", "श्वास", "दम घु",
  // Not conscious, fits, stroke
  word("un ?con[cs]\\w*", "not (?:conscious|in senses)", "(?:lost|losing|loss of|no) consc\\w*", "pass(?:ed|ing) out", "black(?:ed|ing)? ?out", "faint\\w*(?!\\s*(?:line|pink|mark|scar|spot))", "collaps\\w*", "coma", "unresponsive", "no (?:response|pulse)",
    `${NOT} (?:respond|wak|gett?(?:ing)? up|open(?:ing)? (?:his |her |the |its )?eyes)\\w*`,
    "sph?(?:r[uo]*|ur)h\\w*\\s*(?:l[ei]|tap|ko+l|po)\\w*", "sph?(?:r[uo]*|ur)h\\w*(?:led|lek|tap|kol|kol+|po)\\w*", "(?<!\\b(?:pannu|pallu|juttu|cap|crown|filling) (?:\\w+ )?)pad+ip[ou]\\w*", "sph?(?:r[uo]*|ur)h\\w* (?:\\w+ )?le\\w*", "spandin?ch\\w*", "be+y?ho+sh?\\w*", "ho+sh (?:nah|me|kho|ud)\\w*", "chak+ar kha ?k\\w*"),
  word("kal+u ter\\w*(?:le|tl)\\w*", "kal+u ter\\w* le\\w*", "a+n?kh\\w* (?:bhi )?nah?i\\w* khol\\w*", "palak\\w*(?:le|tl)\\w*", "palak[au]\\w* le\\w*", "ja+g nah?i\\w*", "levad\\w* le\\w*"), near(PERSON, word("not answering(?! (?:\\w+ )?(?:phones?|calls?|mobile|messages?|msgs?))", "telvatl\\w*")), unless(word("phones?", "calls?", "messages?", "msgs?"), near(PERSON, word("jawa+b nah?i\\w* de\\w*"))), word("lying (?:\\w+ )?on (?:the )?(?:floor|ground|road)", "k(?:oo|u+)lipo\\w*", "th?elivi ?(?:le|tap)\\w*", "kal+u th?el\\w*(?:tl|le)\\w*"), "కూలిపో", "తెలివి (?:లే|తప్ప)", unless(word("phones?", "calls?"), any(word("uth nah?i\\w*", "nah?i\\w* uth (?:ra|pa)\\w*"), "उठ नह", "नहीं उठ")),
  "కళ్[ళల]ు తెర(?:వడం లే|వట్లే|వలే)", "(?:లేవ|పలక)(?:డం లే|ట్లే|లే)", "आंख\\S* (?:भी )?नहीं खोल", "जाग नह",
  word("(?:body|skin|hands? and legs?) (?:(?:is|has|was|became|becoming|getting|gone|turned|feels|very|so|ice) )+cold", "ol+u chal+a\\w*", "(?:badan|sharir) (?:\\w+ )?thand\\w*", "mat+uga pad\\w*"), "(?:ఒళ్[ళల]ు|శరీరం|బాడీ) చల్ల", "మత్తుగా పడ", "(?:शरीर|बदन) (?:\\S+ )?ठंड",
  near(word("new ?born", "\\d+ days? (?:old )?baby"), word(`${NOT} (?:tak|drink|feed|suck)\\w*`, "refus\\w*")), near(PERSON, word("(?:is|became|become|becoming|gone|went|looks) (?:very |so )?(?:limp|floppy|drowsy|lethargic)")),
  "స్పృహ", "స్ప్రుహ", "స్పురహ", "(?<!(?:పన్ను|పళ్[ళల]ు|జుట్టు) )పడిపోయ", "స్పందించ", "కోమా", "बेहो[शस]", "होश नह", "होश में नह",
  word("se[iy]z[ue]?re?s?", "si?e?i?zures?", "convuls\\w*", "epilep\\w* attack", "froth\\w*", "foam(?:ing)?", "jha+g", "nur[au]g\\w*", "jh?atke", "(?:body|badan|sharir) (?:bigus\\w*|akad\\w*)", "da+u?r[ae] (?:pad|a+)\\w*", "panic attack", "body (?:is )?(?:shaking|jerking|stiff)", "m(?:oo|u|uu|o)rch+h?a\\w*", "mirgi", "fit (?:vac|came|aay|attack)\\w*",
    "eye(?:s|balls?)? (?:are |is |were |have |has )?(?:going|gone|went|roll\\w*|turn\\w*) (?:up\\w*|back\\w*|white)", "eyes? rolled", "roll\\w* (?:his |her |the )?eyes", "kal+u paiki?", "kal+u th?e+la ?ve[sy]\\w*", "kal+u th?el[ei]s\\w*", "(?:body|ol+u) (?:\\w+ )?kot+uk\\w*", "a+n?kh\\w* (?:u+par|palat)\\w*"), near(PERSON, word("shaking", "jerk\\w*", "trembling")), "కళ్[ళల]ు పైకి", "(?:ఒళ్[ళల]ు|శరీరం|బాడీ) బిగ", "आंख\\S* (?:ऊपर|पलट)", "शरीर अकड", "झटके", "కళ్[ళల]ు తేల", near(CHILD, any(word("akad (?:ga|ra|ja)\\w*"), "अकड़ ग")),
  // "Monday fits me" and "the cap fits well" are not a seizure.
  unlessMild(any(AGO, near(word("fits?"), SINCE), word("refills?", "reviews?", "prescription", "follow ?-?up", "dose", "costs?", "prices?", "treatment")), word("(?:had|having|got|getting) (?:a |an )?fits?") + "|(?<!\\b(?:day|morning|evening|afternoon|night|time|slot|tomorrow|today|week|that|it|which|what|[ap]m|cap|crown|dentures?|braces?|aligners?|bridge|retainer)\\s)\\bfits\\b(?!\\s*(?:(?:me|us|well|perfect\\w*|into|better|properly|nicely|your|my)\\b|in (?:my|your) ))"),
  "మూర్ఛ", "నుర[ుగ]", "झाग", "ఫిట్స్", "मूर्छ", "मूर्च्छ", "मिर्गी", "दौरा पड", "दौरे पड", "दौरा आ", "दौरे आ", "फिट्स",
  unlessMild(any(OLD_EVENT, notJustNow(CARE)), any(word("stroke"), "స్ట్రోక్", "स्ट्रोक")), word("(?:heat|sun|brain) ?stroke"),
  unlessMild(any(OLD_EVENT, notJustNow(any(CARE, APPOINTMENT))), any(word("paral[yi]\\w*", "paraly?i?s\\w*", "paksh\\w* ?[vw]a+\\w*", "lak[vw]a+\\w*"), "పక్షవాత", "పెరాలసిస్", "लकवा", "लकवे")),
  unlessMild(any(AGO, near(LIMB_OR_SIDE, SINCE)), any(near(LIMB_OR_SIDE, NOT_WORKING), near(word("(?:left|right|one) (?:hand|leg|arm|side)"), word("weak", "useless", "lifeless")))), near(word(`${NOT} smile`), word("side", "face")), near(word("sides?"), word("weak\\w*", "numb\\w*")), near(PERSON, word(`${NOT} (?:mov|cry|kick|breath)\\w*`, "no movements?", "movements? (?:\\w+ )?(?:less|stop\\w*|not|reduced|slow)", "kada?la\\w*(?:ledu|le)")), word("no (?:baby\\w*|fo?etal|child\\w*) movements?", "less (?!bowel|motion)(?:\\w+ )?movements?", "(?:hil|ghoom) nah?i\\w*", "nah?i\\w* (?:hil|ghoom)\\w*", "kada?l[aei]\\w* ?le(?:d[ua]|vu|ka)\\w*", "tan+ad\\w* ?le\\w*", "levatl\\w*", "le(?:va|cha)[dt]\\w* le\\w*"), "కదల(?:డం |ట్|)లే", "కదలిక(?:లు)? ?(?:లే|తగ్గ)", word("kada?lika\\w* tag+\\w*"), "తన్న(?:డం |ట్)లే", "हिल नह",
  near(any(word("ba(?:c+h+)+a", "baby", "shishu"), "बच्च", "शिशु"), any(word("(?:ghoo?m|ghum|hil|halchal|harkat)\\w* (?:\\w+ )?nah?i\\w*"), "(?:घूम|हिल|हलचल|हरकत)\\S* (?:\\S+ )?नह")),
  near(word("mouth", "face", "mo+th?i", "mu+h", "munh"), word("droop\\w*", "crooked", "twist\\w*", "bent", "vank\\w*", "te+dh?[ai]")), near(word("mouth", "face", "lips?", "smile"), word("(?:gone|went|going|goes|pull\\w*|turn\\w*|shift\\w*|mov\\w*|tilt\\w*|drawn) (?:to |towards? )?(?:the |a )?(?:one |left |right )?side")),
  word("mo+th?i oka (?:vaipu|pak+a)\\w* (?:ki )?(?:vel|po|la+g|tirig|vang)\\w*"), near("మూతి", "(?:వంక|(?:వైపు|పక్క)\\S* (?:వెళ్|పోయ|లాగ|తిరిగ|వంగ))"), near(any(word("mu+h", "munh"), "मुंह"), any(word("ek (?:taraf|side) (?:ho|cha?la|khi[nc]+h|jhuk|mud)\\w*"), "टेढ", "एक तरफ (?:हो|चला|खिंच|झुक|मुड)")),
  unlessMild(word("yet", "delay\\w*", "therapy"), word(`${NOT} (?:speak|talk)\\w*`)), word("slur\\w*", "ma+tla+d\\w*(?:le|ledu|leka\\w*)", "ma+ta (?:pad\\w*|(?:\\w+ )?ra\\w*(?:le|tl)\\w*|(?:\\w+ )?ra\\w* le\\w*|\\w*tadaba\\w*)", "tadabad\\w*", "bol nah?i\\w*", "a+wa+[zj] nah?i\\w* nik\\w*", "[zj]uba+n lad?r?kh?\\w*"), "మాట (?:\\S+ )?(?:రావడం లే|రావట్లే|రాలే)", "తడబడ", "आवाज\\u093c? नहीं निक", "(?:ज\\u093c?|\\u095b)ुबान लड", "మాట్లాడలే", "మాట్లాడట్లే", "మాట పడిపో", "बोल नह",
  near(word("sudden\\w*"), word("weak\\w*", "numb\\w*", "blind\\w*", "vision", "see", "seeing", "sight", "dizz\\w*", "giddi\\w*", "confus\\w*", "not (?:speak|talk)\\w*")), word("(?:kuch|bilkul) (?:bhi )?dikh\\w* nah?i\\w*", "(?:can ?['’]?t|cannot|not able to) see anything(?! (?:\\w+ )?(?:without|specs|glass))", "em[ie]+ kanip\\w*(?:tl|le)\\w*", "a+n?kh\\w* ke sa+mne andhera", "kal+a? mundu chi+kati\\w*"), "(?:कुछ|बिल्कुल) (?:भी )?दिख\\S* नह", "आंख\\S* के सामने अंधेरा", "కళ్[ళల]\\S* ముందు చీకటి", "ఏమీ కనిపించ(?:డం లే|ట్లే|లే)", near(word("sudden\\w*"), word("(?:eyes?|vision) (?:\\w+ )?dark(?! (?:circle|spot|patch))")), word("(?:ek|one) (?:a+n?kh|eye) (?:\\w+ )?(?:andhera|dark|blind)", "oka kan+u (?:\\w+ )?(?:chi+kati|kanip\\w*(?:tl|le)\\w*)", "a[iy]+sa+ (?:sar|sir) ?dard"), "एक आंख (?:\\S+ )?अंधेरा", "ऐसा (?:सिर|सर) ?दर्द", "ఒక కన్ను (?:\\S+ )?(?:చీకటి|కనిపించ(?:డం లే|ట్లే|లే))", word("jumbled", "drag+ing (?:\\w+ )?(?:leg|foot|feet)", "talking (?:nonsense|rubbish)", "not making sense"), near(word("speech"), word("not clear", "unclear", "lost", "gone")), word("lost (?:\\w+ )?(?:vision|sight|eyesight)"),
  // Bleeding
  unlessMild(MILD, any(word("ble+a?d\\w*", "blood ?loss", "h(?:a)?emor+h?ag\\w*", "rak+t+a ?sra+v\\w*", "(?:sar|sir|ha+th|pair|mu+h|na+k|ka+n|a+n?kh) se (?:\\w+ )?(?:khoo+n|khu+n|blood)"), "(?:सिर|हाथ|पैर|कान|आंख) से (?:\\S+ )?खून", near(BLOOD, FLOWING), "రక్తస్రావ", "బ్లీడింగ్", "रक्तस्राव", "ब्लीडिंग")), word("pads? (?:\\w+ )?(?:over|full|soak\\w*|finish\\w*)", "(?:bad[ei]|big|large|huge) (?:thak{2,}[ae]\\w*|clots?)"), "बड़े थक्क", "थक्के (?:\\S+ )?(?:आ|निकल|गिर)",
  // Injuries and falls. "Hair fall" and "my crown fell off" are everyday.
  near(HEAD, INJURY), near(word("sir", "sar", "head"), word("chot\\w*", "phat ga\\w*", "phoot\\w*")), near(word("neck", "spine", "eye", "serious", "severe", "major", "bad", "badly"), word("injur\\w*")),
  near(word("eye"), word("pok\\w*", "pierc\\w*")), "కంటికి దెబ్బ", "आंख में चोट",
  near(word("fingers?", "toes?", "hand", "leg", "ear", "nose"), word("cut off", "chopped", "crushed", "caught in")), word("hit (?:(?:him|her|me) )?(?:in|on) (?:the |his |her |my )?(?:stomach|chest|head|neck|back)"), near(word("cuts?", "wounds?", "gash"), word("deep\\w*", "wrist", "vein", "knife", "bad(?:ly)?")), word("cut (?:my |his |her |the )?(?:finger|hand|leg|foot|arm|wrist|vein)\\w*", "(?:finger|hand|leg|foot|arm|wrist|toe)s? (?:got |is |was |has been )?(?:cut|chopped|crushed)", "amputat\\w*", "stab+ed", "gun ?shot", "knife", "teg(?:indi|ipo\\w*)", "kat ga\\w*", "nas (?:ka+t|cut)\\w*", "kala+i (?:ka+t|cut)\\w*", "(?:naram|nara+lu|chey+i) ko+s\\w*", "cha+k+(?:u|oo)", "th?egi", "(?:finger|toe|thumb)s? (?:(?!nail)\\w+ )?(?:came|come|coming) off"), "नस काट", "कलाई काट", "चाकू", "చాకు", "(?:నరం|నరాలు|చేయి|చెయ్యి) కోసు",
  "తెగి", "कट ग",
  "(?<!\\b(?:hair|tooth|teeth|cap|crown|filling|bridge|braces?|bracket|denture|implant|veneer|piece|wire|lens|glass(?:es)?|specs|plaster|bandage|clip|baal|da+n?t|pannu|juttu)\\s(?:\\w+\\s){0,2})\\b(?:fall(?:ing)?\\s+(?:down|from|off)|(?:fell|fallen)\\s+(?:down|from|off|on|in|into|over|unconscious))\\b",
  "(?<!\\b(?:baal|da+n?t|cap|filling)\\s(?:\\w+\\s){0,2})\\bgir (?:ga|pad|par)\\w*", "(?<!(?:बाल|दांत|दाँत)\\s)गिर (?:ग|पड)", word("(?:me+da|mida|pai|paina|pain[iu]?|floor|bed|bike|terrace|building|stairs|slab) nun\\w* (?:\\w+ )?pad+\\w*", "kinda pad(?:d|ip)\\w*"), "(?:మీద|పై) ?నుం\\S* (?:\\S+ )?పడ", "కింద పడ", "(?<!\\b(?:nas|naso|dard|da+n?t|kha+n?si|bukha+r) )\\bdab ga(?:ya|ye)\\b", near(word("ne+che", "ni+che"), word("dab ga\\w*")), "(?<!(?:नस|दर्द|दांत) )दब ग", unlessMild(OLD_EVENT, near(word("rod", "sariya+"), word("inside", "andar", "gh?us\\w*", "lopal\\w*"))), word("had+i (?:\\w+ )?ba+ha*r", "bone (?:is |came |coming |sticking )+out"), "हड्डी (?:\\S+ )?बाहर", word("(?:fisal|phisal) (?:ga\\w*|kar|ke)", "ja+ri ?(?:pad|po)\\w*"), word("se gir(?! rah)(?:a|i|e|kar|ke)?"), "(?<!बाल )से गिर(?! रह)", "(?<!\\bdis[ck] (?:is |has )?)\\bslipped\\b(?!\\s+dis[ck])",
  unlessMild(any(OLD_EVENT, notJustNow(CARE), word("minor", "small(?! (?:baby|child|kid|boy|girl|son|daughter))")), any(word("ac+id[ea]nt\\w*", "crash\\w*"), "యాక్సిడెంట్", "ఆక్సిడెంట్", "ప్రమాద", "एक्सीडेंट", "दुर्घटना")), near(word("van", "jeep", "cab", "scoot\\w*", "tractor", "tempo", "cycle", "car", "bus", "bike", "auto", "truck", "lorry", "train", "vehicle"), word("hit", "skid+\\w*", "ran over", "run over")),
  unlessMild(any(OLD_EVENT, notJustNow(any(ROUTINE, APPOINTMENT)), word("plaster", "removal")), any(word("fract\\w*", "dislocat\\w*", "bones? (?:is |got )?bro\\w*", "bro(?:ke|ken) (?:\\w+ )?(?:bone|leg|arm|hand|finger|wrist|ankle|hip)", "(?:leg|arm|hand|wrist|ankle|hip) (?:is |got )?broken", "(?:had+i|ha+th|pair|ungli|kala+i|kamar|ku+lha|kandha|ta+ng) t(?:oo|u+)t\\w*", "(?:ka+l+u|chey+i|emuka) virig\\w*"),
    "ఫ్రాక్చర్", "ఎముక విరి", "కాలు విరి", "చేయి విరి", "(?:हड्डी|हाथ|पैर|कमर|कूल्हा|टांग) टूट", "फ्रैक्चर")),
  // Burns, shocks, drowning, chemicals. "Burning in my eyes" is everyday.
  word("burnt", "burned", "burns?(?! (?:mark|scar)) (?:from|by|with|injur)\\w*", "(?:severe|bad|fire|hot|oil|steam|acid) burns?", "got (?:\\w+ )?burns?", "caught fire", "nip+u", "nip+ul\\w*", "peli(?:nd|po)\\w*", "(?:cylinder|cooker) (?:\\w+ )?phat\\w*", "aag (?:se|lag)\\w*", "ka+lip[ou]\\w*", "kaa+lindi", "jal ga\\w*", "drown\\w*", "mun[iu]g\\w*", "(?:well|ba+vi|pool|tank|sump|cheruvu|kaluva|river)(?: ?lo| ?lopala) pad\\w*", "electrocut\\w*", "(?:electric\\w*|current) (?:shock|sha+k|touch\\w*|pass\\w*)", "shock (?:from|by) (?:the |a )?(?:current|wire|switch|socket|cooler|fridge|motor|geyser|heater|iron|machine|tv|fan|board|plug|charger)", "(?:touch\\w*|mut+uk\\w*) (?:\\w+ )?(?:transformer|wires?|switch|socket|plug)", "(?:live|current|electric) wires?", "(?:current|shock|karant) (?:kot+|lag|tagil|pat+)\\w*", "(?:cooker|cylinder|gas|stove|cracker|battery|boiler|geyser) (?:\\w+ )?(?:burst\\w*|blast\\w*|explod\\w*)"), "షాక్ (?:కొట్ట|తగి)", "కరెంట్ (?:కొట్ట|తగి)", "शॉक लग", "పేలింది", "పేలిపో", "(?:सिलिंडर|सिलेंडर|कुकर) फट", "కాలింది", "కాలాయి",
  near(word("hot (?:water|oil|milk|tea|coffee|sambar|dal)", "boiling \\w+", "acid", "chemical(?! peel)", "phen[yi]+l", "bleach", "cement", "toilet cleaner"), word("on (?:\\w+ )?(?:face|hands?|legs?|arms?|body|chest|foot|feet)", "fell", "fallen", "spil+\\w*", "pour\\w*", "splash\\w*", "threw", "thrown")),
  near("(?<!\\b(?:uric|folic|hyaluronic|salicylic|glycolic|amino|lactic|azelaic|kojic|tranexamic)\\s)\\b(?:acid|chemical(?! peel)|cement|sanitis?z?er|harpic|lizol|dettol|surf|detergent|toilet cleaner|glue|fevi\\w*|bleach|phen[yi]+l)\\b", word("in (?:\\w+ )?eyes?", "eyes? (?:lo|mein|me)")),
  near(any(word("sa+mba+r", "rasam", "nu+ne"), "సాంబార", "నూనె", "రసం"), any(word("pad(?:i|d)\\w*"), "పడి", "పడ్డ")), near(any(word("te[zj]a+b"), "ते(?:ज\\u093c?|\\u095b)ाब"), any(word("gir\\w*", "phen?k\\w*", "da+l\\w*", "ch[ei]h?r\\w*", "a+n?kh\\w*"), "गिर", "फेंक", "डाल", "चेहर", "आंख")), word("(?<!dead )skin (?:is |was )?(?:coming|came|peel\\w*) off", "(?:th?o+lu|charmam) u+d\\w*"), "(?:తోలు|చర్మం) ఊడ",
  near(any(word("boiling \\w+", "marig\\w* \\w+"), "మరిగే \\S+", "ఉడికే \\S+", word("ved[ie] (?:ne+l+u|nu+ne|no+ne|te+a?|chai|pa+lu|sa+mba+r|an+am)\\w*", "garam (?:pa+ni|tel|chai|du+dh|doodh|da+l)"), "వేడి (?:నీ|నూ|టీ|పా|సాం|అన్న)", "गरम (?:पानी|तेल|चाय|दूध|दाल)"), any(word("pad\\w*", "gir\\w*", "olik\\w*"), "పడ", "ఒలిక", "गिर")),
  word("manta(?:lu)? ant\\w*", "bijli (?:ka |ki )?ta+r", "(?:truck|lorry|bus|car|ga+di|bike|auto) ne (?:\\w+ ){0,3}ma+r\\w*", "bijli (?:ka |se )?(?:jh?atk|lag|shock)\\w*", "tak+ar", "gud+(?:ind|es)\\w*", "dh?i+ ?kot+\\w*"), "మంటలు? అంటు", "నిప్పు అంటు", "आग लग", "[बव]िजली (?:का |से )?(?:झटक|लग|शॉक)", "टक्कर", "గుద్దింది", "గుద్దేస", "ఢీ ?కొట్ట",
  near(word("nail", "rod", "glass", "stick", "iron"), word("pierced", "went (?:in|into|inside|through|deep)")),
  "కాలిపో", "కరెంట్ షాక్", "మునిగిపో", "(?:నీళ్లలో|నీళ్ళలో|బావిలో|చెరువులో) పడ", "जल ग", "करंट लग", "डूब",
  // Poison, too many tablets, swallowed things, choking
  word("over ?dos\\w*", "swallowed(?! (?:\\w+ )?(?:gum|seeds?))", "visham\\w*", "[zj][ea]+h[ae]r", "purugul?a? ?ma+nd\\w*", "el(?:u|i)ka\\w* ?ma+nd\\w*", "minge\\w*", "mingin\\w*", "nig[ae]l (?:li|ga)\\w*"), near(SWALLOWED, NOT_FOOD), near(word("k[ei]ro[sz][ei]+ne?", "petrol", "phen[yi]+l\\w*", "te[zj]a+b"), word("mouth", "noti\\w*", "notlo", "mu+h", "munh")),
  near(SWALLOWED, word("too many", "(?:full|whole|entire) (?:strip|bottle|sheet)", "strip of", "(?<!how )many (?:tablet|pill|capsule)s?", "(?<!\\d)[1-9]\\d (?!(?:days?|weeks?|months?|years?|mg|ml|din) )(?:\\w+ )?(?:tablet|pill|capsule)s?", "all (?:the |his |her |my )?(?:tablet|pill|medicine)s?")), near(any(word("tablets?", "goliya+n?", "ma+th?ralu"), "మాత్ర", "టాబ్లెట్", "गोलिया"), any(word("ekkuva", "[zj]ya+da+"), "ఎక్కువ", "ज्यादा")), near(any(word("nidra (?:ma+t\\w*|tablet\\w*)", "sleeping (?:pill|tablet)s?", "ne+n?d ki \\w+"), "నిద్ర మాత్ర", "नींद की गोल"), any(word("cha+la", "many", "lots?", "all", "full", "strip", "mot+h?am", "an+i", "bah[ou]t", "mat+u\\w*"), "చాలా", "అన్నీ", "మొత్తం", "బాగా", "మత్తు", "बहुत")), word("too many (?:tablet|pill|medicine|capsule)s?"), word("(?:pu+ri|po+ri|sa+ri) (?:strip|goli|dawa|bottle|shishi|pat+a)\\w*"),
  both(CHILD, near(any(word("ate", "eaten", "swal+ow\\w*", "tin+\\w*", "mi+ng[ei]\\w*"), "తిన్న", "తినేస", "మింగ[ేిా]"), any(word("tablets?", "pills?", "(?:my|his|her|some|all|other|grand\\w*|\\w+['’]s) (?:\\w+ )?medicines?", "capsules?", "ma+th?ralu", "mandu\\w*", "goliya+n?"), "మాత్ర", "టాబ్లెట్", "మందు"))), both(CHILD, near("गोलिया", "खा")), near(any(word("coins?", "batter(?:y|ies)", "magnets?", "pins?", "needles?", "buttons?", "beads?", "nails?", "na+nem"), "నాణెం", "బ్యాటరీ", "सिक्का", "बैटरी"), word("(?:went|gone|go) (?:in|inside)", "in (?:his |her |the )?(?:throat|stomach|nose)", "lopal\\w*", "andar")),
  "విషం", "పురుగుల మందు", "మింగేస", "మింగాడు", "మింగింది", "[ज\u095b]\u093c?हर", "निगल ल", "निगल ग",
  both(word("\\w*icides?", "purugul?a?", "spray (?:ches|kot)\\w*"), word("vomit\\w*", "va+nth\\w*", "saliva", "giddi\\w*", "dizz\\w*", "faint\\w*")), word("(?:smoke|gas|fumes) (?:\\w+ )?(?:inhal\\w*|leak\\w*)", "inhal\\w* (?:\\w+ )?(?:smoke|gas|fumes)"),
  word("in (?:the |his |her |my )?(?:windpipe|airway)", "wrong (?:medicine|tablet|injection)"), near(word("stuck", "struck"), word("throat", "nose", "windpipe", "gale", "gon+th?u\\w*")),
  // Bites and allergy
  SNAKE, word("th?e+lu kut+\\w*", "wasp\\w*", "bees? (?:sting|stung|bit)\\w*", "stung"), unlessMild(any(OLD_EVENT, notJustNow(any(ROUTINE, APPOINTMENT)), word("(?:2nd|3rd|second|third|next) dose")), near(ANIMAL, BIT)),
  unless(word("pimples?", "acne"), near(THROAT_FACE, SWOLLEN)), near(word("tongue"), word("thick")), both(word("allerg\\w*", "ate", "after (?:\\w+ )?(?:tablets?|injection|medicine|food|eating)"), near(word("lips?", "tongue", "face"), word("fat", "thick", "big\\w*", "puff\\w*"))), both(word("allerg\\w*"), word("giddi\\w*", "dizz\\w*", "faint\\w*", "chakkar", "vomit\\w*", "cannot swallow")), both(word("ate", "after (?:eating|taking|tablets?|injection|medicine)"), near(word("eyes?", "neck", "body"), SWOLLEN)), word("severe allerg\\w*", "allergic reaction", "allergy attack", "reaction (?:after|from|to|due to|with) (?:\\w+ )?(?:injections?|medicines?|tablets?|vaccines?|food)", "anaphyl\\w*"),
  // Pregnancy and babies
  both(NEWBORN, NEWBORN_DANGER), both(any(word(BABY), "బాబు", "పాప", "బిడ్డ", "बच्च", "शिशु"), NOT_FEEDING, COLD_LIMP_YELLOW_HOT), both(CHILD, word("(?:no|without) tears")),
  word("(?:baby\\w*|ba(?:c+h+)+[aei]) (?:\\w+ )?(?:head|sar|sir|th?ala) (?:\\w+ )?(?:seen|visible|coming|out|ba+ha*r|dikh\\w*|kanip\\w*|nik[ae]l\\w*|baya\\w*)"), "बच्च\\S* (?:\\S+ )?(?:सिर|सर) (?:\\S+ )?(?:दिख|निकल)", "బిడ్డ తల (?:\\S+ )?(?:కనిపి|బయట)", near(any(word("paida ?ho ?ga\\w*"), "पैदा हो ग"), any(word("ghar", "ga+di", "auto", "ra+ste"), "घर", "रास्ते")),
  word("pas+a?li\\w* (?:\\w+ )?(?:chal|tez)\\w*", "(?:ribs?|chest) (?:is |are )?(?:going|pulling|sucking) in\\w*", "(?:pak+alu|dok+alu) eg\\w*"), "पसल[िी]\\S* (?:\\S+ )?(?:चल|तेज)", "డొక్కలు ఎగ", "పక్కలు ఎగ",
  word("purple (?:spots?|patch\\w*)"), near(CHILD, word("very sleepy", "very dull(?! in)", "sust (?:pad|ho|hai|la+g)\\w*", "not active")), word("sunken eyes", "eyes (?:\\w+ )?(?:inside|sunken)", "no urine(?! infect)", "a+n?kh\\w* (?:\\w+ )?dhan?s\\w*", "net+h?i (?:\\w+ )?gunt\\w*", "soft spot (?:\\w+ )?(?:sunk\\w*|inside)", "(?:1\\d|2\\d) times (?:loose|motions?)"), "आंख\\S* (?:\\S+ )?(?:धस|धंस|धँस)", "నెత్తి\\S* (?:\\S+ )?గుంట",
  near(word("urine (?:is )?not (?:coming|passing|came|passed)", `${NOT} pass\\w* urine`), word("since", "from", "night", "hours?", "at all")), word("pe+sh?a+b (?:bhi )?nah?i\\w* (?:utr|a+[iy]?|ho|hu|nik)\\w*", "pe+sh?a+b (?:ruk|band) (?:ga|ho)\\w*", "mu+th?ram (?:\\w+ )?ra\\w*(?:tl|le)\\w*"), "पेशाब (?:\\S+ )?नहीं (?:उतर|आ|हो|निकल)", "पेशाब (?:रुक ग|बंद)", "మూత్రం (?:\\S+ )?(?:రావడం లే|రావట్లే|రాలే)", near(word("motions?", "loose \\w+", "vir[ea]+chan\\w*"), word("(?:1\\d|2\\d) (?:times|sa+r\\w*|ba+r)")),
  both(any(PREGNANT, LATE_MONTH), any(BLOOD, word("andhera", "chi+kati", "jh?atk[ae]", "fits?", "blur\\w*", "convuls\\w*", "water (?:\\w+ )?(?:leak\\w*|coming|gone)"), "अंधेरा", "झटक", "చీకటి", "ఫిట్స్")),
  word("labou?r (?:pains?|started)", "in labou?r", "pa+ni ki th?[ae]i?li", "water(?:s| bag)? (?:has |is |just |got )?(?:broke|broken|burst|leaked)", "contractions?", "miscarriage", "delivery (?:started|now)", "um+a ?ne+ru\\w*"), "ఉమ్మనీరు", "पानी की थैली",
  near(any(word("delivery", "labou?r", "purudu", "puriti", "prasav\\w*", "ka+npu"), "డెలివరీ", "పురిటి", "ప్రసవ", "కాన్పు", "डिलीवरी", "प्रसव"), PAIN),
  both(any(PREGNANT, LATE_MONTH), near(any(word("pains", "no+p+ulu", "dard"), "నొప్పులు", "दर्द"), any(word("start\\w*", "began", "modal\\w*", "shuru", "vast\\w*"), "మొదల", "వస్త", "స్టార్ట్", "शुरू"))), "(?:^|(?:wife|bh?a+rya|akka|chel+i) ?ki )\\s*no+p+ulu (?:modal|start)", "(?:^|(?:భార్య|అక్క|చెల్లి)\\S* )\\s*నొప్పులు (?:మొదల|స్టార్ట్)",
  near(PAIN, word("every \\d+ min\\w*")), near(PREGNANT, any(word("spotting", "leak\\w*", "fell", "fits", "(?:stomach|abdom\\w*|severe|lower) pain"), "కడుపు నొప్ప", "पेट दर्द")),
  near(word("kicks?", "kicking"), word("stop\\w*", "no", "not", "less", "reduced")), near(any(word("lips?", "honth?\\w*", "pedav\\w*"), "होंठ", "పెదవ"), any(word("ne+l\\w*"), "नील", "నీల")), word("(?:hands?|feet|fingers?|nails?|body|skin|tongue) (?:(?:and \\w+|is|are|turning|turned|went|became|getting) )*blue(?! (?:mark|patch|spot))"), near(word("blue"), word("turn\\w*", "went", "gone", "going", "becom\\w*", "became", "lips?", "face", "baby")), word("ne+l\\w* ga+ (?:a[iy]|ma+r|un)\\w*", "ne+la\\w* (?:ga )?ma+r\\w*", "ne+l[aei] (?:pad|ho|par)\\w*"), "నీలం", "నీలిగా", "नील[ाीे] (?:पड|हो)",
  near(word("fever", "temperature", "jwaram", "bukhar"), word("10[4-7]", "newborn", "new born")),
  // Sugar, pressure, severe pain, vomiting that does not stop
  near(any(word("sugar(?! (?:biscuit|diet|food|free|test|check|patient))", "glucose"), "షుగర్", "शुगर"), any(word("(?:very |too |so )?low(?! (?:diet|food))", "drop\\w*", "down", "fell", "very high", "too high", "takkuva\\w*", "th?ag+ipo\\w*", "kam ho\\w*", "sweat\\w*", "[4-9]\\d\\d"), "తగ్గిపో", "పడిపో", "తక్కువ", "कम हो", "लो हो")), word("hypogly\\w*"), "शुगर (?:लेवल |बहुत |एकदम )?लो(?![\\u0900-\\u097F])", both(word("insulin"), word("shiver\\w*", "sweat\\w*", "without food", "extra", "double", "ekkuva", "too much", "giddi\\w*", "dizz\\w*")), any(word("sugar", "glucose"), "షుగర్", "शुगर") + "\\s*(?:(?:levels?|is|was|only|now|just|came|reading|లెవెల్|लेवल)\\s*){0,3}[2-6]\\d(?![\\d.]|\\s*(?:years?|yrs?|rs|rupees|days?|kg|%))",
  near(word("bp", "blood pressure"), word("very high", "too high", "very low", "too low", "shoot\\w*", "1[89]\\d", "2\\d\\d")),
  near(SEVERE, `(?:${near(STOMACH, PAIN)})`), `${STOMACH}${GAP}${SEVERE}${GAP}${PAIN}`, `${PAIN}${GAP}${SEVERE}${GAP}${STOMACH}`, near(word("sever\\w*", "worst", "unbearable", "sudden\\w*"), word("head ?ache\\w*", "stomach ?ache\\w*", "head pain")),
  near(any(word("vom\\w*", "va+nth?[iu]\\w*", "ulti\\w*"), "వాంతు", "उल्टी"), any(word("not stop\\w*", "non ?-?stop", "continuous\\w*", "a+gatl?\\w*", "a+gada\\w* le\\w*", "ruk nah?i\\w*"), "ఆగడం లే", "ఆగట్లే", "रुक नह")),
  // Self-harm
  word("suicid\\w*", "sucid\\w*", "suside", "kill\\w* (?:my|him|her)self", "bra?th?[au]?k\\w*(?:ani|alani) ?le\\w*", "bath?[aiu]k\\w* ?le\\w*", "chava+lan\\w*", "ji+n[ae] nah?i\\w*", "je+n[ae] nah?i\\w*", "j[ie]+ne ka man+ nah?i\\w*", "khud ?kh?ushi", "(?:no reason|do ?n['’]?t want|not want) to live", "tired of (?:living|life|my life)", "better (?:to die|dead)", "cut(?:ting)? (?:my|his|her) wrists?", "end (?:my|his|her) life", "good ?bye (?:letter|note|msg|message)", "(?:will|going to|wants? to) (?:hang|jump)", "(?:something|anything) to (?:her|him|my)self", "(?:harm|cut)\\w* (?:my|him|her)self", "to die", "if i die", "i will die", "end (?:everything|it all)", "feel like (?:dying|living)", "miss me if", "marne ka man", "do ?n['’]?t want to live", "self ?-?harm", "hang(?:ed|ing)? (?:my|him|her)self", "marna cha+h\\w*", "a+tma ?hat\\w*"),
  "ఆత్మహత్య", "బ్?ర?తకాలని లే", "చావాలని", "జీవించాలని లే", "मरने का मन", "जीना नह", "जीने का मन नह", "खुदकुशी", "ख़ुदकुशी", "సూసైడ్", "आत्महत्या", "मरना चाह", "सुसाइड",
];

export const MEDICAL_EMERGENCY_PATTERN = new RegExp(dotsOptional(EMERGENCIES.join("|")), "iu");
