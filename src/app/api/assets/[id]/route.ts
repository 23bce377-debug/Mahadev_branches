import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { getSession } from "@/lib/auth";

export const dynamic = "force-dynamic";

export async function GET(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  if (!(await getSession())) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const { id } = await params;

  const asset = await db.asset.findUnique({
    where: { id },
    include: {
      project: { select: { code: true, name: true, location: true } },
      driver: { select: { name: true } },
      compliance: { orderBy: { expiryDate: "asc" } },
      workOrders: { orderBy: { reportedAt: "desc" }, take: 5 },
      fuelTxns: { where: { type: "ISSUE" }, orderBy: { date: "desc" }, take: 5 },
      costs: true,
    },
  });
  if (!asset) return NextResponse.json({ error: "Not found" }, { status: 404 });

  const costByHead: Record<string, number> = {};
  for (const c of asset.costs) costByHead[c.costHead] = (costByHead[c.costHead] || 0) + c.amount;
  const totalCost = Object.values(costByHead).reduce((s, v) => s + v, 0);

  return NextResponse.json({
    id: asset.id, code: asset.code, name: asset.name, registrationNo: asset.registrationNo,
    assetClass: asset.assetClass, category: asset.category, ownershipType: asset.ownershipType,
    make: asset.make, model: asset.model, yearMfg: asset.yearMfg, primaryMeter: asset.primaryMeter,
    meterValue: asset.meterValue, fuelCapacity: asset.fuelCapacity, status: asset.status,
    healthScore: asset.healthScore, utilization: asset.utilization, acquisitionCost: asset.acquisitionCost,
    lat: asset.lat, lng: asset.lng, lastSeen: asset.lastSeen,
    project: asset.project, driver: asset.driver,
    compliance: asset.compliance.map((c) => ({ docType: c.docType, number: c.number, expiryDate: c.expiryDate, status: c.status })),
    workOrders: asset.workOrders.map((w) => ({ woNo: w.woNo, type: w.type, description: w.description, totalCost: w.totalCost, status: w.status })),
    fuel: asset.fuelTxns.map((f) => ({ date: f.date, quantity: f.quantity, sensorRise: f.sensorRise, variancePct: f.variancePct, anomaly: f.anomaly })),
    costByHead, totalCost,
  });
}
