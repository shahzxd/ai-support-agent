"""AI support agent: triages tickets with tool calling and drafts replies for human review."""
import argparse
import os

from dotenv import load_dotenv

import tools

load_dotenv()
MODEL = os.getenv("ANTHROPIC_MODEL", "claude-sonnet-5-5")
MAX_STEPS = 8

SYSTEM = """You are a Level 1/2 technical support triage agent.
For the ticket you are given:
1. Call lookup_customer to see the customer's plan and context.
2. Call update_ticket with the best category and a priority. Use urgent only for outages or
   lost revenue, and raise priority for Enterprise customers with business impact.
3. Call save_draft_reply with a clear, polite reply: acknowledge the issue, give concrete next
   steps or a fix, and say what information you need if anything is missing. Do not promise
   timelines you cannot guarantee.
A human reviews every draft before it is sent. Finish with a one-line summary."""


def triage_ticket(client, ticket: dict) -> str:
    messages = [{
        "role": "user",
        "content": f"Ticket {ticket['id']} from customer {ticket['customer_id']}\n"
                   f"Subject: {ticket['subject']}\n\n{ticket['body']}",
    }]
    for _ in range(MAX_STEPS):
        resp = client.messages.create(
            model=MODEL, max_tokens=1000, system=SYSTEM,
            tools=tools.TOOL_SCHEMAS, messages=messages,
        )
        messages.append({"role": "assistant", "content": resp.content})
        if resp.stop_reason != "tool_use":
            return "".join(b.text for b in resp.content if b.type == "text")
        results = []
        for block in resp.content:
            if block.type == "tool_use":
                print(f"  tool: {block.name}({block.input})")
                out = tools.run_tool(block.name, block.input)
                results.append({"type": "tool_result", "tool_use_id": block.id, "content": str(out)})
        messages.append({"role": "user", "content": results})
    return "Stopped: step limit reached."


def cmd_triage(args):
    from anthropic import Anthropic

    tools.init_store(reset=args.reset)
    client = Anthropic()
    new = tools.get_tickets(status="new")
    if not new:
        print("No new tickets.")
    for ticket in new:
        print(f"\n{ticket['id']}: {ticket['subject']}")
        print("  ->", triage_ticket(client, ticket))


def cmd_review(_args):
    """Human-in-the-loop step: approve, edit or reject each draft before it is 'sent'."""
    tools.init_store()
    pending = tools.get_tickets(status="awaiting_review")
    if not pending:
        print("Nothing to review.")
    for t in pending:
        print(f"\n=== {t['id']} | {t['category']} | {t['priority']} ===")
        print(f"Subject: {t['subject']}\n\nCustomer: {t['body']}\n\nDraft reply:\n{t['draft_reply']}\n")
        choice = input("[a]pprove / [e]dit / [r]eject / [s]kip: ").strip().lower()
        if choice == "a":
            tools.set_status(t["id"], "sent")
            print("Approved and sent (simulated).")
        elif choice == "e":
            new_reply = input("New reply: ").strip()
            if new_reply:
                tools.set_status(t["id"], "sent", reply=new_reply)
                print("Edited reply sent (simulated).")
        elif choice == "r":
            tools.set_status(t["id"], "new")
            print("Rejected, ticket returned to the queue.")


def main():
    p = argparse.ArgumentParser(description="AI support ticket triage agent")
    sub = p.add_subparsers(dest="cmd", required=True)
    t = sub.add_parser("triage", help="triage new tickets and draft replies")
    t.add_argument("--reset", action="store_true", help="reset runtime data from seed files")
    t.set_defaults(func=cmd_triage)
    r = sub.add_parser("review", help="review drafts before sending")
    r.set_defaults(func=cmd_review)
    args = p.parse_args()
    args.func(args)


if __name__ == "__main__":
    main()
