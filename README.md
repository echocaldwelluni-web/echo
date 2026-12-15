# Echo

**A personal assistant that makes phone calls for you.**
CS 450 Capstone, Caldwell University. Anish Pandey, Dikshya Giri, Shreeya Khanal, Laura Fermin.

Tell Echo what you need in plain language. It finds the right businesses, works out what to ask, phones them one at a time or all at once, and brings back what each one said. It can also call anyone you name: a landlord, a venue, an office, a friend's shop. Nothing is dialed until you approve it.

---

## Contents

1. [What Echo does](#what-echo-does)
2. [How a call is run](#how-a-call-is-run)
3. [Quick start](#quick-start)
4. [Configuration](#configuration)
5. [Architecture](#architecture)
6. [API reference](#api-reference)
7. [Database](#database)
8. [Deployment](#deployment)
9. [Demo mode](#demo-mode)
10. [Troubleshooting](#troubleshooting)
11. [Project layout](#project-layout)

---

## What Echo does

### Chat and research

- **Ask anything.** Every message is routed first. A general question gets a normal assistant answer, with an opinion when you ask for one. A request that needs businesses ("a dentist that takes Delta Dental", "three moving quotes") triggers a lookup. Nothing is searched unless the request needs it.
- **Business lookup** through the Apify Google Maps scraper: name, phone, address, rating, review count, website, opening hours, price level and description. Google Places and Claude web search are available as alternative providers.
- **Live progress.** Replies stream in, with status lines such as "Looking for plumbers in Austin…" and "Found 5 places".
- **Details panel** listing every place found, with ratings and open-now, each linking to its website or Maps listing, plus a full table view.
- **Website reading on request.** Ask what a business's website says and Echo fetches just that page and answers from it. It never reads sites unasked.
- **Chat sessions** in a sidebar, with create, rename, delete, auto-titling, voice input, and a ten-question limit per chat.
- **Location** is requested at login and used only when a request names no place.

### Three ways to call

| Way | Start from | Who gets called |
| --- | --- | --- |
| **Agent mode** | A chat with places found | The businesses you tick, plus any numbers you add by hand |
| **Quick call** | A rough note with a phone number in it | That one number |
| **Manual calls** | Up to five numbers with names | All of them at once, same brief |

In every case Echo writes the call brief for you. From a chat it reads the conversation. From a note it expands the note. The brief always has the same shape: the main question, the situation details the other side needs, follow-up questions one at a time each with a fallback, what counts as success, push-back lines when your note suggests resistance, and what to confirm at the end. You can edit it, rewrite it, or start over before anything is dialed.

### Agent mode in detail

- Opens instantly because the brief is prepared in the background after each reply.
- Gated behind a saved card. Billing is checked only when you open Agent mode, never automatically.
- "Who to call" shows Echo's picks, select all, a note per contact, inline phone editing, adding a number to a listing that has none, and manually added contacts.
- **Test on my phone** places the same call to you first so you hear exactly what the business will hear.
- **Live transcripts** for every call, labelled by business name, with per-call hang up and **Hang up all**.
- **Summary** of what each place said, streamed back into the chat once the calls finish. Past calls stay on the session.

### Accounts and settings

- Sign in with Google (account chooser every time) or email and password.
- Onboarding form for name, phone, date of birth and address.
- Settings: profile, theme (light, dark, system), card on file with edit and remove, location.
- Cookie consent banner. Chats and calls are private to your account.

---

## How a call is run

Every call goes out with the same conversation wrapper around the brief, designed to work with a real, busy person on the other end:

1. **Right person first.** "Hi, is this Downtown Smiles?" Then it waits. Wrong number or department: apologise, ask who the right person is, thank them.
2. **Honest introduction.** "My name is Echo, I'm an assistant calling on behalf of Alex." It never pretends to be you or to be human, and says it is an AI if asked.
3. **Main question first.** One plain sentence saying what is needed, before any background.
4. **One question at a time.** Ask, stop, wait. Short turns. Acknowledge before moving on, repeating their words when confirming.
5. **Make yes easy.** Reason before an unusual ask. Two options rather than an open question.
6. **Graceful no.** One fallback per ask. Ask once what would make it possible, then accept the answer. Never argue.
7. **Confirmation discipline.** Numbers, dates, prices and names are read back. It gets the name of who it spoke to and asks for a confirmation by text or email.
8. **Your details, carefully.** It carries your full name, email and phone for bookings and callbacks, shares them only when needed, and says them slowly in groups.
9. **Time.** Calls end automatically after five minutes. Main question first, nice-to-haves dropped if time is short, then a proper close.
10. **Voicemail.** A message under twenty seconds with who, for whom, why, and a callback number.

The brief writer is told to think past your words to the outcome you would call "done", and it is forbidden from inventing figures, dates or preferences you did not give.

---

## Quick start

Requirements: Node 20+, Python 3.12+, and accounts for Supabase, Anthropic, Apify, Bland AI and Stripe (test mode is fine).

```bash
git clone https://github.com/echocaldwelluni-web/echo.git
cd echo
npm run dev
```

The first run creates `backend/.venv`, installs Python and Node dependencies, and copies `backend/.env.example` to `backend/.env`. Fill in the keys (see [Configuration](#configuration)), then run `npm run dev` again.

| Service | URL |
| --- | --- |
| Frontend (Vite) | http://localhost:5173 |
| Backend (FastAPI) | http://localhost:8000 |
| API docs | http://localhost:8000/docs |
| Health check | http://localhost:8000/api/v1/health |

The Vite dev server proxies `/api` to the backend. Other scripts:

```bash
npm run build   # production build of the frontend into frontend/dist
npm run start   # backend only, serving the built frontend
```

### Supabase setup

1. Create a project and run the SQL in `database_setup.md`.
2. Authentication > Providers > Google: enable it and add your Google OAuth client id and secret.
3. Authentication > URL Configuration: Site URL `http://localhost:5173`, Redirect URLs `http://localhost:5173/auth/callback` (add your deployed callback URL too).
4. Copy the project URL, anon key and service-role key into `backend/.env`.

Free Supabase projects pause after a week without activity. A paused project shows up as sign-in returning an HTML error page. Restore it from the dashboard.

---

## Configuration

All settings live in `backend/.env`. The example file documents each one.

| Variable | Purpose |
| --- | --- |
| `SUPABASE_URL`, `SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY` | Auth and database |
| `SIGNUP_REQUIRES_EMAIL_CONFIRMATION` | `false` signs new email accounts in immediately |
| `ANTHROPIC_API_KEY` | Claude, for chat, routing and call briefs |
| `ANTHROPIC_MODEL` | Chat and brief model (default `claude-sonnet-4-6`) |
| `ANTHROPIC_FAST_MODEL` | Small model for routing and parsing (default `claude-haiku-4-5-20251001`) |
| `RESEARCH_PROVIDER` | `apify` (default), `places`, or `claude` |
| `APIFY_TOKEN` | Google Maps scraping |
| `GOOGLE_PLACES_API_KEY` | Only for `RESEARCH_PROVIDER=places` |
| `ANTHROPIC_RESEARCH_MODEL`, `ANTHROPIC_RESEARCH_EFFORT` | Only for `RESEARCH_PROVIDER=claude` |
| `BLAND_API_KEY`, `BLAND_VOICE` | Outbound calling |
| `BLAND_MAX_CALL_MINUTES` | Hard cap per call (default 5) |
| `STRIPE_SECRET_KEY`, `STRIPE_PUBLISHABLE_KEY` | Card on file (use test keys in development) |
| `FRONTEND_URL`, `PUBLIC_API_URL` | CORS and the OAuth redirect |
| `FRONTEND_PATH` | Where the backend finds the built frontend |

---

## Architecture

```
Browser (React + Vite)
   │  /api/v1/…  (JSON + server-sent events)
   ▼
FastAPI backend
   ├── Supabase        auth (Google, email) + Postgres
   ├── Anthropic       chat replies, message routing, call briefs, summaries
   ├── Apify           Google Maps scraping (Google Places / Claude optional)
   ├── Bland AI        outbound voice calls, live transcripts
   └── Stripe          card on file (SetupIntent, no charges)
```

**Request flow for a chat message** (`session_service.stream_message`):

1. Save the user message. Classify it with the fast model: does it need a business search, and does it ask about a specific business's website?
2. If a search is needed and a place or coordinates are known, run the lookup, save the places on the session, and emit `status` and `places` events. If no place is known, Echo asks where to look.
3. If a website was asked about, fetch that page directly and keep the text on the session for later questions.
4. Stream the reply from Claude with the places (and any pages read) as cached context. Without places, a general-assistant prompt is used.
5. Save the reply and refresh the call brief in a background thread so Agent mode opens instantly.

**Request flow for Agent mode** (`agent_service`):

1. `GET /agent` returns the stored brief and the callable businesses.
2. `POST /agent/initiate` wraps the brief with the conversation rules in `call_task.py`, adds the client's name, email and phone, and places every call concurrently through Bland with the exact opener as the first sentence. Each call is logged in `calls`.
3. The frontend polls `GET /agent/call/{id}` for status and transcript. `POST /agent/stop-calls` hangs up. `POST /agent/summarize-calls` streams a summary.

Quick call and Manual calls use the same wrapper and the same brief writer, without a session.

---

## API reference

All routes are under `/api/v1` and, except health and auth, require `Authorization: Bearer <supabase access token>`. Interactive docs are at `/docs` when the backend is running.

| Method | Path | Purpose |
| --- | --- | --- |
| GET | `/health` | Liveness |
| GET | `/auth/google` | Google OAuth URL |
| POST | `/auth/signup`, `/auth/login`, `/auth/refresh`, `/auth/logout` | Email auth |
| POST | `/auth/sync` | Create or update the user row after sign-in |
| GET | `/auth/me` | Current profile |
| GET | `/client/profile` · PUT `/client/onboarding` | Client profile |
| GET | `/billing/status` | Card on file |
| POST | `/billing/setup-intent` · POST `/billing/default` · PATCH `/billing/card` · DELETE `/billing/card` | Card management |
| GET / POST | `/sessions` | List and create chats |
| GET / PATCH / DELETE | `/sessions/{id}` | Read, rename, delete |
| POST | `/sessions/{id}/messages/stream` | Send a message, stream the reply (body: `content`, optional `lat`, `lng`) |
| GET | `/sessions/{id}/agent` | Brief and callable businesses (`?regenerate=true` rewrites) |
| POST | `/sessions/{id}/agent/initiate` | Place the calls |
| POST | `/sessions/{id}/agent/test-call` | Call the user's own phone |
| GET | `/sessions/{id}/agent/call/{call_id}` | Live status and transcript |
| POST | `/sessions/{id}/agent/stop-calls` | Hang up (body: `call_ids`) |
| POST | `/sessions/{id}/agent/summarize-calls` | Stream a summary of the calls |
| GET | `/sessions/{id}/calls` | Past calls |
| POST | `/quick-call/plan` | Rough note to call brief |
| POST | `/quick-call/resolve` | Extract the number and instructions |
| POST | `/quick-call` · GET `/quick-call/{call_id}` | Place and poll |
| POST | `/manual-call` · GET `/manual-call/{call_id}` · POST `/manual-call/summarize` | Manual batch |

Streamed endpoints send server-sent events. Event types: `status` (progress text), `places` (a search finished), `delta` (reply text), `limit`, `error`, `done`.

---

## Database

Six tables in Supabase Postgres, defined in `database_setup.md`:

| Table | Holds |
| --- | --- |
| `users` | Auth identity (email, provider id) linked to a client |
| `clients` | Profile: name, phone, address, Stripe customer id |
| `sessions` | A chat: history, places found (`scraped_maps`), pages read, call brief (`scripts`) |
| `calls` | Every call placed: contact, number, Bland call id, status, timing |
| `transactions` | Stripe references per call (reserved for pay-as-you-go) |
| `admins` | Staff accounts (reserved) |

The backend uses the service-role key, so row ownership is enforced in the service layer: every session and call lookup is scoped to the signed-in client.

---

## Deployment

The repo ships a multi-stage `Dockerfile` (build the frontend, then a Python image that serves both the API and the static site) and a `render.yaml` blueprint for Render.

**Render, Docker blueprint.** New > Blueprint, point at the repo, then set the secret variables listed in `render.yaml` in the Environment tab. Health check is `/api/v1/health`.

**Render, free Python web service** (no card required):

- Build command: `cd frontend && npm ci && npm run build && cd ../backend && pip install -r requirements.txt`
- Start command: `cd backend && uvicorn app.main:app --host 0.0.0.0 --port $PORT`
- Environment: `PYTHON_VERSION=3.12.10`, `FRONTEND_PATH=../frontend`, plus the keys from `.env.example`. Set `FRONTEND_URL` and `PUBLIC_API_URL` to the Render URL.

After deploying, add `https://<your-app>.onrender.com/auth/callback` to the Supabase redirect URLs, keeping the localhost entry so local development still signs in.

---

## Demo mode

The login page has **Continue in demo mode** (development builds only). It runs the whole app against an in-browser mock: searches, replies, Agent mode, quick and manual calls, live transcripts, hang up, billing. Nothing reaches a real backend. Use **Exit demo** in the banner to return to sign-in.

---

## Troubleshooting

| Symptom | Likely cause |
| --- | --- |
| "Continue with Google" shows an HTML error page | The Supabase project is paused. Restore it from the dashboard. |
| Sign-in redirects to the deployed site from localhost | Add `http://localhost:5173/auth/callback` to Supabase redirect URLs. |
| Asked for a card every time | Check `backend/.env` has Stripe test keys. The status check recovers a missing customer id from Stripe automatically. |
| "Apify isn't configured" | Set `APIFY_TOKEN`, or switch `RESEARCH_PROVIDER`. |
| No businesses found | Name a place in the request, or allow location when prompted. |
| Calls fail to start | Check `BLAND_API_KEY`, and that the number has at least seven digits. |
| Backend changes not picked up | The dev server reloads on save. If a new package was added, restart `npm run dev`. |

---

## Project layout

```
echo/
├── dev.sh, package.json        one-command dev launcher
├── Dockerfile, render.yaml     deployment
├── database_setup.md           SQL for the six tables
├── backend/
│   ├── .env.example            every setting, documented
│   ├── requirements.txt
│   └── app/
│       ├── main.py             FastAPI app, CORS, static serving
│       ├── core/config.py      settings
│       ├── api/v1/endpoints/   auth, billing, client, session, quickcall, manualcall, search, scrape, health
│       ├── services/
│       │   ├── session_service.py    message routing, search on demand, streaming replies
│       │   ├── assistant_service.py  prompts: chat, routing, call briefs, summaries
│       │   ├── agent_service.py      placing, polling, stopping and summarising calls
│       │   ├── call_task.py          the conversation wrapper every call uses
│       │   ├── scrape_service.py     business lookup providers
│       │   ├── stripe_service.py     card on file
│       │   └── auth_service.py       Google and email sign-in
│       ├── integrations/       apify_client, bland_client, google_places, claude_research, website_reader
│       ├── repositories/       Supabase table access
│       └── schemas/            Pydantic models
└── frontend/
    └── src/
        ├── pages/              Landing, Login, AuthCallback, Dashboard
        ├── components/
        │   ├── chat/           sidebar, messages, composer, details panel, business table
        │   ├── agent/          AgentModal, CallsDashboard, QuickCallModal, ManualCallModal, PaymentModal
        │   ├── settings/, onboarding/, landing/
        ├── context/            AuthContext, ChatContext
        ├── api/                typed client per endpoint group, plus the demo mock server
        ├── styles/             tokens, chat, agent, landing (light and dark)
        └── theme.js
```
