import { NextResponse } from "next/server";
import { getDb } from "@/lib/db";
import { getTicket, setStatus } from "@/lib/store";

export const dynamic = "force-dynamic";

type Body = { action?: unknown; reply?: unknown };

export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  let body: Body;
  try {
    body = (await req.json()) as Body;
  } catch {
    return NextResponse.json({ error: "Body must be JSON" }, { status: 400 });
  }
  const action = body.action;
  if (action !== "approve" && action !== "edit" && action !== "reject")
    return NextResponse.json({ error: "action must be approve, edit or reject" }, { status: 400 });
  if (action === "edit" && (typeof body.reply !== "string" || body.reply.trim() === ""))
    return NextResponse.json({ error: "reply is required for edit" }, { status: 400 });

  try {
    const db = await getDb();
    const ticket = await getTicket(db, id);
    if (!ticket) return NextResponse.json({ error: `Ticket ${id} not found` }, { status: 404 });
    if (ticket.status !== "awaiting_review")
      return NextResponse.json({ error: "Only tickets awaiting review can be reviewed" }, { status: 409 });

    if (action === "approve") await setStatus(db, id, "sent");
    else if (action === "edit") await setStatus(db, id, "sent", (body.reply as string).trim());
    else await setStatus(db, id, "new");
    return NextResponse.json({ ticket: await getTicket(db, id) });
  } catch (e) {
    return NextResponse.json({ error: e instanceof Error ? e.message : "unknown" }, { status: 500 });
  }
}
