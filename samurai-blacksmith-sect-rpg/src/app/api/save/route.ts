import { db } from "@/db";
import { saves } from "@/db/schema";
import { eq } from "drizzle-orm";

export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  const slot = new URL(req.url).searchParams.get("slot") ?? "main";
  try {
    const rows = await db.select().from(saves).where(eq(saves.slot, slot)).limit(1);
    if (!rows.length) return Response.json({ ok: true, data: null });
    return Response.json({ ok: true, data: rows[0].data, updatedAt: rows[0].updatedAt });
  } catch {
    return Response.json({ ok: false, data: null }, { status: 200 });
  }
}

export async function POST(req: Request) {
  try {
    const body = (await req.json()) as { slot?: string; data?: unknown };
    const slot = body.slot ?? "main";
    if (!body.data || typeof body.data !== "object") return Response.json({ ok: false }, { status: 400 });
    await db
      .insert(saves)
      .values({ slot, data: body.data as object })
      .onConflictDoUpdate({ target: saves.slot, set: { data: body.data as object, updatedAt: new Date() } });
    return Response.json({ ok: true });
  } catch {
    return Response.json({ ok: false }, { status: 200 });
  }
}

export async function DELETE(req: Request) {
  const slot = new URL(req.url).searchParams.get("slot") ?? "main";
  try {
    await db.delete(saves).where(eq(saves.slot, slot));
    return Response.json({ ok: true });
  } catch {
    return Response.json({ ok: false }, { status: 200 });
  }
}
