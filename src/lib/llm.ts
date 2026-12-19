import Anthropic from "@anthropic-ai/sdk";
import type { ToolSchema } from "./tools";

export type TextBlock = { type: "text"; text: string };
export type ToolUseBlock = { type: "tool_use"; id: string; name: string; input: Record<string, unknown> };
export type ToolResultBlock = { type: "tool_result"; tool_use_id: string; content: string };
export type Block = TextBlock | ToolUseBlock | ToolResultBlock;

export interface Message {
  role: "user" | "assistant";
  content: string | Block[];
}

export interface LlmResponse {
  content: (TextBlock | ToolUseBlock)[];
  stopReason: string | null;
}

export interface LlmClient {
  create(args: { system: string; tools: ToolSchema[]; messages: Message[] }): Promise<LlmResponse>;
}

export const DEFAULT_MODEL = "claude-sonnet-5-5";

/** Real client backed by the Claude API. */
export class ClaudeClient implements LlmClient {
  private client: Anthropic;
  constructor(
    apiKey = process.env.ANTHROPIC_API_KEY,
    private model = process.env.ANTHROPIC_MODEL || DEFAULT_MODEL,
  ) {
    this.client = new Anthropic({ apiKey });
  }

  async create(args: { system: string; tools: ToolSchema[]; messages: Message[] }): Promise<LlmResponse> {
    const resp = await this.client.messages.create({
      model: this.model,
      max_tokens: 1000,
      system: args.system,
      tools: args.tools as Anthropic.Tool[],
      messages: args.messages as Anthropic.MessageParam[],
    });
    const content: LlmResponse["content"] = [];
    for (const b of resp.content) {
      if (b.type === "text") content.push({ type: "text", text: b.text });
      else if (b.type === "tool_use")
        content.push({ type: "tool_use", id: b.id, name: b.name, input: b.input as Record<string, unknown> });
    }
    return { content, stopReason: resp.stop_reason };
  }
}

function classify(text: string): { category: string; priority: string } {
  const t = text.toLowerCase();
  if (/(invoice|billing|refund|charged)/.test(t)) return { category: "billing", priority: "medium" };
  if (/(how do i|where do i|reset)/.test(t)) return { category: "how_to", priority: "low" };
  if (/(slow|takes over|performance|latency)/.test(t)) return { category: "performance", priority: "medium" };
  if (/(locked out|permission|access denied)/.test(t)) return { category: "access", priority: "medium" };
  if (/(500|error|failing|crash|broken)/.test(t)) return { category: "bug", priority: "medium" };
  return { category: "other", priority: "medium" };
}

const DRAFTS: Record<string, string> = {
  bug: "Thanks for flagging this, and sorry for the disruption. We are investigating the failures now. Could you send the time of the first failed order and one affected request ID so we can trace it?",
  how_to: "Thanks for getting in touch. In the admin panel, open Users, select the person and choose Reset password. They will receive an email with a link to set a new one.",
  performance: "Thanks for the details. A slowdown from 10 minutes to over an hour is something we want to look at. Could you send the import file size and the time of a recent run so we can check our logs?",
  billing: "Thanks for reaching out. We are reviewing the charge on your account and will confirm the details shortly.",
  access: "Thanks for letting us know. We are checking the permissions on your account and will follow up with next steps.",
  other: "Thanks for contacting support. Could you share a few more details so we can help?",
};

/**
 * Deterministic stand-in for the model. It follows the same lookup -> update -> draft flow
 * through the real tool loop, so demos and end-to-end tests run without an API key.
 */
export class MockClient implements LlmClient {
  async create(args: { messages: Message[] }): Promise<LlmResponse> {
    const first = args.messages[0].content as string;
    const ticketId = /Ticket (\S+) from customer (\S+)/.exec(first);
    const id = ticketId?.[1] ?? "unknown";
    const customerId = ticketId?.[2] ?? "unknown";
    const step = args.messages.filter((m) => m.role === "assistant").length;

    if (step === 0)
      return { stopReason: "tool_use", content: [{ type: "tool_use", id: "mock_1", name: "lookup_customer", input: { customer_id: customerId } }] };

    const { category, priority: base } = classify(first);
    const lookup = JSON.stringify(args.messages[2]?.content ?? "");
    const enterprise = lookup.includes("Enterprise");
    let priority = base;
    if (/(losing sales|not going through|outage)/i.test(first)) priority = "urgent";
    else if (enterprise && category !== "how_to") priority = "high";

    if (step === 1)
      return { stopReason: "tool_use", content: [{ type: "tool_use", id: "mock_2", name: "update_ticket", input: { ticket_id: id, category, priority } }] };
    if (step === 2)
      return { stopReason: "tool_use", content: [{ type: "tool_use", id: "mock_3", name: "save_draft_reply", input: { ticket_id: id, reply: DRAFTS[category] } }] };
    return { stopReason: "end_turn", content: [{ type: "text", text: `${id}: ${category}, ${priority}. Draft saved for review.` }] };
  }
}

export function createLlmClient(): LlmClient {
  if (process.env.MOCK_LLM === "1") return new MockClient();
  if (!process.env.ANTHROPIC_API_KEY)
    throw new Error("ANTHROPIC_API_KEY is not set. Add it to .env, or set MOCK_LLM=1 to run the demo agent.");
  return new ClaudeClient();
}
