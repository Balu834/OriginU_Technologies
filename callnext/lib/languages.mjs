/**
 * The languages the AI can hold a call in: the ones its voice and its call
 * platform support. Eleven Indian languages and English. Everything on the
 * site that names or counts languages reads this list, so a page cannot
 * promise a language that is not here.
 *
 * `hello` is the greeting word in the strip under the home page's hero.
 * `opening` is the first line of a made-up call in that language; it always
 * means OPENING_IN_ENGLISH. `where` is where the language is mainly spoken.
 */
export const SAMPLE_BUSINESS = "City Dental Clinic";

export const OPENING_IN_ENGLISH = `Hello! I am calling from ${SAMPLE_BUSINESS}. Do you have two minutes to talk?`;

export const CALL_LANGUAGES = [
  { slug: "telugu", code: "te", name: "Telugu", native: "తెలుగు", hello: "నమస్తే", where: "Telangana and Andhra Pradesh",
    opening: `నమస్తే! ${SAMPLE_BUSINESS} నుంచి కాల్ చేస్తున్నాను. రెండు నిమిషాలు మాట్లాడగలరా?` },
  { slug: "hindi", code: "hi", name: "Hindi", native: "हिन्दी", hello: "नमस्ते", where: "Delhi, Uttar Pradesh, Madhya Pradesh, Rajasthan, Bihar and much of north and central India",
    opening: `नमस्ते! मैं ${SAMPLE_BUSINESS} से बोल रही हूँ। क्या आप दो मिनट बात कर सकते हैं?` },
  { slug: "english", code: "en", name: "English", native: "English", hello: "Hello", where: "",
    opening: OPENING_IN_ENGLISH },
  { slug: "tamil", code: "ta", name: "Tamil", native: "தமிழ்", hello: "வணக்கம்", where: "Tamil Nadu and Puducherry",
    opening: `வணக்கம்! நான் ${SAMPLE_BUSINESS}-ல இருந்து பேசுறேன். ரெண்டு நிமிஷம் பேச முடியுமா?` },
  { slug: "kannada", code: "kn", name: "Kannada", native: "ಕನ್ನಡ", hello: "ನಮಸ್ಕಾರ", where: "Karnataka",
    opening: `ನಮಸ್ಕಾರ! ನಾನು ${SAMPLE_BUSINESS} ಕಡೆಯಿಂದ ಕಾಲ್ ಮಾಡ್ತಿದ್ದೀನಿ. ಎರಡು ನಿಮಿಷ ಮಾತಾಡಬಹುದಾ?` },
  { slug: "malayalam", code: "ml", name: "Malayalam", native: "മലയാളം", hello: "നമസ്കാരം", where: "Kerala",
    opening: `നമസ്കാരം! ഞാൻ ${SAMPLE_BUSINESS}-ൽ നിന്നാണ് വിളിക്കുന്നത്. രണ്ട് മിനിറ്റ് സംസാരിക്കാൻ സമയമുണ്ടോ?` },
  { slug: "marathi", code: "mr", name: "Marathi", native: "मराठी", hello: "नमस्कार", where: "Maharashtra",
    opening: `नमस्कार! मी ${SAMPLE_BUSINESS} मधून बोलतेय. दोन मिनिटं बोलू शकता का?` },
  { slug: "bengali", code: "bn", name: "Bengali", native: "বাংলা", hello: "নমস্কার", where: "West Bengal and Tripura",
    opening: `নমস্কার! আমি ${SAMPLE_BUSINESS} থেকে বলছি। এখন কি দু'মিনিট কথা বলা যাবে?` },
  { slug: "gujarati", code: "gu", name: "Gujarati", native: "ગુજરાતી", hello: "નમસ્તે", where: "Gujarat",
    opening: `નમસ્તે! હું ${SAMPLE_BUSINESS} માંથી બોલું છું. શું અત્યારે બે મિનિટ વાત થઈ શકે?` },
  { slug: "punjabi", code: "pa", name: "Punjabi", native: "ਪੰਜਾਬੀ", hello: "ਸਤਿ ਸ੍ਰੀ ਅਕਾਲ", where: "Punjab",
    opening: `ਸਤਿ ਸ੍ਰੀ ਅਕਾਲ! ਮੈਂ ${SAMPLE_BUSINESS} ਤੋਂ ਬੋਲ ਰਹੀ ਹਾਂ। ਕੀ ਤੁਸੀਂ ਦੋ ਮਿੰਟ ਗੱਲ ਕਰ ਸਕਦੇ ਹੋ?` },
  { slug: "odia", code: "or", name: "Odia", native: "ଓଡ଼ିଆ", hello: "ନମସ୍କାର", where: "Odisha",
    opening: `ନମସ୍କାର! ମୁଁ ${SAMPLE_BUSINESS} ରୁ କହୁଛି। ଆପଣଙ୍କ ସହ ଦୁଇ ମିନିଟ୍ କଥା ହେବା ପାଇଁ ଏବେ ସମୟ ଅଛି କି?` },
  { slug: "assamese", code: "as", name: "Assamese", native: "অসমীয়া", hello: "নমস্কাৰ", where: "Assam",
    opening: `নমস্কাৰ! মই ${SAMPLE_BUSINESS}-ৰ পৰা কথা পাতি আছোঁ। এতিয়া দুমিনিট কথা পাতিব পাৰিবনে?` },
];

/** The Indian languages: every one but English. Each has a page of its own. */
export const INDIAN_LANGUAGES = CALL_LANGUAGES.filter((l) => l.code !== "en");

/** "Telugu, Hindi, Tamil ... and English": every language by name, English last. */
export const ALL_LANGUAGE_NAMES = `${INDIAN_LANGUAGES.map((l) => l.name).join(", ")} and English`;

/** The short ways to say it. The counts come from the list, so they cannot drift from it. */
export const LANGUAGES_COUNT = `${INDIAN_LANGUAGES.length} Indian languages`;
export const LANGUAGES_SHORT = `${LANGUAGES_COUNT} and English`;
export const LANGUAGES = `Telugu, Hindi, English and ${CALL_LANGUAGES.length - 3} more Indian languages`;

export const languagePath = (lang) => `/ai-calling-agent-in-${lang.slug}`;
