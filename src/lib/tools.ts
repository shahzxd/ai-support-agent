import * as store from "./store";
import type { Db } from "./store";
import { CATEGORIES, PRIORITIES, type Category, type Priority } from "./types";

export interface ToolSchema {
  name: string;
  description: string;
  input_schema: {
    type: "object";
    properties: Record<string, unknown>;
    required: string[];
  };
}

export const TOOL_SCHEMAS: ToolSchema[] = [
  {
    name: "lookup_customer",
    description: "Look up a customer's plan, open ticket count and notes by customer id.",
    input_schema: {
      type: "object",
      properties: { customer_id: { type: "string" } },
      required: ["customer_id"],
    },
  },
  {
    name: "update_ticket",
    description: "Set the category and priority of a ticket.",
    input_schema: {
      type: "object",
      properties: {
        ticket_id: { type: "string" },
        category: { type: "string", enum: [...CATEGORIES] },
        priority: { type: "string", enum: [...PRIORITIES] },
      },
      required: ["ticket_id", "category", "priority"],
    },
  },
  {
    name: "save_draft_reply",
    description: "Save a draft reply for human review. This does NOT send it to the customer.",
    input_schema: {
      type: "object",
      properties: { ticket_id: { type: "string" }, reply: { type: "string" } },
      required: ["ticket_id", "reply"],
    },
  },
];

type Input = Record<string, unknown>;

function str(input: Input, key: string): string | null {
  const v = input[key];
  return typeof v === "string" && v.length > 0 ? v : null;
}

/** Runs one tool call. Always returns a JSON-serialisable result and never throws on bad input. */
export async function runTool(db: Db, name: string, input: Input): Promise<Record<string, unknown>> {
  switch (name) {
    case "lookup_customer": {
      const id = str(input, "customer_id");
      if (!id) return { error: "customer_id is required" };
      const customer = await store.getCustomer(db, id);
      return customer ? { ...customer } : { error: `Customer ${id} not found` };
    }
    case "update_ticket": {
      const id = str(input, "ticket_id");
      const category = str(input, "category");
      const priority = str(input, "priority");
      if (!id || !category || !priority) return { error: "ticket_id, category and priority are required" };
      if (!(CATEGORIES as readonly string[]).includes(category))
        return { error: `category must be one of ${CATEGORIES.join(", ")}` };
      if (!(PRIORITIES as readonly string[]).includes(priority))
        return { error: `priority must be one of ${PRIORITIES.join(", ")}` };
      const ok = await store.updateTicket(db, id, category as Category, priority as Priority);
      return ok ? { ok: true, ticket_id: id, category, priority } : { error: `Ticket ${id} not found` };
    }
    case "save_draft_reply": {
      const id = str(input, "ticket_id");
      const reply = str(input, "reply");
      if (!id || !reply) return { error: "ticket_id and reply are required" };
      const ok = await store.saveDraftReply(db, id, reply);
      return ok ? { ok: true, status: "awaiting_review" } : { error: `Ticket ${id} not found` };
    }
    default:
      return { error: `Unknown tool ${name}` };
  }
}
