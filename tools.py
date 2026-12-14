"""Tools the agent can call. They read and write a small JSON-backed ticket store."""
import json
import os
import shutil

DATA = os.path.join(os.path.dirname(__file__), "data")
RUNTIME = os.path.join(DATA, "runtime")

CATEGORIES = ["bug", "how_to", "performance", "billing", "access", "other"]
PRIORITIES = ["low", "medium", "high", "urgent"]


def _path(name: str) -> str:
    return os.path.join(RUNTIME, name)


def init_store(reset: bool = False) -> None:
    """Copy seed data into a runtime folder so the originals stay untouched."""
    os.makedirs(RUNTIME, exist_ok=True)
    for name in ("customers.json", "tickets.json"):
        if reset or not os.path.exists(_path(name)):
            shutil.copy(os.path.join(DATA, name), _path(name))


def _load(name: str):
    with open(_path(name)) as f:
        return json.load(f)


def _save(name: str, obj) -> None:
    with open(_path(name), "w") as f:
        json.dump(obj, f, indent=2)


def get_tickets(status: str | None = None) -> list[dict]:
    tickets = _load("tickets.json")
    return [t for t in tickets if status is None or t["status"] == status]


def lookup_customer(customer_id: str) -> dict:
    for c in _load("customers.json"):
        if c["id"] == customer_id:
            return c
    return {"error": f"Customer {customer_id} not found"}


def update_ticket(ticket_id: str, category: str, priority: str) -> dict:
    if category not in CATEGORIES:
        return {"error": f"category must be one of {CATEGORIES}"}
    if priority not in PRIORITIES:
        return {"error": f"priority must be one of {PRIORITIES}"}
    tickets = _load("tickets.json")
    for t in tickets:
        if t["id"] == ticket_id:
            t["category"], t["priority"] = category, priority
            _save("tickets.json", tickets)
            return {"ok": True, "ticket": t}
    return {"error": f"Ticket {ticket_id} not found"}


def save_draft_reply(ticket_id: str, reply: str) -> dict:
    """Stores a draft only. Nothing is sent until a human approves it."""
    tickets = _load("tickets.json")
    for t in tickets:
        if t["id"] == ticket_id:
            t["draft_reply"] = reply
            t["status"] = "awaiting_review"
            _save("tickets.json", tickets)
            return {"ok": True, "status": t["status"]}
    return {"error": f"Ticket {ticket_id} not found"}


def set_status(ticket_id: str, status: str, reply: str | None = None) -> None:
    tickets = _load("tickets.json")
    for t in tickets:
        if t["id"] == ticket_id:
            t["status"] = status
            if reply is not None:
                t["draft_reply"] = reply
    _save("tickets.json", tickets)


TOOL_SCHEMAS = [
    {
        "name": "lookup_customer",
        "description": "Look up a customer's plan, open ticket count and notes by customer id.",
        "input_schema": {
            "type": "object",
            "properties": {"customer_id": {"type": "string"}},
            "required": ["customer_id"],
        },
    },
    {
        "name": "update_ticket",
        "description": "Set the category and priority of a ticket.",
        "input_schema": {
            "type": "object",
            "properties": {
                "ticket_id": {"type": "string"},
                "category": {"type": "string", "enum": CATEGORIES},
                "priority": {"type": "string", "enum": PRIORITIES},
            },
            "required": ["ticket_id", "category", "priority"],
        },
    },
    {
        "name": "save_draft_reply",
        "description": "Save a draft reply for human review. This does NOT send it to the customer.",
        "input_schema": {
            "type": "object",
            "properties": {"ticket_id": {"type": "string"}, "reply": {"type": "string"}},
            "required": ["ticket_id", "reply"],
        },
    },
]

DISPATCH = {
    "lookup_customer": lookup_customer,
    "update_ticket": update_ticket,
    "save_draft_reply": save_draft_reply,
}


def run_tool(name: str, args: dict) -> dict:
    fn = DISPATCH.get(name)
    if fn is None:
        return {"error": f"Unknown tool {name}"}
    try:
        return fn(**args)
    except TypeError as e:
        return {"error": f"Bad arguments: {e}"}
