# AI support agent

An AI agent that triages support tickets with tool calling and drafts replies. **A person reviews and approves every reply before it is sent.**

Built with Next.js (App Router), TypeScript, Tailwind CSS, PostgreSQL and the Claude API. Rebuilt from an earlier Python command-line version (kept on the `python-version` branch).

## How it works

1. **Run triage** sends each new ticket to Claude with three tools: `lookup_customer`, `update_ticket` and `save_draft_reply`.
2. Claude looks up the customer, sets a category and priority, and saves a draft reply. Nothing is sent.
3. In the queue, a person approves the draft, edits it, or returns the ticket to the queue.

The agent loop (`src/lib/agent.ts`) takes the model client and the database as arguments, so the same code runs against Claude in production and a deterministic mock agent in tests and demos.

## Run it

You need Docker.

```bash
cp .env.example .env        # add ANTHROPIC_API_KEY, or set MOCK_LLM=1
docker compose up --build
```

Open http://localhost:3000. Tables and demo tickets are created on first request.

Without Docker: start Postgres, set `DATABASE_URL` in `.env`, then `npm install && npm run dev`.

| Variable | Purpose |
| --- | --- |
| `DATABASE_URL` | Postgres connection string |
| `ANTHROPIC_API_KEY` | Claude API key |
| `ANTHROPIC_MODEL` | Model name (default `claude-sonnet-5-5`) |
| `MOCK_LLM` | `1` uses the built-in demo agent, no API key needed |

## API

| Method | Path | Purpose |
| --- | --- | --- |
| GET | `/api/health` | Checks the app and database |
| GET | `/api/tickets` | Lists tickets |
| POST | `/api/triage` | Triages all new tickets |
| POST | `/api/tickets/:id/review` | Body `{ "action": "approve" \| "edit" \| "reject", "reply"? }` |
| POST | `/api/reset` | Reloads the demo data |

## Tests

```bash
npm test            # Jest: tools, agent loop and database layer (in-memory Postgres via pg-mem)
npm run test:e2e    # Playwright: triage, edit and approve in a browser (needs Postgres, runs with MOCK_LLM=1)
npx newman run postman/ai-support-agent.postman_collection.json   # API tests against a running app
```

GitHub Actions (`.github/workflows/ci.yml`) runs lint, type check, unit tests and a production build, then the Postman and Playwright suites against a Postgres service, then builds the Docker image and smoke-tests it.

## Deploy

The app is a standard Next.js server plus a Postgres database.

- **Vercel + Neon or Supabase:** import the repo, set `DATABASE_URL` and either `ANTHROPIC_API_KEY` or `MOCK_LLM=1`.
- **Any Docker host (Railway, Render, Fly.io):** deploy the `Dockerfile` and attach a Postgres database.

For a public demo, use `MOCK_LLM=1`, or set a spend limit on the API key. Anyone who can open the page can run triage.

## Project layout

```
src/lib/agent.ts    agent loop and system prompt
src/lib/tools.ts    tool schemas and handlers
src/lib/llm.ts      Claude client and mock agent
src/lib/store.ts    SQL queries
src/app/api/        route handlers
src/components/     queue and review UI
tests/              unit and end-to-end tests
```
