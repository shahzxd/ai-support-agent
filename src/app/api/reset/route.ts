import { NextResponse } from "next/server";
import { getDb } from "@/lib/db";
import { seed } from "@/lib/store";

export const dynamic = "force-dynamic";

export async function POST() {
  try {
    const db = await getDb();
    await seed(db, true);
    return NextResponse.json({ ok: true });
  } catch (e) {
    return NextResponse.json({ error: e instanceof Error ? e.message : "unknown" }, { status: 500 });
  }
}
