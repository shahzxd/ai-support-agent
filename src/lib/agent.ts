import type { LlmClient, Message, ToolResultBlock } from "./llm";
import type { Db } from "./store";
import * as store from "./store";
import { runTool, TOOL_SCHEMAS } from "./tools";
import type { Ticket } from "./types";

export const MAX_STEPS = 8;

export const SYSTEM = `You are a Level 1/2 technical support triage agent.
For the ticket you are given:
1. Call lookup_customer to see the customer's plan and context.
2. Call update_ticket with the best category and a priority. Use urgent only for outages or
   lost revenue, and raise priority for Enterprise customers with business impact.
3. Call save_draft_reply with a clear, polite reply: acknowledge the issue, give concrete next
   steps or a fix, and say what information you need if anything is missing. Do not promise
   timelines you cannot guarantee.
A human reviews every draft before it is sent. Finish with a one-line summary.`;

export interface TriageResult {
  ticketId: string;
  summary: string;
  toolCalls: { name: string; input: Record<string, unknown> }[];
}

export async function triageTicket(
  llm: LlmClient,
  db: Db,
  ticket: Pick<Ticket, "id" | "customerId" | "subject" | "body">,
  maxSteps = MAX_STEPS,
): Promise<TriageResult> {
  const messages: Message[] = [
    {
      role: "user",
      content: `Ticket ${ticket.id} from customer ${ticket.customerId}\nSubject: ${ticket.subject}\n\n${ticket.body}`,
    },
  ];
  const toolCalls: TriageResult["toolCalls"] = [];

  for (let step = 0; step < maxSteps; step++) {
    const resp = await llm.create({ system: SYSTEM, tools: TOOL_SCHEMAS, messages });
    messages.push({ role: "assistant", content: resp.content });
    if (resp.stopReason !== "tool_use") {
      const text = resp.content.flatMap((b) => (b.type === "text" ? [b.text] : [])).join("");
      return { ticketId: ticket.id, summary: text, toolCalls };
    }
    const results: ToolResultBlock[] = [];
    for (const block of resp.content) {
      if (block.type !== "tool_use") continue;
      toolCalls.push({ name: block.name, input: block.input });
      const out = await runTool(db, block.name, block.input);
      results.push({ type: "tool_result", tool_use_id: block.id, content: JSON.stringify(out) });
    }
    messages.push({ role: "user", content: results });
  }
  return { ticketId: ticket.id, summary: "Stopped: step limit reached.", toolCalls };
}

export interface TriageRun {
  ticketId: string;
  summary?: string;
  error?: string;
}

/** Triages every ticket in status "new". One failing ticket does not stop the rest. */
export async function triageNewTickets(llm: LlmClient, db: Db): Promise<TriageRun[]> {
  const runs: TriageRun[] = [];
  for (const ticket of await store.listTickets(db, "new")) {
    try {
      const { summary } = await triageTicket(llm, db, ticket);
      runs.push({ ticketId: ticket.id, summary });
    } catch (e) {
      runs.push({ ticketId: ticket.id, error: e instanceof Error ? e.message : String(e) });
    }
  }
  return runs;
}
