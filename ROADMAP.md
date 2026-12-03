# Hindsight roadmap (Thu 3 Dec, submission 18:00)

Roles: **A** research (Keenable) · **B** report (Claude) · **C** payments (CREEM) · **D** frontend, deploy, demo.
Each phase ends with a **Done when** check. Don't start the next phase's extras until that check passes.

---

## Phase 0: Unblock (11:20 to 12:00), everyone

| # | Step | Who |
|---|---|---|
| 0.1 | Ask Keenable to **switch Time Machine on** for our account (11:30 workshop, their booth, or `support@keenable.ai` / `george@keenable.ai`). Without it, every Time Machine call returns 403. | A |
| 0.2 | Keenable: redeem `ARCTIC27` on the Billing page and create an API key (`keen_…`). | A |
| 0.3 | Claude: create an API key in the Console (Settings → API keys). | B |
| 0.4 | CREEM: redeem `creem.io/arctic-express-26`, switch to **test mode**, create an API key (`creem_test_…`) and a webhook secret. | C |
| 0.5 | CREEM: create two test products, **Hindsight Report** (€9, one-time) and **Hindsight Pro** (€49, monthly). Copy the product IDs. | C |
| 0.6 | Everyone: `git clone`, `cp .env.example .env.local`, paste the keys (shared over Discord DM), then `docker compose up`. | all |
| 0.7 | Add teammates as collaborators on the GitHub repo. | owner |

**Done when:** `http://localhost:3000` opens on every laptop and all keys are in `.env.local`.

---

## Phase 1: Prove the data (11:45 to 12:30), A + B

| # | Step | Who |
|---|---|---|
| 1.1 | Run 5 known dead startups through Time Machine: Quibi, Juicero, Gorillas, Jokr, Buyk. Call `versions` for the snapshot dates, then `fetch` with `as_of`. | A |
| 1.2 | Write down for each one: whether snapshots exist, the years they cover, and whether pricing is visible on the page. | A |
| 1.3 | Meanwhile, run 3 ideas through the app and read the reports: "10-minute grocery delivery", "juice press subscription", "short-form premium streaming". | B |
| 1.4 | **Decision:** at least 3 of 5 have useful snapshots → build **Graveyard**. Fewer → switch to **due-diligence reports on live companies** (same code, change the search queries and the prompt). | team |

**Done when:** the decision is made and 2–3 demo ideas with strong results are chosen.

Test: `curl -X POST localhost:3000/api/report -d '{"idea":"10-minute grocery delivery"}'` returns `{"id": ...}`; then open `/report/<id>`.

---

## Phase 2: Make the core work well (12:30 to 14:00), A + B

| # | Step | Who |
|---|---|---|
| 2.1 | Tune the search queries in `lib/report.ts` until the right dead companies and winners come back. | A |
| 2.2 | Improve the snapshot choice (`pickDate`): the last snapshot that still shows the product and prices, not the "we're closing" page. | A |
| 2.3 | Also fetch the winners' `/pricing` pages, so "pricing then vs now" works. | A |
| 2.4 | Tune the report prompt. Every claim needs a real source link, causes of death must be specific (not "ran out of money"), and the playbook must be concrete. | B |
| 2.5 | Check the teaser split: 1 dead company with its old homepage + 1 winner is free, the rest is locked. | B |
| 2.6 | Track how long a report takes. Aim for under 60 seconds; if it's slower, lower the `effort` on the Claude calls. | B |

**Done when:** all 3 demo ideas give a report you'd be happy to show on stage.

---

## Phase 3: Payments (12:30 to 14:30), C, in parallel with Phase 2

| # | Step | Who |
|---|---|---|
| 3.1 | Put `CREEM_API_KEY`, `CREEM_PRODUCT_REPORT` and `CREEM_PRODUCT_PRO` in `.env.local`. Click "Unlock" on a report: it should redirect to CREEM checkout. | C |
| 3.2 | If CREEM rejects a field (for example `request_id` or `metadata`), fix `lib/creem.ts` to match their API reference. | C |
| 3.3 | Start a tunnel: `cloudflared tunnel --url http://localhost:3000`. Register `<tunnel>/api/webhooks/creem` in CREEM and set `CREEM_WEBHOOK_SECRET`. | C |
| 3.4 | Pay with a CREEM test card. The report page should unlock by itself within 3 seconds, because it checks every 3 seconds while unpaid. | C |
| 3.5 | Fallback: when the user returns from checkout, look up the checkout status through the CREEM API, so the unlock works even if the webhook is late. | C |

**Done when:** idea → teaser → pay → full report works end to end, twice in a row.

---

## Checkpoint: 15:00 go/no-go

All of the following must be true: the reports are good (Phase 2), payment unlocks the report (Phase 3), and the app runs on every laptop.
**Yes →** start Phase 5 extras. **No →** everyone fixes the core. No new features.

---

## Phase 4: Demo-ready UI (13:30 to 16:00), D

| # | Step | Who |
|---|---|---|
| 4.1 | Loading screen with steps: "Searching the web… Opening the graveyard… Writing your report". | D |
| 4.2 | Dead-company card: the old homepage (title, date and text excerpt) **next to** the winner's site today. This is the shot the judges remember. | D |
| 4.3 | Clear paywall card: "Unlock 2 more dead companies, your playbook and pricing for €9". | D |
| 4.4 | Clean report page: section headings, source links, "confirmed" / "inferred" labels. | D |
| 4.5 | Make it work on a phone-sized screen, and test it on the projector resolution if you can. | D |

**Done when:** a stranger understands the page in 5 seconds.

---

## Phase 5: Extras, only after the 15:00 go (15:00 to 16:30)

Priority order: do 5.1 first. Stop at 16:30 whatever is unfinished.

| # | Step | Why | Who |
|---|---|---|---|
| 5.1 | **"Launch this pricing" button:** the report's suggested price becomes a real CREEM product and checkout link. | Makes CREEM central, which is worth 20 points. | C |
| 5.2 | **€49 Pro subscription:** checkout for the Pro product; a subscriber sees every report unlocked. | Shows recurring revenue (business logic). | C |
| 5.3 | **Trend mode:** input "AI companion apps" → a rise-and-fall timeline of when companies launched and died. | Creativity. | A + B |
| 5.4 | **Verda:** run the page-summarising step on the Verda Inference API (code `ARCTIC-EXPRESS-2026`); post the process summary in the Verda Discord channel. | Separate €10K prize. | B |
| 5.5 | boat: parallel research across boat sandboxes, with a benchmark. **Skip unless everything else is done.** | Low odds. | A |

---

## Phase 6: Deploy (14:30 to 16:00), D

| # | Step | Who |
|---|---|---|
| 6.1 | Get a server: a Verda CPU instance (also counts for the Verda challenge) or any VPS with Docker. | D |
| 6.2 | `docker build -t hindsight .` then `docker run -d --env-file .env.local -p 80:3000 -v hindsight-data:/app/data hindsight`. | D |
| 6.3 | Set `APP_URL` to the public URL. Move the CREEM webhook from the tunnel to `<public URL>/api/webhooks/creem`. | D + C |
| 6.4 | Run all demo ideas on the public URL and **keep those reports**. Note their `/report/<id>` links as backups. | D |

**Done when:** a teammate's phone, on mobile data, can run the full flow on the public URL.

---

## Phase 7: Freeze, record, submit (16:30 to 17:45), everyone

| # | Step | Who |
|---|---|---|
| 7.1 | **16:30 feature freeze.** Bug fixes only, and no pushes without telling the team. | all |
| 7.2 | README: one sentence, a screenshot, the sponsor tools used, how to run it. | D |
| 7.3 | Record the 2-minute video (screen recording with voice over the demo script). Upload to YouTube; unlisted is OK. | D |
| 7.4 | Submit by **17:45**: repo link, YouTube link, short description. | owner |
| 7.5 | Check the repo is public and its first commit is from today. | owner |

---

## Phase 8: Pitch (17:45 to 18:15 and onwards), everyone

| # | Step |
|---|---|
| 8.1 | Rehearse the 1:30 pitch twice with a timer. Q&A is 1:30 too. Decide who answers business questions and who answers technical ones. |
| 8.2 | Open the backup report tabs. If the live run is slow, show a finished report. |
| 8.3 | 18:15 Round 1: our judging room, then the sponsor rooms (Verda; boat if we built it). |
| 8.4 | 20:00 the final (2:30) if we're in the top 2 of our room. 21:00 the top 40 are announced. |

### Pitch script (1:30)
1. **Hook (10s):** "Most startup ideas have been tried. Nobody checks who died trying before they start building."
2. **Live (50s):** type "10-minute grocery delivery". A dead company's old homepage and prices appear next to today's winner. Unlock, pay with CREEM, and the report opens live.
3. **Playbook (15s):** "where to beat the winners", plus "Launch this pricing" if we built it.
4. **Business (15s):** €9 per report, €49 a month for VCs to screen deals. Keenable does the research, CREEM does the payments.

---

## How to test at any time

```bash
docker compose up                         # app at http://localhost:3000
docker compose logs -f app                # watch errors
curl -X POST localhost:3000/api/report -d '{"idea":"10-minute grocery delivery"}'
curl localhost:3000/api/report/<id>       # teaser until paid
```

| Symptom | Cause |
|---|---|
| `Keenable /v1/search 401` | `KEENABLE_API_KEY` missing or wrong |
| No old homepages in reports (`snapshot failed … 403` in logs) | Time Machine not switched on yet |
| `CREEM checkout 401/400` | Wrong key, wrong test/live base URL, or a rejected field (see 3.2) |
| Paid but not unlocking | Webhook not reaching us: check the tunnel URL and the secret |
| Changed `.env.local` but nothing changed | Recreate the container: `docker compose up -d --force-recreate` (a plain restart keeps the old keys) |
