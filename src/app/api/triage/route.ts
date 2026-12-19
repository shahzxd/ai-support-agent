import { NextResponse } from "next/server";
import { triageNewTickets } from "@/lib/agent";
import { getDb } from "@/lib/db";
import { createLlmClient } from "@/lib/llm";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

export async function POST() {
  try {
    const llm = createLlmClient();
    const db = await getDb();
    return NextResponse.json({ runs: await triageNewTickets(llm, db) });
  } catch (e) {
    return NextResponse.json({ error: e instanceof Error ? e.message : "unknown" }, { status: 500 });
  }
}
