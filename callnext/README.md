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

## Connecting a customer

1. They sign up. Their dashboard shows example calls and an Account ID.
2. Set up their agent on Sarvam.
3. On their deployment or campaign, set the webhook with
   `metadata: { "workspace_id": "<their Account ID>" }`.
4. Their next call appears on their dashboard, and the examples disappear.

## Where things are

- `routes/` one file per group of pages; `routes/router.mjs` lists every address
- `lib/calls.mjs` the signature check, what is kept from a call, the totals
- `lib/accounts.mjs`, `lib/auth.mjs` accounts, passwords, sessions
- `lib/store.mjs` (local file) and `lib/store.redis.mjs` (production): same functions
- `lib/*Views.mjs`, `lib/appShell.mjs` the pages; `lib/landingPage.mjs` the home page
- `api/` the two Vercel functions; `server.mjs` the local server
