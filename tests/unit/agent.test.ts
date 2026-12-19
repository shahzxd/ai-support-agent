import { MAX_STEPS, triageNewTickets, triageTicket } from "@/lib/agent";
import { MockClient, type LlmClient, type LlmResponse } from "@/lib/llm";
import * as store from "@/lib/store";
import { createTestDb } from "../helpers/db";
import type { Db } from "@/lib/store";

let db: Db;
beforeEach(async () => {
  db = await createTestDb();
});

function scripted(responses: LlmResponse[]): LlmClient & { calls: number } {
  const client = {
    calls: 0,
    async create() {
      return responses[Math.min(client.calls++, responses.length - 1)];
    },
  };
  return client;
}

describe("triageTicket", () => {
  it("runs the tool calls the model asks for, then returns its summary", async () => {
    const llm = scripted([
      { stopReason: "tool_use", content: [{ type: "tool_use", id: "1", name: "update_ticket", input: { ticket_id: "T-1002", category: "how_to", priority: "low" } }] },
      { stopReason: "tool_use", content: [{ type: "tool_use", id: "2", name: "save_draft_reply", input: { ticket_id: "T-1002", reply: "Use Reset password." } }] },
      { stopReason: "end_turn", content: [{ type: "text", text: "Done." }] },
    ]);
    const ticket = (await store.getTicket(db, "T-1002"))!;
    const result = await triageTicket(llm, db, ticket);

    expect(result.summary).toBe("Done.");
    expect(result.toolCalls.map((c) => c.name)).toEqual(["update_ticket", "save_draft_reply"]);
    expect(await store.getTicket(db, "T-1002")).toMatchObject({
      category: "how_to",
      priority: "low",
      status: "awaiting_review",
    });
  });

  it("feeds tool errors back to the model instead of crashing", async () => {
    const seen: string[] = [];
    const llm: LlmClient = {
      async create({ messages }) {
        seen.push(JSON.stringify(messages.at(-1)?.content));
        return seen.length === 1
          ? { stopReason: "tool_use", content: [{ type: "tool_use", id: "1", name: "lookup_customer", input: { customer_id: "NOPE" } }] }
          : { stopReason: "end_turn", content: [{ type: "text", text: "ok" }] };
      },
    };
    const ticket = (await store.getTicket(db, "T-1001"))!;
    await triageTicket(llm, db, ticket);
    expect(seen[1]).toContain("not found");
  });

  it("stops at the step limit", async () => {
    const llm = scripted([
      { stopReason: "tool_use", content: [{ type: "tool_use", id: "1", name: "lookup_customer", input: { customer_id: "C001" } }] },
    ]);
    const ticket = (await store.getTicket(db, "T-1001"))!;
    const result = await triageTicket(llm, db, ticket);
    expect(result.summary).toBe("Stopped: step limit reached.");
    expect(llm.calls).toBe(MAX_STEPS);
  });
});

describe("triageNewTickets with the mock agent", () => {
  it("triages all new tickets and leaves every draft awaiting review", async () => {
    const runs = await triageNewTickets(new MockClient(), db);
    expect(runs).toHaveLength(3);
    expect(runs.every((r) => !r.error)).toBe(true);

    const tickets = await store.listTickets(db);
    expect(tickets.every((t) => t.status === "awaiting_review" && t.draftReply)).toBe(true);
    const byId = Object.fromEntries(tickets.map((t) => [t.id, t]));
    expect(byId["T-1001"]).toMatchObject({ category: "bug", priority: "urgent" });
    expect(byId["T-1002"]).toMatchObject({ category: "how_to", priority: "low" });
    expect(byId["T-1003"]).toMatchObject({ category: "performance", priority: "high" });
  });

  it("reports one failing ticket without stopping the rest", async () => {
    let n = 0;
    const flaky: LlmClient = {
      async create(args) {
        if (args.messages[0].content.toString().includes("T-1002")) throw new Error("API down");
        n++;
        return new MockClient().create(args);
      },
    };
    const runs = await triageNewTickets(flaky, db);
    expect(runs.find((r) => r.ticketId === "T-1002")?.error).toBe("API down");
    expect(runs.filter((r) => r.summary)).toHaveLength(2);
    expect(n).toBeGreaterThan(0);
  });
});
