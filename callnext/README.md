# CallNext

The website, sign-in and call dashboard for CallNext, an AI lead caller for
small businesses. Live at https://callnext.originutech.in.

Plain Node, no dependencies, pages built as HTML strings on the server.

| Address | What it is |
| --- | --- |
| `/` | The home page |
| `/signup`, `/login` | Create an account or log in: Google, or email and password |
| `/onboarding` | Business name, owner's name and WhatsApp number, asked once |
| `/dashboard` | The business's calls: totals, last 7 days, how the calls went, the list |
| `/call?id=…` | One call: summary, what the AI noted, the conversation |
| `/leads`, `/lead?id=…` | The business's leads, and one lead: stage, next step, notes, history |
| `/leads/new`, `/leads/import`, `/leads/export.csv` | Add one lead, bring a list in from Excel, take the list out |
| `/leads/form` | The owner's enquiry form: switch it on or off, copy its link |
| `/leads/meta` | Leads from Facebook and Instagram lead ads: connect a Facebook Page, see it, disconnect it |
| `/meta/connect`, `/meta/callback` | To Facebook and back, when the owner connects a Page |
| `/meta/webhook` | Where Meta says "this Page has a new lead" |
| `/enquiry?b=…` | The public enquiry form of one business. Open only while the owner has it on |
| `/team` | Who can log in to the business. The owner makes an invite link or removes a staff login |
| `/join?b=…&k=…` | What an invite link opens: the invited person creates their own login and joins |
| `/alerts` | Switch alerts on or off for the phone or computer in your hand, and send a test alert |
| `/sw.js`, `/manifest.webmanifest` | The service worker that shows an alert, and the file that lets a phone keep the site on its Home Screen |
| `/lang` | The language buttons: the signed-in screens in English, Telugu or Hindi |
| `/pipeline` | The leads by stage. Each card has a "move to" box; a mouse can also drag |
| `/followups` | What is due: overdue, today, new leads nobody has contacted, coming up |
| `/reports` | Counts from the business's own leads and calls |
| `/webhook` | Where the calling platform (Sarvam) delivers each finished call |
| `/privacy`, `/terms` | Plain-language pages. The owner approves their wording |

## Run it on your computer

```
npm start        # http://localhost:3000, data kept in data/db.json
npm test         # all tests
```

Nothing has to be configured to start. Copy `.env.example` to `.env` to switch
features on.

## How calling information reaches the dashboard

1. The AI caller runs on Sarvam. A call ends.
2. Sarvam works out the answers the agent was asked to collect and sends one
   signed message to `POST /webhook`: the number, the times, the answers, and
   the written conversation.
3. We check the signature (`lib/calls.mjs`), read `metadata.workspace_id` to
   see which business the call belongs to, and save it.
4. The owner opens the dashboard and the call is there.

Nothing is fetched later and nothing is guessed. A call made before the webhook
was connected does not appear. Sarvam's message carries no recording, so there
is no audio player.

Every customer's agent should fill three variables, which the dashboard reads
by name: `call_summary`, `interest_level` (interested / call_back /
not_interested) and `do_not_call` (yes / no). Any other variable is listed on
the call's page as a note.

## Going live (once)

1. **Vercel**: new project from this repository with Root Directory `callnext`.
   No build command. Add an Upstash Redis store under Storage; it sets
   `KV_REST_API_URL` and `KV_REST_API_TOKEN` by itself.
2. **Settings**: add the values from `.env.example` under Environment Variables.
3. **Address**: move `callnext.originutech.in` from the old project to this one.
4. **Google sign-in**: in Google Cloud, an OAuth client (Web application) with
   the redirect URI `https://callnext.originutech.in/auth/google/callback`.
   Put its id and secret in the settings. Until then the Google button is hidden.
5. **Sarvam**: create a webhook pointing at
   `https://callnext.originutech.in/webhook`. Sarvam shows the signing secret
   once: save it as `SARVAM_WEBHOOK_SECRET`.
6. **Meta** (leads from Facebook and Instagram lead ads): see "Leads from
   Facebook and Instagram, by themselves" below. Until its settings are there,
   nothing about it shows.

## Connecting a customer

1. They sign up. Their dashboard shows example calls and an Account ID.
2. Set up their agent on Sarvam.
3. On their deployment or campaign, set the webhook with
   `metadata: { "workspace_id": "<their Account ID>" }`.
4. Their next call appears on their dashboard, and the examples disappear.

## Leads

A lead is one person, known by their phone number, inside one business. Leads
come in five ways: added by hand, imported from a pasted sheet or a file, made
by a call, sent in through the business's enquiry form, or from the lead form
on a Facebook or Instagram ad once the owner has connected their Page.

The enquiry form is off until the owner switches it on. Its link carries the
business's id, which is long and random. The public page shows the business's
name and three boxes, and nothing else of theirs. A new number becomes a new
lead with the source "Enquiry form" and today as its enquiry day. A number
that is already a lead keeps its lead, gets the enquiry in its history and a
follow-up for today. One visitor can send 10 enquiries an hour and one
business can take 300 a day; a hidden box catches simple programs. The form
can be shown in English, Telugu or Hindi: the owner picks the language the
link opens in, and the person filling it in can change it.

A leads file downloaded from Meta (Facebook and Instagram lead ads) is picked
on the import page as it comes. The page reads its UTF-16 text; `created_time`
becomes the lead's enquiry day and `platform` with `campaign_name` becomes the
source, for example "Facebook ad: Checkup offer". This is a file the owner
downloads and picks, for leads from before a Page was connected, or for a
business that has not connected one.

When a call arrives at `/webhook` the lead with that number is found or made,
its empty name and need are filled from the call, and the call is written into
its history. An interested call or a call-back request leaves a follow-up for
today. A call never moves a lead that a person has already marked booked, won
or not interested. `do_not_call = yes` marks the lead, and a marked lead has no
Call or WhatsApp button on any page. Calls saved before leads existed are read
onto leads once, the first time a lead page is opened.

The WhatsApp buttons open the owner's own WhatsApp with words typed in. Nothing
is sent by this project, and nothing here starts an outgoing AI call.

Limits: 5,000 leads a business, 2,000 rows an import, 30 open follow-ups a lead.

## Leads from Facebook and Instagram, by themselves

The owner opens `/leads/meta`, presses "Continue with Facebook", ticks their
Page on Facebook's screens and picks it here. From then on Meta calls
`/meta/webhook` for every new lead on that Page's lead ads. We read the lead
with the Page's own access token and add it like an enquiry: source
"Facebook ad: <campaign>" or "Instagram ad: <campaign>", the day Meta gives as
its enquiry day, and the form's own questions kept as words in the need. A
number that is already a lead keeps its lead and gets a follow-up for today.

What is trusted, and what is kept:

- A delivery counts only when its `X-Hub-Signature-256` is the HMAC-SHA256 of
  the raw body with the app secret.
- Meta sends a delivery again when it is not sure we got it. A lead is added
  once: its id is remembered for 7 days. When Facebook cannot be reached we
  answer 503, so Meta sends it again; when Facebook refuses (the owner removed
  our access), the owner's page says so and offers "Connect again".
- A Page's access token never leaves the server and is on no page. It is
  stored sealed (AES-256-GCM, key made from the app secret).
- One Page feeds one business. Only the owner connects or disconnects.
- We ask Facebook for what Meta's documentation lists for hearing about and
  reading a Page's leads (`SCOPES` in `lib/meta.mjs`). The code only
  subscribes the Page to `leadgen` and reads leads. It never posts, messages
  or changes an ad.

Settings (`.env.example`): `META_APP_ID`, `META_APP_SECRET`,
`META_LOGIN_CONFIG_ID` and `META_LEADS_FOR`.

Setting it up at Meta, once:

1. In the Meta app, under Facebook Login for Business, set the redirect URI
   `https://callnext.originutech.in/meta/callback` and create a configuration:
   **User access token**, with the permissions in `SCOPES`. Its id is
   `META_LOGIN_CONFIG_ID`. (People then log in with their own Facebook
   account, so a business needs no Meta business portfolio to connect.)
2. Nothing to do for the webhook. The first time a Page is connected, the
   code asks Meta to send the app's `leadgen` news for Pages to
   `https://callnext.originutech.in/meta/webhook`. Meta checks the address
   with a random word the code made a moment before and keeps for ten
   minutes, so nobody sees or types it. (To set the webhook up by hand in
   Meta's dashboard instead, put the same word in `META_VERIFY_TOKEN`.)
3. Set `META_LEADS_FOR` to the business ids that may connect, separated by
   commas. While the Meta app is in development, only people with a role on
   the app can connect a Page, so keep this to our own business. After Meta
   approves the app for other people's Pages, set it to `all`.

Leads from before a Page was connected do not arrive this way: use the leads
file on the import page.

## Staff logins

The owner makes an invite link on `/team` and sends it to one person. The
link holds the business's id and a random key; it works once, for seven days,
and a new link replaces the one before it. Whoever opens it creates their own
login (or logs in), types their name and joins. A login belongs to one
business, so a login that already has a business cannot join another.

A staff login is never created from an email address alone, because sign-up
does not prove who owns an email.

Staff see and work on all leads, calls and follow-ups, and their notes carry
their name. Only the owner can export the leads, delete a lead, change the
enquiry form, and add or remove people. A removed login is out on its next
click: the business's own record lists its people, and that list is checked
on every request. A business has at most 10 staff logins.

The login cookie is `SameSite=Strict`, so it is not sent when a link is opened
from WhatsApp or email. The invite link's first stop therefore only remembers
the invite in a one-hour cookie and moves on to the same address from inside
the site.

## Alerts

An alert is a pop-up on a phone or computer, sent through the push service
the browser itself uses (Web Push). Each person switches alerts on for their
own device on `/alerts`; the device's push address is kept on the business's
record with that person's id, at most 20 devices a business.

An alert goes out when an enquiry comes in through the form, and when a call
ends with somebody interested or asking for a call back. The push carries no
words: the service worker shows one fixed line and opens Follow-ups when it
is tapped. So nothing about a lead leaves the server.

The server signs each push with its own key pair (VAPID). The pair is made
the first time it is needed and kept in the store under `setting:push-keys`,
so there is no setting to add. Pushes are posted only to the push services of
Chrome, Firefox, Safari and Edge; any other address is refused. A device that
no longer takes pushes is forgotten, and a removed staff login's devices are
dropped. A push that fails never breaks the enquiry or the call behind it.

An iPhone shows alerts only for a site on its Home Screen, which is what
`/manifest.webmanifest` is for.

## The screens in Telugu and Hindi

Every signed-in page has three buttons, English, తెలుగు and हिन्दी, in its
footer, and under the top bar until one is pressed. The choice is a cookie
(`cn_lang`) on that person's own browser, so the owner can read in Telugu
while a staff member reads in Hindi. Nothing about it is saved with the
business. The log-in, sign-up, join and home pages are English.

The English words stay in the pages. `t("Leads")` in `lib/i18n.mjs` looks the
line up in `lib/words.mjs`, which holds the Telugu and the Hindi for each
one. A line that has no entry is shown in English and fails
`test/languages.test.mjs`, so a new line needs its two translations before it
ships.

Only our own words are translated. A name, a note, a source or a follow-up a
person typed, and what the AI wrote about a call, are shown as they are. What
is saved stays English: a lead's history line such as "Moved to Booked" is
stored that way and put into the reader's language when the page is drawn.
The export file keeps its English headings.

## Where things are

- `routes/` one file per group of pages; `routes/router.mjs` lists every address
- `lib/calls.mjs` the signature check, what is kept from a call, the totals
- `lib/leads.mjs` leads, stages, follow-ups, what a call does to a lead, the report numbers
- `lib/leadImport.mjs` reading pasted rows and files; writing the export
- `lib/meta.mjs`, `routes/meta.mjs`, `lib/metaViews.mjs` leads from Facebook and Instagram lead ads
- `lib/accounts.mjs`, `lib/auth.mjs` accounts, passwords, sessions
- `lib/store.mjs` (local file) and `lib/store.redis.mjs` (production): same functions
- `lib/*Views.mjs`, `lib/appShell.mjs` the pages; `lib/landingPage.mjs` the home page
- `lib/i18n.mjs`, `lib/words.mjs` the reader's language, and the Telugu and Hindi words
- `api/` the three Vercel functions; `server.mjs` the local server
