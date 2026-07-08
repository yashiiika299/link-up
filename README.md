# Link-Up — Video Conferencing Platform (Zoom Clone)

A full-stack video conferencing web application that replicates Zoom's design,
user experience, and core meeting workflows: instant meetings, joining by
Meeting ID or invite link, scheduling, a personal meeting room, live video
meetings with screen sharing, in-meeting chat, cloud recording, and host
controls — plus Login/Signup with Google.

## Live Demo

- **App (frontend):** https://link-up-orpin.vercel.app
- **API (backend):** https://linkup-api-2pfj.onrender.com — health check at
  `/api/health`, interactive docs at `/docs`

> Sign in with Google or email to reach the dashboard. The backend runs on
> Render's free tier, which sleeps after ~15 min of inactivity, so the first
> request after an idle period can take ~30–50s to wake up (and reseeds the
> sample data).

## Tech Stack

| Layer      | Technology |
|------------|------------|
| Frontend   | Next.js 14 (App Router, SPA), TypeScript, Tailwind CSS, Radix UI |
| Backend    | Python, FastAPI, SQLAlchemy, Pydantic |
| Database   | SQLite (custom schema, see below) |
| Video/RTC  | Stream Video SDK (media layer only — all meeting data lives in SQLite) |
| Auth       | Clerk (Google + email login), synced into the SQLite users table |

## Architecture

```
Next.js (localhost:3000) ──REST (X-User-Id)──▶ FastAPI (localhost:8000) ──▶ SQLite
   │        │                                        │
   │        └── Clerk (login/signup, Google)         ├── Stream tokens (HS256 JWT)
   └── WebRTC media ◀── Stream ◀── server REST ──────┘  (mute all / remove / record)
```

- **All meeting workflows go through FastAPI**: creating, validating, joining,
  leaving, ending, listing, personal room, recordings.
- **Stream is only the media transport.** Client tokens are minted by the
  backend; host controls (mute all, mute one, remove participant) and cloud
  recording are executed **server-side** through Stream's REST API, so they
  work for the host regardless of in-call permissions.
- **Auth**: Clerk handles Login/Signup (Google + email). After sign-in the
  account is synced into the `users` table (`POST /api/users/sync`) and every
  API request carries the backend user id (`X-User-Id`) for attribution and
  host verification. Meeting rooms and `/j/<id>` invite links stay public so
  guests can join with just a display name.
- Meeting IDs are Zoom-style unique 10-digit codes; invite links follow
  Zoom's `/j/<meeting-id>` URL shape.
- In-meeting chat rides on Stream **custom events** (real-time, no extra
  infrastructure).

## Setup

### 1. Backend (FastAPI)

```bash
cd backend
python3 -m venv .venv
source .venv/bin/activate        # Windows: .venv\Scripts\activate
pip install -r requirements.txt

cp .env.example .env             # add your Stream API key + secret

python -m app.seed               # creates linkup.db with sample data
uvicorn app.main:app --port 8000
```

Interactive API docs: http://localhost:8000/docs

### 2. Frontend (Next.js)

```bash
npm install
cp .env.example .env.local       # backend URL + Clerk keys
npm run dev
```

Open http://localhost:3000 — you'll be asked to sign in (Google or email).

## Database Schema

```
users                     meetings                      participants
─────                     ────────                      ────────────
id            PK          id             PK             id           PK
clerk_id      UQ nullable code           UQ (10-digit)  meeting_id   FK → meetings
username      UQ          title                         user_id      FK → users (NULL = guest)
full_name                 description                   display_name
email         UQ          type           instant|scheduled|personal
avatar_url                status         waiting|live|ended          role  host|participant
personal_meeting_id UQ    host_id        FK → users     joined_at
created_at                passcode                      left_at
                          scheduled_at / duration_minutes
                          started_at / ended_at / created_at
```

Design notes:
- `code` is the public Zoom-style meeting ID; `id` stays internal.
- `clerk_id` links a row to its Clerk account; the seeded default user has
  none and is used only when requests arrive without a signed-in user.
- `personal_meeting_id` on users models Zoom's PMI — a permanent room that
  reopens after it ends (regular meetings return **410 Gone** when ended).
- `participants` keeps one row per join session (guests join with just a
  display name, so `user_id` is nullable). Each session also gets a unique
  Stream identity (`host-<id>` / `guest-<id>`), which is what host controls
  target.
- Datetimes are stored as naive UTC and serialized with a `Z` suffix so
  browsers render them in the viewer's local timezone.

## API Overview

| Method | Endpoint | Purpose |
|--------|----------|---------|
| POST | `/api/users/sync` | Get/create the SQLite user for a Clerk account |
| GET  | `/api/users/me` | Current user |
| GET  | `/api/users/me/personal-room` | Get/create the personal room |
| POST | `/api/meetings` | Create instant or scheduled meeting |
| GET  | `/api/meetings?filter=upcoming\|previous\|recent\|all` | List my meetings |
| GET  | `/api/meetings/{code}` | Validate/fetch one meeting (404 if absent) |
| PATCH / DELETE | `/api/meetings/{code}` | Edit / delete a meeting |
| POST | `/api/meetings/{code}/join` | Join with a display name (creates participant) |
| POST | `/api/meetings/{code}/leave` | Record a participant leaving |
| POST | `/api/meetings/{code}/end` | Host: end for everyone |
| POST | `/api/meetings/{code}/host/mute-all` | Host: mute all participants |
| POST | `/api/meetings/{code}/host/mute/{stream_user_id}` | Host: mute one participant |
| POST | `/api/meetings/{code}/host/remove/{stream_user_id}` | Host: remove participant |
| POST | `/api/meetings/{code}/recording/start` / `/stop` | Host: cloud recording |
| GET  | `/api/recordings` | My meetings' cloud recordings (play/download URLs) |
| POST | `/api/stream/token` | Mint a Stream video JWT |

## Features

- **Landing dashboard** — Zoom-style home: New Meeting / Join / Schedule /
  Share Screen tiles, live clock card, upcoming + recent meetings, navbar
  with profile & settings.
- **Login/Signup (bonus)** — Clerk with **Continue with Google** and email;
  each account gets its own meetings and personal room. Guests can still
  join meetings via invite link without an account.
- **Instant meetings** — one click creates a meeting and redirects to the room.
- **Join meeting** — by Meeting ID (with or without spaces) or invite link;
  display name before joining; existence validated against the database.
- **Schedule meetings** — topic, description, date & time, duration; stored
  in SQLite; Zoom-format "Copy Invitation".
- **Meeting room** — dark Zoom UI: mute/unmute, start/stop video,
  participants panel, real-time **in-meeting chat** (with unread badge),
  screen share (presenter sees the shared content with a compact floating
  "You are presenting" pill — not a blocking overlay), **cloud recording**
  with REC indicator, speaker/gallery views, meeting-info popover, Leave /
  End for All.
- **Host controls (bonus)** — **Mute All**, mute one participant, **remove
  participant** — executed server-side so they always work; End for All.
- **Recordings page** — real cloud recordings with Play and Download.
- **Personal meeting room** — permanent PMI per user with invite link.
- **Responsive design (bonus)** — mobile navbar sheet, responsive grids.

## Deployment

**Currently deployed:** frontend on **Vercel** → https://link-up-orpin.vercel.app ·
backend on **Render** → https://linkup-api-2pfj.onrender.com. The steps below
reproduce that setup.

### Backend → Render (Docker)

`backend/Dockerfile` and `render.yaml` are included.

1. Push the repo to GitHub and create a **Web Service** on Render pointing at
   `backend/` (Docker runtime — it auto-detects the Dockerfile), or use the
   included `render.yaml` blueprint.
2. Set environment variables: `STREAM_API_KEY`, `STREAM_API_SECRET`,
   `FRONTEND_URL` (your Vercel URL, e.g. `https://link-up-orpin.vercel.app`).
3. SQLite persistence: attach a Render Disk (mount `/data`) and set
   `DATABASE_URL=sqlite:////data/linkup.db`. Without a disk the database
   resets on each deploy (fine for a demo — it reseeds automatically).

### Frontend → Vercel

1. Import the repo in Vercel (root = repository root).
2. Environment variables:
   - `NEXT_PUBLIC_API_URL` = your Render URL (e.g. `https://linkup-api-2pfj.onrender.com`)
   - `NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY`, `CLERK_SECRET_KEY`
   - `NEXT_PUBLIC_CLERK_SIGN_IN_URL=/sign-in`, `NEXT_PUBLIC_CLERK_SIGN_UP_URL=/sign-up`
3. In the Clerk dashboard add your Vercel domain to allowed origins.

Deploy the backend first, then set `NEXT_PUBLIC_API_URL` and deploy the
frontend; finally update `FRONTEND_URL` on Render so CORS and invite links
use the deployed domain.

## Assumptions

- Requests are attributed via an `X-User-Id` header set after Clerk sign-in —
  a deliberate simplification for the assignment (production would verify the
  Clerk JWT server-side). Host-only endpoints verify the acting user is the
  meeting's host.
- Guests joining via invite link only provide a display name (no account).
- A meeting becomes `live` on first join and `ended` when the host ends it;
  ended meetings cannot be re-joined (except the personal room).
- Recordings take a short time to process on Stream's side before appearing
  on the Recordings page.
- The Search box in the navbar is a visual placeholder; the profile menu
  (My Profile, Sign Out) is functional.
