# AI Support Agent with Workflow Automation

An AI agent that triages incoming support tickets by category and priority, drafts replies,
and uses tool calling to look up customer data and update ticket records automatically.

The workflow follows real Level 1 and Level 2 support practice, with a **human-reviewable
draft step**: the agent can only save drafts. Nothing is sent until a person approves it.

**Stack:** Python, Anthropic Claude API (tool calling)

## Workflow

```
new ticket -> lookup_customer -> update_ticket (category, priority)
           -> save_draft_reply -> [status: awaiting_review]
           -> human: approve / edit / reject -> sent
```

| Tool | What it does |
|------|--------------|
| `lookup_customer` | Reads plan, open tickets and notes for context |
| `update_ticket` | Sets validated category and priority |
| `save_draft_reply` | Stores a draft and flags the ticket for review |

## Run it

```bash
python -m venv .venv && source .venv/bin/activate   # Windows: .venv\Scripts\activate
pip install -r requirements.txt
cp .env.example .env          # add your ANTHROPIC_API_KEY

python agent.py triage --reset   # agent processes the sample tickets
python agent.py review           # you approve, edit or reject each draft
```

Sample customers and tickets live in `data/`. Runtime changes go to `data/runtime/` so the
seed files are never modified.

## Tests

```bash
pytest
```

## Ideas to extend

- Connect to a real helpdesk (Freshdesk or Jira) instead of JSON files
- Add a knowledge-base search tool for known fixes
- Log agent decisions for auditing
