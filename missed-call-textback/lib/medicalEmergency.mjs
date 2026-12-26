/**
 * What a clinic's patient might write in a medical emergency: English,
 * Telugu and Hindi, the last two in their own script and in English letters.
 *
 * A match is not a judgement. The patient gets one fixed line (call 108 or go
 * to the nearest hospital) and the clinic is alerted at once. When in doubt a
 * message belongs here: a needless 108 line costs little, a missed one can
 * cost a life. Appointments, prices, reports and vaccines stay a normal chat.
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

const NOT = "(?:not|no|never|stopped|cannot|can ?['’]?t|could ?n['’]?t|unable to|isn['’]?t)";

const PAIN = any(
  word("pa?ia?n\\w*", "ach(?:e|es|ing)", "hurt\\w*", "tight\\w*", "heav(?:y|iness)", "squeez\\w*", "discomfort", "burning",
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
const HEART_TROUBLE = any(PAIN, word("att?ac?k\\w*", "stop+ed", "failure", "(?<!\\bblood )pressure(?! (?:check|test))", "a+gi\\w*", "ban[dt]h? ho\\w*", "pot+u\\w*", "dada\\w*", "pat+[ei]s\\w*", "da+u?ra+"), "పోటు", "దడ", "పట్టే", "ఆగి", "ఎటాక్", "అటాక్", "दौरा", "अटैक");

// "blood test", "raktha pariksha" and "khoon ki jaanch" are not bleeding.
const BLOOD = any(
  "\\b(?:blood|rak+h?t+h?a\\w*|khoo+n|khu+n|koon)\\b(?!\\s*(?:test|report|group|sugar|pressure|bank|donat|check|sample|count|work|thin|relat|cancer|pari|pare|jaa?nch|ki (?:jaa?nch|report|kami|test)|ka (?:test|report)))",
  "రక్త(?!ం?\\s*(?:పరీక్ష|టెస్ట్|రిపోర్ట్|గ్రూప్|దాన|పోటు))", "బ్లడ్(?!\\s*(?:టెస్ట్|రిపోర్ట్|గ్రూప్|షుగర్|ప్రెషర్))",
  "[ख\u0959]\u093c?ून(?!\\s*(?:की\\s*(?:जांच|जाँच|कमी)|जांच|जाँच|टेस्ट|का\\s*टेस्ट|रिपोर्ट))", "ब्लड(?!\\s*(?:टेस्ट|रिपोर्ट|ग्रुप|शुगर|प्रेशर))"
);
const FLOWING = any(
  word("vom\\w*", "cough\\w*", "spit\\w*", "stools?", "motions?", "urine", "coming", "came", "not stop\\w*", "loss", "lost", "losing", "flow\\w*", "gush\\w*", "lots?",
    "too much", "heav(?:y|ily)", "pour\\w*", "clots?", "nose", "mouth", "ears?", "a+ga\\w*", "ka+r[aeiou]\\w*", "va+st?h?[au]\\w*", "vast\\w*", "vac+h\\w*", "po+th?u\\w*",
    "po+yi\\w*", "va+nt\\w*", "ekkuv\\w*", "kak+u\\w*", "ban[dt]h?", "ruk\\w*", "be+h\\w*", "bah\\w*", "sra+v\\w*", "na+k", "noti\\w*", "muk+u\\w*", "nik[ae]l\\w*", "ulti\\w*", "gir\\w*", "aa? rah\\w*"),
  "ఆగ", "కారు", "వస్త", "వచ్చ", "పోత", "పోయ", "వాంతి", "వాంతు", "కక్క", "ఎక్కువ", "స్రావ", "నుండి", "నుంచి", "नाक", "मुंह", "मुँह", "बंद", "रुक", "बह", "निकल", "उल्टी", "आ रह", "गिर", "ज्यादा"
);

const STOMACH = any(word("stomach\\w*", "abdom\\w*", "tummy", "belly", "kadup\\w*", "pot+a\\w*", "pet"), "కడుపు", "పొట్ట", "पेट");
const HEAD = any(word("head", "thala\\w*", "talak\\w*"), "తలకి", "తలకు", "తలపై", "सिर");
const INJURY = any(word("injur\\w*", "hit", "hurt", "bang\\w*", "struck", "crack\\w*", "wound\\w*", "cut", "broken?", "fell", "deb+a\\w*", "ga+ya+[ml]\\w*", "chot\\w*"), "దెబ్బ", "గాయ", "चोट");
const THROAT_FACE = any(word("throat", "tongue", "lips?", "face", "gon+th?u\\w*", "gal[ae]", "na+luk\\w*", "moham\\w*"), "గొంతు", "నాలుక", "ముఖం", "పెదవు", "गला", "गले", "जीभ", "चेहर");
const SWOLLEN = any(word("swel+\\w*", "swol+en", "clos(?:ed|ing)", "block\\w*", "stuck", "va+p\\w*", "va+chi\\w*", "iruk+u\\w*", "su+j\\w*", "sujan", "at[ak]k?\\w*"), "వాపు", "వాచ", "ఇరుక్కు", "सूज", "अटक", "फंस");

const LIMB_OR_SIDE = any(word("sides?", "arms?", "legs?", "hands?", "limbs?", "body", "face", "chey+i\\w*", "che+th?ul\\w*", "ka+l+u\\w*", "ha+th", "pair", "sharir"), "చేయి", "చెయ్యి", "కాలు", "हाथ", "पैर", "शरीर");
const NOT_WORKING = any(
  word(`${NOT} (?:mov|work|feel|lift|rais)\\w*`, "no (?:movement|feeling|sensation)", "droop\\w*", "pani chey\\w*(?:ledu|le)", "kada?la\\w*", "ka+m nah?i\\w*", "sun+ (?:ho|pad)\\w*"),
  "పని చేయ", "పనిచేయ", "కదల", "काम नह", "सुन्न"
);
const PERSON = any(word("he", "she", "baby\\w*", "bab(?:u|a)", "child", "kid", "son", "daughter", "boy", "girl", "father", "mother", "dad", "mom", "husband", "wife", "brother", "sister", "patient", "grand\\w*"), "బాబు", "పాప", "बच्च");

const SWALLOWED = any(word("drank", "drunk", "drink\\w*", "ate", "eaten", "eat", "took", "taken", "take", "consum\\w*", "swal+ow\\w*", "had", "lick\\w*", "th?a+g\\w*", "tin+a\\w*", "mi+ng\\w*", "pi+ (?:li|ga|liy)\\w*", "kha+ (?:li|ga|liy)\\w*"), "తాగ", "త్రాగ", "తిన్న", "మింగ", "पी ल", "पी ग", "खा ल", "खा ग", "निगल");
const NOT_FOOD = any(
  word("phen[yi]+l\\w*", "phinyl", "acid", "kerosene?", "petrol", "diesel", "sanitis?z?er", "harpic", "lizol", "dettol", "bleach\\w*", "detergent", "surf", "\\w*icides?", "cleaner", "thinner", "all ?out",
    "rat (?:paste|killer|cake|kill)", "mosquito\\w*", "napht\\w*", "sleeping (?:pill|tablet)\\w*", "(?:nidra|neend ki|nind ki) \\w+", "coins?", "batter(?:y|ies)", "magnets?", "pins?", "needles?", "buttons?", "beads?", "nails?", "glass pieces?", "mandu bill?alu"),
  "ఫినాయిల్", "ఫెనాయిల్", "యాసిడ్", "కిరోసిన్", "నాణెం", "బ్యాటరీ", "నిద్ర మాత్ర", "फिनाइल", "फिनायल", "एसिड", "सिक्का", "बैटरी", "नींद की गोल"
);

const SNAKE = any(word("snak\\w*", "cobra", "viper", "scorpi\\w*", "pa+mu\\w*", "sa+np\\w*", "saa+p", "sa+mp", "bich+h?u\\w*"), "పాము", "తేలు కు", "సాంప్", "सांप", "साँप", "सर्प", "बिच्छू");
const ANIMAL = any(word("dogs?", "pupp(?:y|ies)", "monkeys?", "cats?", "rats?", "pigs?", "animals?", "kuk+a\\w*", "koth?i", "pil+i", "kut+[ae]\\w*", "bandar", "bil+i"), "కుక్క", "కోతి", "పిల్లి", "कुत्ते", "कुत्ता", "बंदर", "बिल्ली");
const BIT = any(word("bit(?:e|es|ten|ing|ed)?", "scratch\\w*", "attack\\w*", "kar[iu]+ch\\w*", "ka+t\\w*"), "కరిచ", "కరచ", "కాటు", "काट");

const ROUTINE = any(
  word("prices?", "costs?", "fees?", "charges?", "rates?", "how much", "reports?", "vac+in\\w*", "injections?", "physio\\w*", "rehab\\w*", "therapy", "exercis\\w*", "follow ?-?up", "check ?-?ups?", "x ?-?ray\\w*", "scan\\w*", "certificates?", "insurance", "entha", "enta", "kitn\\w*", "ti+ka"),
  "ధర", "ఫీజు", "ఖర్చు", "ఎంత", "రిపోర్ట్", "వ్యాక్సిన్", "టీకా", "ఇంజెక్షన్", "ఫిజియో", "फीस", "कितन", "रिपोर्ट", "टीका", "वैक्सीन", "इंजेक्शन", "फिजियो"
);
const ROUTINE_OR_APPOINTMENT = any(ROUTINE, word("ap+oint?ment\\w*"), "అపాయింట్", "अपॉइंट", "अपॉइन्ट");

const EMERGENCIES = [
  // Said outright
  word("emerg(?!ing)\\w*", "ambul[ae]?n\\w*", "atyavasar\\w*", "icu", "critical", "(?:very|too|cha+la|ba+ga|bah[ou]t) seri\\w*", "serious (?:condition|problem|ga|hai|undi)", "(?<!hair )dying(?! (?:my )?hair)", "going to die", "save (?:him|her|me(?! an? )|my (?:father|mother|dad|mom|son|daughter|husband|wife|baby|child|brother|sister|life))",
    "cha(?:ni|chi)po\\w*", "ka+pa+d(?:andi|u)", "bacha+ ?(?:o|v|lo|lijiye)", "mar (?:rah|ja|gay)\\w*"),
  "అత్యవసర", "ఎమర్జెన్సీ", "అంబులెన్స్", "చనిపో", "చచ్చిపో", "కాపాడండి", "ప్రాణాపాయ", "సీరియస్", "सीरियस", "आपात", "इमरजेंसी", "इमर्जेंसी", "एम्बुलेंस", "एंबुलेंस", "मर रह", "मर जा", "बचाओ", "बचा लो",
  // Heart and chest
  near(CHEST, HEART_TROUBLE), word("chest ?pa?ia?n\\w*", "gun+d[ei]\\s*pot+u\\w*", "gun+d[ei]\\w*no+p+\\w*", "cardiac arrest", "palpitat\\w*", "cold sweat\\w*"),
  near(word("he?art ?(?:beat\\w*|rate)", "pulse"), word("fast", "slow", "stop+ed", "no", "not", "irregular", "very high")),
  // Breathing. "Bad breath" is a dentist's everyday work.
  word("breathl\\w*", "breathing(?!\\s*(?:exercis|test))", "breathe", "breth\\w*", "brea?thng", "gasp\\w*", "suf+ocat\\w*", "chok(?:e|ed|es|ing)", "asth?ma attack", "wheez\\w*"),
  "(?<!\\b(?:bad|mouth|smelly|foul|morning|smell in|smell in my|smell from)\\s)\\bbreath\\b(?!\\s*(?:is\\s+)?(?:smel|bad|stink|odou?r|fresh|not fresh))",
  near(word("oxygen", "spo2"), word("low", "less", "drop\\w*", "down", "fall\\w*", "takkuva", "kam", "[5-8]\\d")),
  word("oo?p+ir\\w*(?!\\s*th?it)", "u+p+ir\\w*(?!\\s*th?it)", "ooper\\w*", "sh?[vw]a+s(?!th)[aeiu]*\\w*", "dam+u", "a+ya+sam\\w*", "sa+n+s(?:e|ei?n|o|on|ei|i)?", "saa+s (?:nah|na |nhi|le|phool|ful|ruk)\\w*", "dam+ gh?[ou]+t\\w*"),
  "ఊపిర(?!ి\\s*తిత్తు)", "ఉపిరి", "శ్వాస", "స్వాస", "ఆయాసం", "బ్రీతింగ్", "सांस", "साँस", "सास नह", "श्वास", "दम घु",
  // Not conscious, fits, stroke
  word("un ?con[cs]\\w*", "not (?:conscious|in senses)", "(?:lost|losing|loss of|no) consc\\w*", "pass(?:ed|ing) out", "black(?:ed|ing)? ?out", "faint\\w*(?!\\s*(?:line|pink|mark|scar|spot))", "collaps\\w*", "coma", "unresponsive", "no (?:response|pulse)",
    `${NOT} (?:respond|wak|get up|open (?:his|her|the)? ?eyes|opening (?:his|her|the)? ?eyes)\\w*`,
    "sph?(?:r[uo]*|ur)h\\w*\\s*(?:l[ei]|tap|ko+l|po)\\w*", "sph?(?:r[uo]*|ur)h\\w*(?:led|lek|tap|kol|kol+|po)\\w*", "pad+ip[ou]\\w*", "spandin?ch\\w*", "be+y?ho+sh?\\w*", "ho+sh (?:nah|me|kho|ud)\\w*", "chak+ar kha ?k\\w*"),
  "స్పృహ", "పడిపోయ", "స్పందించ", "కోమా", "बेहोश", "होश नह", "होश में नह",
  word("se[iy]z[ue]?re?s?", "si?e?i?zures?", "convuls\\w*", "epilep\\w* attack", "froth\\w*", "foam(?:ing)?", "jha+g", "nurug\\w*", "jh?atke", "panic attack", "body (?:is )?(?:shaking|jerking|stiff)", "m(?:oo|u|uu|o)rch+h?a\\w*", "mirgi", "fit (?:vac|came|aay|attack)\\w*"),
  // "Monday fits me" and "the cap fits well" are not a seizure.
  "(?<!\\b(?:day|morning|evening|afternoon|night|time|slot|tomorrow|today|week|that|it|which|what|[ap]m|cap|crown|dentures?|braces?|aligners?|bridge|retainer)\\s)\\bfits\\b(?!\\s*(?:me|us|well|perfect|in|into|better|properly|nicely|your|my))",
  "మూర్ఛ", "నురుగ", "झाग", "ఫిట్స్", "मूर्छ", "मूर्च्छ", "मिर्गी", "दौरा पड", "दौरे पड", "फिट्स",
  unless(ROUTINE, any(word("stroke"), "స్ట్రోక్", "स्ट्रोक")), word("(?:heat|sun|brain) ?stroke"),
  unless(ROUTINE_OR_APPOINTMENT, any(word("paral[yi]\\w*", "paraly?i?s\\w*", "paksh\\w* ?[vw]a+\\w*", "lak[vw]a+\\w*"), "పక్షవాత", "పెరాలసిస్", "लकवा", "लकवे")),
  near(LIMB_OR_SIDE, NOT_WORKING), near(word("sides?"), word("weak\\w*", "numb\\w*")), near(PERSON, word(`${NOT} (?:mov|cry|kick|breath)\\w*`, "no movements?", "movements? (?:less|stop\\w*|not)", "kada?la\\w*(?:ledu|le)")), word("less (?:\\w+ )?movements?", "hil nah?i\\w*", "kada?la\\w* ?le\\w*", "levatl\\w*", "le(?:va|cha)[dt]\\w* le\\w*"), "కదలడం లే", "కదలట్లే", "కదలలే", "हिल नह",
  near(word("mouth", "face", "mo+th?i", "mu+h", "munh"), word("droop\\w*", "crooked", "twist\\w*", "bent", "vank\\w*", "te+dh?[ai]")), "మూతి వంక", "मुंह टेढ",
  word(`${NOT} (?:able to )?(?:speak|talk)`, "slur\\w*", "ma+tla+d\\w*(?:le|ledu|leka\\w*)", "ma+ta (?:ra\\w* le|pad)\\w*", "bol nah?i\\w*"), "మాట్లాడలే", "మాట్లాడట్లే", "మాట పడిపో", "बोल नह",
  near(word("sudden\\w*"), word("weak\\w*", "numb\\w*", "blind\\w*", "vision", "see", "seeing", "sight", "dizz\\w*", "giddi\\w*", "confus\\w*", "not (?:speak|talk)\\w*")), near(word("speech"), word("not clear", "unclear", "lost", "gone")), word("lost (?:\\w+ )?(?:vision|sight|eyesight)"),
  // Bleeding
  word("ble+a?d\\w*", "blood ?loss", "h(?:a)?emor+h?ag\\w*"), near(BLOOD, FLOWING), "రక్తస్రావ", "బ్లీడింగ్", "रक्तस्राव", "ब्लीडिंग",
  // Injuries and falls. "Hair fall" and "my crown fell off" are everyday.
  near(HEAD, INJURY), near(word("sir", "sar", "head"), word("chot\\w*", "phat ga\\w*", "phoot\\w*")), near(word("neck", "spine", "eye", "serious", "severe", "major", "bad", "badly"), word("injur\\w*")),
  near(word("eye"), word("pok\\w*", "pierc\\w*")), "కంటికి దెబ్బ", "आंख में चोट",
  near(word("cuts?", "wounds?", "gash"), word("deep\\w*", "wrist", "vein", "knife", "bad(?:ly)?")), word("cut (?:my |his |her |the )?(?:finger|hand|leg|foot|arm|wrist|vein)\\w*", "(?:finger|hand|leg|foot|arm|wrist|toe)s? (?:got |is |was |has been )?(?:cut|chopped|crushed)", "amputat\\w*", "stab+ed", "gun ?shot", "knife", "teg(?:indi|ipo\\w*)", "kat ga\\w*"),
  "తెగిం", "తెగిపో", "कट ग",
  "(?<!\\b(?:hair|tooth|teeth|cap|crown|filling|bridge|braces?|bracket|denture|implant|veneer|piece|wire|lens|glass(?:es)?|specs|plaster|bandage|clip|baal|da+n?t|pannu|juttu)\\s(?:\\w+\\s){0,2})\\b(?:fall\\s+(?:down|from|off)|(?:fell|fallen)\\s+(?:down|from|off|on|in|into|over|unconscious))\\b",
  "(?<!\\b(?:baal|da+n?t|cap|filling)\\s(?:\\w+\\s){0,2})\\bgir (?:ga|pad|par)\\w*", "(?<!(?:बाल|दांत|दाँत)\\s)गिर (?:ग|पड)", "(?<!\\bdis[ck] (?:is |has )?)\\bslipped\\b(?!\\s+dis[ck])",
  unless(ROUTINE, any(word("ac+ident\\w*", "crash\\w*"), "యాక్సిడెంట్", "ఆక్సిడెంట్", "ప్రమాద", "एक्सीडेंट", "दुर्घटना")), near(word("car", "bus", "bike", "auto", "truck", "lorry", "train", "vehicle"), word("hit", "skid+\\w*", "ran over", "run over")),
  unless(ROUTINE_OR_APPOINTMENT, any(word("fract\\w*", "dislocat\\w*", "bones? (?:is |got )?bro\\w*", "bro(?:ke|ken) (?:\\w+ )?(?:bone|leg|arm|hand|finger|wrist|ankle|hip)", "(?:leg|arm|hand|wrist|ankle|hip) (?:is |got )?broken", "(?:had+i|ha+th|pair|ungli|kala+i) t(?:oo|u+)t\\w*", "(?:ka+l+u|chey+i|emuka) virig\\w*"),
    "ఫ్రాక్చర్", "ఎముక విరి", "కాలు విరి", "చేయి విరి", "हड्डी टूट", "फ्रैक्चर")),
  // Burns, shocks, drowning, chemicals. "Burning in my eyes" is everyday.
  word("burnt", "burned", "burns?(?! (?:mark|scar)) (?:from|by|with|injur)\\w*", "(?:severe|bad|fire|hot|oil|steam|acid) burns?", "caught fire", "nip+u\\w*", "aag (?:se|lag)\\w*", "ka+lip[ou]\\w*", "kaa+lindi", "jal ga\\w*", "drown\\w*", "electrocut\\w*", "(?:electric\\w*|current) (?:shock|sha+k|touch\\w*|pass\\w*)", "shock (?:from|by) (?:current|wire|switch|socket)"),
  near(word("hot (?:water|oil|milk|tea|coffee|sambar|dal)", "boiling \\w+", "acid", "chemical(?! peel)", "phen[yi]+l", "bleach", "cement", "toilet cleaner"), word("fell", "fallen", "spil+\\w*", "pour\\w*", "splash\\w*", "threw", "thrown")),
  near("(?<!\\b(?:uric|folic|hyaluronic|salicylic|glycolic|amino|lactic|azelaic|kojic|tranexamic)\\s)\\b(?:acid|chemical(?! peel)|cement|sanitis?z?er|harpic|lizol|dettol|surf|detergent|toilet cleaner|glue|fevi\\w*|bleach|phen[yi]+l)\\b", word("in (?:\\w+ )?eyes?", "eyes? (?:lo|mein|me)")),
  near(any(word("ved[ie] (?:ne+l+u|nu+ne)\\w*", "garam (?:pa+ni|tel)"), "వేడి నీ", "వేడి నూనె", "गरम पानी", "गरम तेल"), any(word("pad\\w*", "gir\\w*"), "పడ", "गिर")),
  "కాలిపో", "కరెంట్ షాక్", "మునిగిపో", "నీళ్లలో పడ", "जल ग", "करंट लग", "डूब",
  // Poison, too many tablets, swallowed things, choking
  word("poison\\w*", "over ?dos\\w*", "swallowed", "visham\\w*", "[zj][ea]+h[ae]r", "purugul?a? ?ma+nd\\w*", "el(?:u|i)ka\\w* ?ma+nd\\w*", "minge\\w*", "mingin\\w*", "nig[ae]l (?:li|ga)\\w*"), near(SWALLOWED, NOT_FOOD),
  near(SWALLOWED, word("too many", "(?:full|whole|entire) (?:strip|bottle|sheet)", "strip of", "\\d{2,} (?:tablet|pill|capsule)s?", "all (?:the |his |her |my )?(?:tablet|pill|medicine)s?")), near(word("tablets?", "goliya+n?"), word("ekkuva", "[zj]ya+da+")), word("too many (?:tablet|pill|medicine|capsule)s?"),
  "విషం", "పురుగుల మందు", "మింగేస", "మింగాడు", "మింగింది", "[ज\u095b]\u093c?हर", "निगल ल", "निगल ग",
  near(word("stuck", "struck"), word("throat", "nose", "windpipe", "gale", "gon+th?u\\w*")),
  // Bites and allergy
  SNAKE, word("th?e+lu kut+\\w*", "wasp\\w*", "bees? (?:sting|stung|bit)\\w*", "stung"), unless(ROUTINE_OR_APPOINTMENT, near(ANIMAL, BIT)),
  near(THROAT_FACE, SWOLLEN), word("severe allerg\\w*", "allergic reaction", "allergy attack", "anaphyl\\w*"),
  // Pregnancy and babies
  word("labou?r (?:pains?|started)", "in labou?r", "pa+ni ki th?[ae]i?li", "water(?:s| bag)? (?:has |is |just |got )?(?:broke|broken|burst|leaked)", "contractions?", "miscarriage", "delivery (?:started|now)", "um+a ?ne+ru\\w*"), "ఉమ్మనీరు", "पानी की थैली",
  near(any(word("delivery", "labou?r", "purudu", "puriti", "prasav\\w*", "ka+npu"), "డెలివరీ", "పురిటి", "ప్రసవ", "కాన్పు", "डिलीवरी", "प्रसव"), PAIN),
  near(word("pregnan\\w*", "garbh\\w*"), any(word("spotting", "leak\\w*", "fell", "fits", "(?:stomach|abdom\\w*|severe|lower) pain"), "కడుపు నొప్ప", "पेट दर्द")),
  near(word("blue"), word("turn\\w*", "went", "gone", "going", "becom\\w*", "became", "lips?", "face", "baby")), word("ne+la\\w* (?:ga )?ma+r\\w*", "ne+l[ai] (?:pad|ho|par)\\w*"), "నీలం", "नीला पड", "नीला हो", "नीली पड",
  near(word("fever", "temperature", "jwaram", "bukhar"), word("10[4-7]", "newborn", "new born")),
  // Sugar, pressure, severe pain, vomiting that does not stop
  near(any(word("sugar(?! (?:diet|food|free|test|check|patient))", "glucose"), "షుగర్", "शुगर"), any(word("(?:very |too |so )?low(?! (?:diet|food))", "drop\\w*", "down", "fell", "very high", "too high", "takkuva\\w*", "th?ag+ipo\\w*", "kam ho\\w*", "sweat\\w*", "[4-9]\\d\\d"), "తగ్గిపో", "పడిపో", "తక్కువ", "कम हो", "लो हो")), word("hypogly\\w*"),
  near(word("bp", "blood pressure"), word("very high", "too high", "very low", "too low", "shoot\\w*", "1[89]\\d", "2\\d\\d")),
  near(SEVERE, `(?:${near(STOMACH, PAIN)})`), `${STOMACH}${GAP}${SEVERE}${GAP}${PAIN}`, `${PAIN}${GAP}${SEVERE}${GAP}${STOMACH}`, near(word("sever\\w*", "worst", "unbearable", "sudden\\w*"), word("head ?ache\\w*", "stomach ?ache\\w*", "head pain")),
  near(any(word("vom\\w*", "va+nth?[iu]\\w*", "ulti\\w*"), "వాంతు", "उल्टी"), any(word("not stop\\w*", "non ?-?stop", "continuous\\w*", "a+gatl?\\w*", "a+gada\\w* le\\w*", "ruk nah?i\\w*"), "ఆగడం లే", "ఆగట్లే", "रुक नह")),
  // Self-harm
  word("suicid\\w*", "sucid\\w*", "suside", "kill (?:my|him|her)self", "end (?:my|his|her) life", "want to die", "do ?n['’]?t want to live", "self ?-?harm", "hang(?:ed|ing)? (?:my|him|her)self", "marna cha+h\\w*", "a+tma ?hat\\w*"),
  "ఆత్మహత్య", "సూసైడ్", "आत्महत्या", "मरना चाह", "सुसाइड",
];

export const MEDICAL_EMERGENCY_PATTERN = new RegExp(EMERGENCIES.join("|"), "iu");
