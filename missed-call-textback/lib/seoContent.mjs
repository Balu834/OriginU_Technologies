/**
 * Search landing pages: one page per thing a business owner might type
 * into Google, each answering it in plain words.
 *
 * Every statement here has to stay true of the product. The sources:
 * the homepage (lib/landing.mjs), the conversation wording
 * (templates.json), the business types (lib/verticals.mjs), the safety
 * checks (lib/emergency.mjs, lib/medicalEmergency.mjs) and the phone setup page (lib/settingsViews.mjs,
 * which is where "iPhones cannot do this" comes from). Change one of those
 * and this file changes in the same commit.
 *
 * Prices and limits are never typed here. These tokens are filled in from
 * lib/billing.mjs when the page is drawn:
 *   {FIRST_PERIOD}  "your first month"
 *   {FREE_LEADS}    leads included free
 *   {PRO_PRICE}     the Pro price, per month
 *   {PRO_LEADS}     Pro leads a month
 *
 * No imports, on purpose: the homepage footer and the sitemap read the
 * page list from here, and the page renderer imports the homepage styles.
 */

/** The public address. Canonical links and the sitemap use it, whatever host served the request. */
export const SITE_URL = "https://missedcall.originutech.in";

const FAQ_COST = [
  "How much does MissedCall cost?",
  "It's free for {FIRST_PERIOD}, for up to {FREE_LEADS} leads, with no credit card. After that, Pro is {PRO_PRICE} and covers up to {PRO_LEADS} leads a month. If you don't upgrade, new missed calls simply stop getting a WhatsApp reply; your leads and dashboard stay.",
];

const FAQ_WHATSAPP_FEE = [
  "Does WhatsApp charge anything?",
  "Yes. WhatsApp charges businesses a small fee per message. Meta bills it to your own WhatsApp Business account, so during setup you add a payment card there. It is separate from MissedCall's own price.",
];

const FAQ_OWN_NUMBER = [
  "Does the message come from my own number?",
  "Yes. Messages go out from your WhatsApp Business number, not ours. We can connect it for you, or you can do it yourself by signing in with Meta and choosing your number.",
];

const FAQ_PHONE = [
  "What phone do I need?",
  "Your business calls need to ring on an Android phone. A small automation app on that phone tells MissedCall each time a call is missed; setting it up takes about 10 minutes, and we can do it with you. iPhones can't report missed calls this way.",
];

const FAQ_REPEAT = [
  "What if the same person calls three times?",
  "They get one WhatsApp message, not three. Repeat calls from the same number within a short window don't trigger another message, so nobody gets spammed.",
];

const FAQ_CLINIC_BOOKING = [
  "Does MissedCall book the visit?",
  "No. It asks which day suits the patient and passes that to you. The patient is told that the visit is confirmed only after your call, so your own diary stays in charge.",
];

const FAQ_CLINIC_MESSAGES = [
  "Will my patients get advertising messages?",
  "No. MissedCall writes only to people who just called you. It never sends cold or bulk messages, and callers' messages are not sold or used for advertising. You can delete a lead and its conversation from your dashboard at any time.",
];

export const SEO_PAGES = [
  {
    path: "/missed-call-whatsapp-auto-reply",
    nav: "WhatsApp auto reply for missed calls",
    title: "WhatsApp Auto Reply for Missed Calls | MissedCall",
    description: "Send every caller you miss an automatic WhatsApp from your own business number, collect what they need, and get alerted to call back. Free for {FIRST_PERIOD}.",
    h1: "WhatsApp auto reply for missed calls",
    lede: "When you can't pick up, MissedCall sends the caller a WhatsApp message from your own business number within seconds. They tell you what they need, and you call back with the details in hand.",
    sections: [
      {
        h2: "Why the WhatsApp Business away message isn't enough",
        paras: [
          "The WhatsApp Business app can send a greeting or an away message, but only when someone messages you first. A customer who calls and gets no answer hasn't messaged you, so they never see it. Many of them just call the next business on their list.",
          "MissedCall starts the conversation for you. The missed call itself is what sends the message.",
        ],
      },
      {
        h2: "What the caller gets",
        list: [
          "A WhatsApp message from your business number a few seconds after the missed call.",
          "A few short questions, one at a time: what they need, their area, their name and how soon they need you.",
          "A thank-you that tells them you'll be in touch, so they know they've been heard.",
        ],
      },
      {
        h2: "What you get",
        list: [
          "A WhatsApp alert as soon as the lead is ready.",
          "A dashboard on your phone with every lead, the full conversation, and buttons to call or WhatsApp the customer in one tap.",
          "Statuses to keep track: New, Contacted, In progress, Completed or Lost.",
        ],
      },
      {
        h2: "What it will never say",
        paras: [
          "The auto reply only collects details. It never quotes prices, diagnoses problems or promises appointment times, so nothing is said in your name that you haven't agreed to.",
        ],
      },
    ],
    faqs: [FAQ_OWN_NUMBER, FAQ_PHONE, FAQ_REPEAT, FAQ_WHATSAPP_FEE, FAQ_COST],
  },
  {
    path: "/missed-call-text-back",
    nav: "Missed call text back, on WhatsApp",
    title: "Missed Call Text Back on WhatsApp | MissedCall",
    description: "Missed call text back for Indian businesses: callers you miss get a WhatsApp from your number, not an SMS, and you get a lead with their need and area.",
    h1: "Missed call text back, on WhatsApp",
    lede: "Missed call text back means anyone whose call you miss hears from you straight away. MissedCall sends that message on WhatsApp instead of SMS, so customers can reply in the app they already use.",
    sections: [
      {
        h2: "How it works",
        steps: [
          ["Missed call", "A customer rings your business number and you can't pick up."],
          ["Instant WhatsApp reply", "Within seconds they get a WhatsApp message from your own business number."],
          ["Customer shares details", "They reply with the problem, their area, their name and how urgent it is."],
          ["You get alerted", "A WhatsApp alert reaches you as soon as the lead is ready."],
          ["You call back", "One tap to call or WhatsApp them, before they choose someone else."],
        ],
      },
      {
        h2: "Why WhatsApp instead of SMS",
        paras: [
          "A text message can only say \"sorry we missed you\". On WhatsApp the customer can answer, and MissedCall asks the follow-up questions for you, so by the time you call back you already know the job, the area and the name.",
          "The whole conversation is saved with the lead, so you can see exactly what the customer said.",
        ],
      },
      {
        h2: "Who uses missed call text back",
        paras: [
          "Local businesses that get customer calls while their hands are busy: plumbers, electricians, AC technicians, pest control, cleaning services, appliance repair, salons, makeup artists and event businesses.",
        ],
      },
    ],
    faqs: [FAQ_REPEAT, FAQ_OWN_NUMBER, FAQ_PHONE, FAQ_WHATSAPP_FEE, FAQ_COST],
  },
  {
    path: "/for/clinics",
    nav: "For clinics and dentists",
    title: "WhatsApp Reply for Missed Calls at Clinics | MissedCall",
    description: "For dentists, doctors and labs: a patient whose call you miss gets a WhatsApp from your clinic's number, asking the need and the day. Free for {FIRST_PERIOD}.",
    h1: "Missed call WhatsApp reply for clinics and dentists",
    lede: "The front desk is with a patient and the phone rings out. Within seconds MissedCall sends that caller a WhatsApp from your clinic's own number, asks what they need and which day suits them, and alerts you.",
    sections: [
      {
        h2: "What the patient is asked",
        chat: [
          ["sys", "Missed call"],
          ["out", "Sorry we missed your call — this is Sample Dental Clinic. Reply here with what you need and your area, and Anitha will call you straight back."],
          ["in", "Teeth cleaning"],
          ["out", "Okay, noted. Which day suits you for a visit? If it is an emergency, please call 108 now."],
          ["in", "Saturday"],
          ["out", "Thanks. May I have your name?"],
          ["in", "Ravi"],
          ["out", "Thanks Ravi! We have your message and will call you back. Your visit is confirmed only after that call."],
        ],
        paras: [
          "That is the whole chat. You get the need, the day, the name and the number in one WhatsApp alert, so the front desk can call back and fix the visit.",
        ],
      },
      {
        h2: "It asks. Your clinic decides",
        paras: [
          "MissedCall gives no medical advice, names no illness and quotes no fee. It never confirms a visit. That stays with you, on the call.",
        ],
      },
      {
        h2: "If it could be an emergency",
        paras: [
          "If a message has words that can mean a medical emergency, in English, Telugu or Hindi, the patient is told to call 108 or go to the nearest hospital now, and your clinic is alerted at once.",
          "This is a simple check of words. It can miss a message, so it never replaces your own emergency number.",
        ],
      },
      {
        h2: "We set it up with you",
        paras: [
          "You don't have to do it alone. We go through it with you on a WhatsApp chat, and you try it with a missed call of your own. The same chat stays open for your questions.",
        ],
      },
      {
        h2: "Built for",
        list: ["Dental clinics", "Doctors and polyclinics", "Skin clinics", "Eye clinics", "Physiotherapists", "Labs and diagnostic centres"],
      },
    ],
    faqs: [FAQ_CLINIC_BOOKING, FAQ_CLINIC_MESSAGES, FAQ_OWN_NUMBER, FAQ_PHONE, FAQ_REPEAT, FAQ_WHATSAPP_FEE, FAQ_COST],
  },
  {
    path: "/for/clinics/setup",
    nav: "Setup for clinics, step by step",
    title: "MissedCall Setup for Clinics: Steps, Time and Cost",
    description: "What happens after your clinic says yes: what to keep ready, the four setup steps with real screens, the cost, and what MissedCall does not do.",
    h1: "What happens after your clinic says\u00a0yes",
    lede: "You pick a time. We set up MissedCall with you on a WhatsApp chat in 15 to 20 minutes, one step at a time. Then you test it with a missed call of your own.",
    chatFirst: "Ask for a setup time on WhatsApp",
    sections: [
      {
        h2: "Keep these five things ready",
        steps: [
          ["The Android phone that gets your clinic's calls", "It has to stay switched on, with internet. An iPhone cannot report missed calls."],
          ["WhatsApp Business on your clinic's number", "You keep the app, your chats and your number. Update the app first. The normal WhatsApp app cannot be connected this way."],
          ["A second WhatsApp number for the alerts", "Yours, or your manager's. Each new enquiry arrives there. It must be a different number from the one patients call."],
          ["Your Facebook login", "Meta owns WhatsApp and asks for it. Type the password only on Meta's own page. No Facebook? Tell us first. We explain what is possible and what changes on your phone."],
          ["A payment method for Meta, such as a card", "WhatsApp charges a small fee for each message. You pay it to Meta, not to us. Type the card number only on Meta's own page."],
        ],
      },
      {
        h2: "The setup, step by step",
        blocks: [
          ["p", "These are the real screens, filled in for a sample clinic. We write to you on the chat and you do one step at a time. If a screen looks different, send us a screenshot."],
          ["note", "Your passwords and your card number stay with you.", "We never ask for them on the chat. Please do not send them to us."],
          ["step", "1", "Your clinic's details", "about 2 minutes", [
            ["p", "Sign in and fill in the clinic's name, the phone that patients call and the number for the alerts. Write “Dental clinic”, “Skin clinic” or what you are under Industry. Then patients are asked which day suits them."],
            ["image", "step-1-your-clinic.png", 780, 1329, "MissedCall screen Your business, filled in for a sample dental clinic", "A sample clinic. The numbers are hidden."],
          ]],
          ["step", "2", "Your WhatsApp", "about 5 minutes", [
            ["p", "Log in with Facebook, then scan the QR code with your WhatsApp Business app. Or press “Set it up for me” and we connect the number for you. Before that, we tell you what changes on your phone."],
            ["p", "add your payment method at Meta. Without it, your callers get no message.", "Do not skip this:"],
            ["image", "step-2-whatsapp.png", 690, 644, "MissedCall screen for connecting WhatsApp, with the button Set it up for me", "You choose how and when we help."],
          ]],
          ["step", "3", "Your Android phone", "about 10 minutes", [
            ["p", "A small app, MacroDroid, tells MissedCall that a call was missed. First you create a key on this page. Then you install the app from the Play Store and paste a few lines into it. Use the Copy buttons, do not type. At the end, switch off battery optimisation for the app. This is a phone setting that puts apps to sleep."],
            ["image", "step-3-phone.png", 720, 994, "MissedCall screen Phone setup, with the button Create key and the steps for the Android phone", "This is the longest step. We stay in the chat."],
          ]],
          ["step", "4", "Your own test call", "at the end", [
            ["p", "Call the clinic from another phone and let it ring until it stops. The WhatsApp should come within a few seconds. Do not test with the phone that gets the alerts: calls from your own number are ignored."],
            ["p", "Meta first checks the text of your message. Usually this takes minutes, sometimes up to a day. The test works after that.", "This can take longer:"],
          ]],
        ],
      },
      {
        h2: "What you get after a missed call",
        blocks: [
          ["p", "The caller gets a WhatsApp from your clinic's number and answers a few short questions. You get the need, the day, the name and the number. Then you call back."],
          ["image", "your-first-enquiry.png", 740, 916, "An enquiry in MissedCall: Ravi, teeth cleaning, Saturday, with the buttons Call and WhatsApp", "A sample enquiry. We do not ask patients again for their area, so it can say “Not given”."],
          ["link", "/for/clinics", "See the questions that patients get, word for word"],
        ],
      },
      {
        h2: "What it costs",
        blocks: [
          ["table", [
            ["First month", "Free", "Up to {FREE_LEADS} leads. No card needed for MissedCall. A lead is a caller who has answered the questions."],
            ["After that", "{PRO_PRICE}", "Up to {PRO_LEADS} leads a month. Only if you want to go on."],
            ["Help with the setup", "Free", "On WhatsApp chat."],
            ["WhatsApp's own fee", "Small, per message", "You pay it to Meta, also in the first month."],
          ]],
          ["p", "After {FREE_LEADS} leads, or when the free month ends, new missed calls get no WhatsApp until you take the paid plan. MissedCall charges nothing by itself. Your enquiries stay in your account."],
        ],
      },
      {
        h2: "What MissedCall does not do",
        list: [
          "It does not book the visit. The patient is told that the visit is confirmed only after your call.",
          "It gives no medical advice and names no fee.",
          "It does not pick up the call. It writes to the person after the call was missed.",
          "It does not see calls that ring only on an iPhone or a landline.",
          "It does not write to people who did not call you. The same caller gets no second message within 10 minutes.",
        ],
      },
      {
        h2: "If the test call brings no WhatsApp",
        blocks: [
          ["p", "Check these four things first. We go through them with you on the same chat."],
          ["list", [
            ["Payment method.", "Is one added at Meta?"],
            ["Meta's check.", "Is the message text approved yet?"],
            ["The phone.", "Is it on, with internet, and is battery optimisation off for MacroDroid?"],
            ["The test phone.", "Did you call from a phone that is not your alert number, and not twice within 10 minutes?"],
          ]],
        ],
      },
    ],
    faqs: [
      ["Will I lose my WhatsApp chats?", "Not if you scan the QR code with your WhatsApp Business app. Your chats, your contacts and your number stay as they are. If we connect the number for you in another way, we first tell you what changes on your phone."],
      ["Why does a 6-digit code come to my phone?", "Only if we connect the number for you: WhatsApp then sends a code to check that the number is yours. Share it only in our setup chat, at the moment we ask for it. Never give it to anyone who calls you."],
      ["What does the small app on the phone see?", "It is called MacroDroid and comes from the Play Store. Android asks you to allow call logs and phone state, so that it can notice a missed call. It sends MissedCall the number of the person whose call you missed."],
      ["How do I start?", "Write to us on WhatsApp and say which time suits you, today or tomorrow. A real person answers. The hours are at the top of this page."],
    ],
  },
  {
    path: "/for/home-services",
    nav: "For plumbers, electricians and AC technicians",
    title: "Missed Call WhatsApp Reply for Home Services | MissedCall",
    description: "For plumbers, electricians and AC technicians: every call you miss on a job gets a WhatsApp reply asking the problem, area and name. Free for {FIRST_PERIOD}.",
    h1: "Missed call WhatsApp reply for plumbers, electricians and AC technicians",
    lede: "You can't answer the phone from under a sink, up a ladder or on the road between jobs. MissedCall replies to the caller on WhatsApp and collects the job details while you work.",
    sections: [
      {
        h2: "What the customer is asked",
        chat: [
          ["sys", "Missed call"],
          ["out", "Sorry we missed your call — this is City Electricals. Reply here with what you need and your area, and Ravi will call you straight back."],
          ["in", "AC not cooling"],
          ["out", "Sure. What area are you located in?"],
          ["in", "Kukatpally"],
          ["out", "Thanks. May I have your name?"],
        ],
        paras: [
          "Then it asks whether they need someone today or another day is fine, and tells them you'll be in touch. You get the problem, the area, the name and the urgency in one alert.",
        ],
      },
      {
        h2: "Urgent jobs come first",
        paras: [
          "If the customer mentions sparking, burning, smoke, a shock or a leak, MissedCall alerts you straight away and sends them basic safety advice: switch off at the mains if it's safe to reach, and don't touch anything else. It never tries to diagnose the fault.",
        ],
      },
      {
        h2: "Built for",
        list: ["Plumbers", "Electricians", "AC technicians", "Appliance repair", "Pest control", "Cleaning services"],
      },
    ],
    faqs: [FAQ_PHONE, FAQ_OWN_NUMBER, FAQ_REPEAT, FAQ_WHATSAPP_FEE, FAQ_COST],
  },
  {
    path: "/for/makeup-and-events",
    nav: "For makeup artists, salons and event businesses",
    title: "Missed Call WhatsApp Reply for Makeup & Events | MissedCall",
    description: "For makeup artists, salons, photographers and caterers: missed callers get a WhatsApp asking the occasion, the date and the venue. Free for {FIRST_PERIOD}.",
    h1: "Missed call WhatsApp reply for makeup artists, salons and event businesses",
    lede: "When you're with a bride or at a venue, the phone has to wait. MissedCall replies to the caller on WhatsApp and asks about their occasion, so you call back knowing the date and the place.",
    sections: [
      {
        h2: "What the customer is asked",
        chat: [
          ["sys", "Missed call"],
          ["out", "Sorry we missed your call — this is Bloom Makeup Studio. Reply here with what you need and your area, and Priya will call you straight back."],
          ["in", "Bridal makeup for my sister's wedding"],
          ["out", "Lovely. What's the date of the event?"],
          ["in", "14 February"],
          ["out", "And where is it? The area or venue is fine."],
        ],
        paras: [
          "Then it asks their name and tells them you'll call to talk it through. Your alert has the occasion, the date, the venue and the name.",
        ],
      },
      {
        h2: "Built for",
        list: ["Makeup artists and bridal studios", "Salons and beauty parlours", "Mehendi artists", "Photographers and videographers", "Caterers", "Decorators and event planners"],
      },
      {
        h2: "Busy season, busy phone",
        paras: [
          "In wedding season the calls come in while you're busiest. Every missed caller still hears from you within seconds, and you can go through all the enquiries on your phone between bookings.",
        ],
      },
    ],
    faqs: [FAQ_OWN_NUMBER, FAQ_PHONE, FAQ_REPEAT, FAQ_WHATSAPP_FEE, FAQ_COST],
  },
];
