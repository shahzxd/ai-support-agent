import os
import sys

sys.path.insert(0, os.path.dirname(os.path.dirname(__file__)))

import tools  # noqa: E402


def setup_function():
    tools.init_store(reset=True)


def test_lookup_customer():
    assert tools.lookup_customer("C001")["plan"] == "Enterprise"
    assert "error" in tools.lookup_customer("nope")


def test_update_ticket_validates_enums():
    assert "error" in tools.update_ticket("T-1001", "nonsense", "high")
    assert tools.update_ticket("T-1001", "bug", "urgent")["ok"]


def test_draft_requires_review_and_does_not_send():
    out = tools.save_draft_reply("T-1002", "Hi, go to Admin > Users > Reset.")
    assert out["status"] == "awaiting_review"
    assert tools.get_tickets(status="sent") == []


def test_run_tool_handles_bad_input():
    assert "error" in tools.run_tool("update_ticket", {"ticket_id": "T-1001"})
    assert "error" in tools.run_tool("missing_tool", {})
