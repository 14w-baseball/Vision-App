# 14th Ward Youth Baseball — Board Visioning & Strategy Workshop

A live, collaborative web app for running the board's visioning and 2027 strategic planning
workshop. Board members join from their phones; the facilitator drives three exercises and
three Gemini-powered synthesis steps on a shared screen.

1. **Exercise 1:** 3 words per Vision & Mission pillar → AI theme clusters plus a private facilitator lens
2. **Exercise 2:** Start / Stop / Reimagine idea cards with voting → AI-generated priority candidates
3. **Exercise 3:** each member's top-2 priority vote with a rationale → AI 2027 Strategic Action Plan

Stack: React + Vite + Tailwind front end, an Express + WebSocket server, SQLite for storage,
and `@google/genai` on the server.

## Run locally

Prerequisite: Node.js 22.18+ (runs the `.ts` server directly).

```bash
npm install
cp .env.example .env.local   # then set GEMINI_API_KEY (and optionally FACILITATOR_PASSCODE)
npm run dev                  # http://localhost:3000
```

## Configuration

| Variable | Purpose |
| --- | --- |
| `GEMINI_API_KEY` | Required for the three AI synthesis steps. |
| `FACILITATOR_PASSCODE` | Facilitator passcode. If unset, the first person to open the app can claim one. **Set it before sharing the link.** |
| `SESSION_SECRET` | Signs session tokens (32+ random chars). Keeps everyone signed in across server restarts. |
| `DATA_DIR` | Where the SQLite database lives (default `./data`). Point it at persistent storage when hosted. |
| `PORT` | Listen port (default `3000`). |
| `GCS_BACKUP_BUCKET` | Google Cloud Storage bucket for automatic backups. On Cloud Run it defaults to `14w-vision-bucket` (AI Studio rewrites env vars on publish); set `off` to disable. Every change is saved there, and an empty server restores from it on start-up. The Cloud Run service account needs **Storage Object Admin** on the bucket. |

## Deploying (Cloud Run / AI Studio)

All workshop state lives in one SQLite file inside a single server process, so:

- **Run exactly one instance**: set max instances to `1`. Multiple instances would each have
  their own database and members would see different boards.
- **Keep it warm during the workshop**: set min instances to `1` so the instance isn't
  recycled mid-session.
- **Persist the data**: set `GCS_BACKUP_BUCKET` (simplest: the app saves to and restores from the bucket
  itself), or mount a volume and set `DATA_DIR`. Without either, the container's disk is wiped whenever the
  instance restarts.
- **Set `SESSION_SECRET` and `FACILITATOR_PASSCODE`** as secrets.

Build and start in production:

```bash
npm run build
npm start
```
