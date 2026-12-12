# Live demo: short design

Date: 2026-12-12. Status: waiting for approval.

## Goal

A public link where a recruiter can use the real app (Next.js, FastAPI, SQL Server) without installing anything. In about two minutes they can issue too much stock and see it blocked, then issue a valid amount and see it in the history and reports.

The audience (recruiters, from the CV and portfolio) is an assumption, not something the user has confirmed.

## Not included

- **No data reset** (user's decision): the data is mock, so it doesn't matter if visitors change it.
- No login, no n8n or Discord alerts, no public MCP server.
- No paid plans and no keep-awake pings.

## Approaches

| | Trade-off |
|---|---|
| **A. Full live app, editable (chosen, without the proposed reset)** | Shows the real backend. The first load is slow and visitors share the same data. |
| B. Full live app, read-only | Data stays clean, but hides the overselling protection. |
| C. Browser-only with fake data | Fast, but shows no backend. |

## Hosting

Browser -> Vercel (`web/`) -> Render (API, Docker) -> Azure SQL Database (free offer)

- Azure free offer: choose "auto-pause until next month" at the limit, never "continue for additional charges".
- Put Render and Azure in Singapore / Southeast Asia if the free plans allow it.

## Code changes

1. **API survives a sleeping database.**
   - Remove the startup check that crashes the app.
   - In `db()`, retry only *opening the connection*, only for temporary errors (such as Azure 40613), for up to about 60 seconds. Then return 503 with a clear message.
   - Never retry a stock change itself, so nothing can be issued twice.
2. **Web app explains the wait.**
   - Retry loading data for about two minutes on network errors or 503.
   - If loading takes more than a few seconds, show "Waking up the demo, this can take a minute or two" in Thai and English.
   - Never auto-retry create, edit, delete, receive or issue.
   - `/catalog` currently shows "no products" when the API is unreachable. Show the waking-up message there instead.
3. **Safer database connection.**
   - Make `TrustServerCertificate` an environment setting: `yes` locally (default), `no` on Azure.
   - The API uses its own database user that can only read, run the stored procedures, and add categories and suppliers. The admin login is used only to run `init_db.py`.
4. **Config and docs.** Update `render.yaml`, `.env.example` and the README (deployment steps, demo link).

## Testing

- Unit tests for the retry: succeeds after temporary failures, gives 503 at the limit, does not retry other errors.
- Existing tests still pass, and Docker Compose still works.
- On the live site: first load after sleep, overselling blocked, valid issue shows in history and reports, catalog loads, no CORS errors.

## Rollout

1. Code changes on a branch, tested locally.
2. User creates the Azure, Render and Vercel accounts and enters the passwords; Claude guides each step.
3. Check the live site.
4. Add the demo link to the README and portfolio. Only then can the CV say "deployed".

## Known limits

- The first visit after a quiet period may take a minute or two.
- With no reset, a visitor's edits stay until someone fixes them in the app. Deleted products can't be restored in the app.
- Still to check at signup: whether Azure or Render asks for a card, and whether Azure for Students can use the free database offer.
