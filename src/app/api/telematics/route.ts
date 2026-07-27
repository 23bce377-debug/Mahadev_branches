import { NextResponse } from "next/server";
import { db } from "@/lib/db";

export const dynamic = "force-dynamic";

// Shared device key — any GPS tracker, provider relay, or phone can POST positions.
const KEY = process.env.FLEET_INGEST_KEY || "mcc-fleet-2026";

// POST { key, assetId | assetCode | registrationNo, lat, lng, speed?, status? }
export async function POST(req: Request) {
  let body: Record<string, unknown> = {};
  try { body = await req.json(); } catch { return NextResponse.json({ error: "bad json" }, { status: 400 }); }
  if (body.key !== KEY) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const lat = Number(body.lat), lng = Number(body.lng);
  if (!isFinite(lat) || !isFinite(lng)) return NextResponse.json({ error: "lat/lng required" }, { status: 400 });

  const where = body.assetId ? { id: String(body.assetId) }
    : body.registrationNo ? { registrationNo: String(body.registrationNo) }
    : body.assetCode ? { code: String(body.assetCode) } : null;
  if (!where) return NextResponse.json({ error: "asset identifier required" }, { status: 400 });

  const asset = await db.asset.findFirst({ where });
  if (!asset) return NextResponse.json({ error: "asset not found" }, { status: 404 });

  await db.asset.update({
    where: { id: asset.id },
    data: {
      lat, lng,
      speed: body.speed != null ? Number(body.speed) : asset.speed,
      status: typeof body.status === "string" ? body.status : asset.status,
      lastSeen: new Date(),
    },
  });
  return NextResponse.json({ ok: true, asset: asset.code, lat, lng });
}
