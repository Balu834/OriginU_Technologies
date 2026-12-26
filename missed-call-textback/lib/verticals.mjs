/**
 * What kind of business this is decides what the conversation asks.
 *
 * The product started with electricians, so the default ("services") asks
 * for the problem, area, name and how soon, and watches for safety signals
 * (sparking, burning, leaks). A wedding makeup artist or caterer needs the
 * occasion and the event date instead, and has no use for a "switch off at
 * the mains" message, so those businesses get the "events" set. A clinic's
 * patient is asked what they need, which day suits them and their name, and
 * a possible medical emergency gets the 108 line instead of the electrical
 * one ("clinic").
 *
 * The type is read from the business's own industry text, so businesses
 * created before this existed are classified without a migration.
 */

import { MEDICAL_EMERGENCY_PATTERN } from "./emergency.mjs";

const EVENTS_RE =
  /\b(wedding|weddings|event|events|makeup|make-up|make up|bridal|bride|mehendi|mehndi|henna|photo|photography|photographer|photographers|video|videography|catering|caterer|caterers|decor|decoration|decorator|planner|planners|planning|dj|venue|banquet|beauty|salon|parlou?r)\b/i;

const CLINIC_RE =
  /\b(clinics?|polyclinics?|hospitals?|nursing homes?|doctors?|physicians?|surgeons?|dental|dentists?|dentistry|orthodontists?|physio(?:therap(?:y|ists?))?|skin|dermatolog(?:y|ists?)|eye|ophthalmolog(?:y|ists?)|ent|ortho(?:pa?edics?)?|pa?ediatric(?:s|ians?)?|gyna?ecolog(?:y|ists?)|cardiolog(?:y|ists?)|psychiatr(?:y|ists?)|psycholog(?:y|ists?)|diagnostics?|labs?|laborator(?:y|ies)|patholog(?:y|ists?)|scan(?:ning)? cent(?:re|er)s?|ayurved(?:a|ic)|hom(?:o?eo)(?:path(?:y|ic))?|unani|fertility|ivf|health ?care)\b/i;

// Repair shops like to call themselves a "mobile clinic" or "laptop doctor",
// and a vet's customer is not the patient. They keep the default questions.
const NOT_CLINIC_RE =
  /\b(vets?|veterinar(?:y|ians?)|pets?|animals?|dogs?|cats?|repairs?|repairing|mobiles?|phones?|laptops?|computers?|cars?|bikes?|autos?|automobiles?|vehicles?|ac|tv|watch|watches|shoes?|appliances?|electrical|electronics|plumbing)\b/i;

export const VERTICALS = {
  services: {
    fieldOrder: ["problem", "area", "name", "urgency"],
    questionKeys: { problem: "ask_problem", area: "ask_area", name: "ask_name", urgency: "ask_urgency" },
    templatesKey: "_conversation",
    emergencyChecks: true,
  },
  events: {
    fieldOrder: ["problem", "date", "area", "name"],
    questionKeys: { problem: "ask_problem", date: "ask_date", area: "ask_area", name: "ask_name" },
    templatesKey: "_conversation_events",
    emergencyChecks: false,
  },
  clinic: {
    // No area: the patient comes to the clinic. The day is kept in `urgency`,
    // the lead's "customer's own words about timing" field.
    fieldOrder: ["problem", "urgency", "name"],
    // Nobody who wrote "chest pain" is asked which day suits them.
    emergencyFieldOrder: ["problem", "name"],
    questionKeys: { problem: "ask_problem", urgency: "ask_day", name: "ask_name" },
    templatesKey: "_conversation_clinic",
    emergencyChecks: true,
    emergencyPattern: MEDICAL_EMERGENCY_PATTERN,
    patients: true,
  },
};

export function verticalFor(context) {
  const industry = String(context?.industry ?? "");
  const clinic = CLINIC_RE.test(industry) && !NOT_CLINIC_RE.test(industry);
  // "Skin care and beauty salon" and "Photo lab" stay events; a "Beauty
  // clinic" calls itself a clinic, so it is one.
  if (EVENTS_RE.test(industry)) return clinic && /\bclinics?\b/i.test(industry) ? "clinic" : "events";
  return clinic ? "clinic" : "services";
}

export function verticalConfig(context) {
  return VERTICALS[verticalFor(context)];
}
