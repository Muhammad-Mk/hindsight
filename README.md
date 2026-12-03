# Hindsight

Before you build a startup, see who died trying it, who won, and how you can do better.

Type a startup idea. Hindsight uses **Keenable** Search to find companies that tried it and shut down, and companies that succeeded. **Keenable Time Machine** shows the dead companies' websites and prices from before they closed. **Claude** writes a sourced report: why they died, why they won, and your playbook. The teaser is free. **CREEM** checkout unlocks the full report, and the CREEM webhook unlocks it live.

Built at the Arctic Express Hackathon (3 Dec 2026).

## Run it

```bash
cp .env.example .env.local   # fill in the keys
docker compose up            # http://localhost:3000
```

CREEM webhooks need a public URL. For local development run `cloudflared tunnel --url http://localhost:3000`, then register `<tunnel>/api/webhooks/creem` in CREEM.

Production image:

```bash
docker build -t hindsight .
docker run --env-file .env.local -p 3000:3000 -v hindsight-data:/app/data hindsight
```

## Deploy (Verda CPU instance)

The live app runs on a Verda CPU instance (4 vCPU, 16 GB, FIN-01) with Docker and Caddy, which serves HTTPS automatically.

First time on a fresh Ubuntu server: install Docker, open ports 22/80/443, clone this repo to `/opt/hindsight`, put the keys in `.env.local` and `DOMAIN=<hostname>` in `.env`, then:

```bash
docker compose -f compose.prod.yaml up -d --build
```

Ship an update:

```bash
ssh root@<server> 'cd /opt/hindsight && git pull && docker compose -f compose.prod.yaml up -d --build'
```

Reports and Pro passes live in the `data` Docker volume, so they survive rebuilds.

## How it works

| File | Purpose |
|---|---|
| `lib/keenable.ts` | Search, Fetch and Time Machine calls |
| `lib/report.ts` | Pipeline: search, pick companies, snapshots, Claude report |
| `lib/creem.ts` | Checkout and webhook signature check |
| `lib/store.ts` | Reports stored as JSON files in `data/` |
| `app/api/*` | Create report, read report (teaser until paid), checkout, CREEM webhook |
| `app/page.tsx`, `app/report/[id]/page.tsx` | UI |

Stack: Next.js, TypeScript, Tailwind, Anthropic SDK, Docker.
