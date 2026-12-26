/**
 * Same emergency signals the voice agent (../voice-agent/assistant.json)
 * treats as urgent, kept in one place so the two products can't drift.
 * Safety takes priority over lead qualification: on a hit, we never
 * diagnose or suggest a fix — only basic safety guidance.
 */
export const EMERGENCY_PATTERN =
  /burn|smoke|smoking|spark|shock|fire|live wire|naked wire|water|leak|flood|no power|power gone|short circuit|shortcircuit/i;

/**
 * What a clinic's patient might write in a medical emergency. A match is not
 * a judgement: the patient gets one fixed line (call 108 or go to a
 * hospital) and the clinic is alerted at once. A word list will miss some
 * messages, so nothing may rely on it having caught an emergency.
 */
export const MEDICAL_EMERGENCY_PATTERN =
  /\b(?:emergency|heart (?:attack|pain)|chest (?:is )?(?:pain|paining|tight|tightness)|pain in (?:the |my |his |her )?chest|breathing|breathless|breathe|short(?:ness)? of breath|chok(?:ing|ed)|unconscious|not (?:conscious|responding|waking)|faint(?:ed|ing)?|collapsed|stroke|seizures?|convulsions?|(?:having|has|had|got|getting) fits|bleeding|accident|poison(?:ed|ing)?|overdose|snake ?bite|electric shock|burnt|labou?r pains?|suicid(?:e|al)|kill myself|end my life)\b/i;

export function isEmergency(text, pattern = EMERGENCY_PATTERN) {
  return typeof text === "string" && pattern.test(text);
}
