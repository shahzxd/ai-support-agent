import { runTool } from "@/lib/tools";
import * as store from "@/lib/store";
import { createTestDb } from "../helpers/db";
import type { Db } from "@/lib/store";

let db: Db;
beforeEach(async () => {
  db = await createTestDb();
});

describe("lookup_customer", () => {
  it("returns the customer's plan and notes", async () => {
    const out = await runTool(db, "lookup_customer", { customer_id: "C001" });
    expect(out).toMatchObject({ id: "C001", plan: "Enterprise" });
  });

  it("returns an error for an unknown customer", async () => {
    const out = await runTool(db, "lookup_customer", { customer_id: "C999" });
    expect(out).toEqual({ error: "Customer C999 not found" });
  });

  it("requires customer_id", async () => {
    expect(await runTool(db, "lookup_customer", {})).toHaveProperty("error");
  });
});

describe("update_ticket", () => {
  it("saves category and priority", async () => {
    const out = await runTool(db, "update_ticket", { ticket_id: "T-1001", category: "bug", priority: "urgent" });
    expect(out).toMatchObject({ ok: true });
    const ticket = await store.getTicket(db, "T-1001");
    expect(ticket).toMatchObject({ category: "bug", priority: "urgent" });
  });

  it("rejects an invalid category", async () => {
    const out = await runTool(db, "update_ticket", { ticket_id: "T-1001", category: "nope", priority: "low" });
    expect(out).toHaveProperty("error");
    expect((await store.getTicket(db, "T-1001"))?.category).toBeNull();
  });

  it("rejects an invalid priority", async () => {
    const out = await runTool(db, "update_ticket", { ticket_id: "T-1001", category: "bug", priority: "asap" });
    expect(out).toHaveProperty("error");
  });

  it("reports an unknown ticket", async () => {
    const out = await runTool(db, "update_ticket", { ticket_id: "T-9", category: "bug", priority: "low" });
    expect(out).toEqual({ error: "Ticket T-9 not found" });
  });
});

describe("save_draft_reply", () => {
  it("stores the draft and moves the ticket to awaiting_review without sending", async () => {
    await runTool(db, "save_draft_reply", { ticket_id: "T-1002", reply: "Open Users, then Reset password." });
    const ticket = await store.getTicket(db, "T-1002");
    expect(ticket).toMatchObject({ status: "awaiting_review", draftReply: "Open Users, then Reset password." });
  });

  it("requires a reply", async () => {
    expect(await runTool(db, "save_draft_reply", { ticket_id: "T-1002" })).toHaveProperty("error");
  });
});

describe("runTool", () => {
  it("returns an error for an unknown tool", async () => {
    expect(await runTool(db, "delete_everything", {})).toEqual({ error: "Unknown tool delete_everything" });
  });
});

describe("store", () => {
  it("seeds three new tickets with customer names", async () => {
    const tickets = await store.listTickets(db, "new");
    expect(tickets.map((t) => t.id)).toEqual(["T-1001", "T-1002", "T-1003"]);
    expect(tickets[0].customerName).toBe("Aoife Murphy");
  });

  it("does not duplicate seed data and can reset", async () => {
    await store.seed(db);
    expect(await store.listTickets(db)).toHaveLength(3);
    await store.setStatus(db, "T-1001", "sent");
    await store.seed(db, true);
    expect((await store.getTicket(db, "T-1001"))?.status).toBe("new");
  });
});
