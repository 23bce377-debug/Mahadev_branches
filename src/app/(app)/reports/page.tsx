import { db } from "@/lib/db";
import { Card, SectionTitle, Badge } from "@/components/ui";
import { inr, num } from "@/lib/utils";
import { FileDown, FileText } from "lucide-react";

export const dynamic = "force-dynamic";

export default async function ReportsPage() {
  const [assets, fuelIssues, trips, wos, docs, costs] = await Promise.all([
    db.asset.findMany(),
    db.fuelTransaction.findMany({ where: { type: "ISSUE" } }),
    db.trip.findMany(),
    db.workOrder.findMany(),
    db.complianceDoc.findMany(),
    db.costTransaction.findMany(),
  ]);

  const avgUtil = Math.round(assets.reduce((s, a) => s + a.utilization, 0) / assets.length);
  const avgHealth = Math.round(assets.reduce((s, a) => s + a.healthScore, 0) / assets.length);
  const issuedL = fuelIssues.reduce((s, f) => s + f.quantity, 0);
  const lossL = fuelIssues.reduce((s, f) => s + Math.max(0, f.quantity - f.sensorRise), 0);
  const fuelLossPct = ((lossL / issuedL) * 100).toFixed(1);
  const totalKm = trips.reduce((s, t) => s + t.distanceKm, 0);
  const totalEngHrs = trips.reduce((s, t) => s + t.engineHours, 0);
  const idleHrs = trips.reduce((s, t) => s + t.idleHours, 0);
  const idlePct = ((idleHrs / (totalEngHrs || 1)) * 100).toFixed(1);
  const completed = wos.filter((w) => w.completedAt);
  const mttr = (completed.reduce((s, w) => s + w.downtimeHrs, 0) / (completed.length || 1)).toFixed(1);
  const fuelCost = costs.filter((c) => c.costHead === "FUEL").reduce((s, c) => s + c.amount, 0);
  const costPerKm = inr(totalKm ? fuelCost / totalKm : 0);
  const compliancePct = ((docs.filter((d) => d.status === "Valid").length / docs.length) * 100).toFixed(0);

  const kpis = [
    { label: "Fleet Utilization", value: `${avgUtil}%`, target: "65–80%", good: avgUtil >= 65 },
    { label: "Idle %", value: `${idlePct}%`, target: "<15%", good: parseFloat(idlePct) < 15 },
    { label: "Asset Health Score", value: `${avgHealth}`, target: ">75", good: avgHealth > 75 },
    { label: "Fuel Loss %", value: `${fuelLossPct}%`, target: "<4%", good: parseFloat(fuelLossPct) < 4 },
    { label: "Cost per KM (fuel)", value: costPerKm, target: "benchmark", good: true },
    { label: "Avg MTTR", value: `${mttr} h`, target: "↓ trend", good: true },
    { label: "Compliance On-time", value: `${compliancePct}%`, target: "100%", good: parseFloat(compliancePct) > 90 },
    { label: "Total Distance (14d)", value: `${num(totalKm)} km`, target: "—", good: true },
    { label: "Engine Hours (14d)", value: `${num(totalEngHrs)} h`, target: "—", good: true },
  ];

  const reports = [
    "Fleet Master / Asset Register", "Vehicle & Equipment Utilization", "Idle-time & Idle-fuel Report",
    "Fuel Issue Register", "Fuel Receipt Register", "Site Tank Reconciliation", "Fuel Efficiency vs Benchmark",
    "Fuel Anomaly / Theft Investigation", "Service-Due / PM Compliance", "Work Order Register & Aging",
    "Breakdown & Downtime Analysis", "MTBF / MTTR Trend", "Driver Scorecard", "License/Certification Expiry",
    "Document Expiry (RC/Insurance/Permit)", "Non-compliant Assets", "Asset P&L", "Cost-per-KM / -Hour / -BCM",
    "Project Cost & Profitability", "Depreciation Schedule", "Hire Bill 3-way Match", "Vendor Performance",
    "Audit Trail Export", "Fraud / Anomaly Summary",
  ];

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-ink-900">Reports &amp; KPIs</h1>
        <p className="text-sm text-slate-500">Live KPI catalog with targets, plus the full report library</p>
      </div>

      <Card>
        <SectionTitle title="KPI Catalog" subtitle="Live values vs target bands" />
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-3">
          {kpis.map((k) => (
            <div key={k.label} className="rounded-xl border border-slate-100 p-4">
              <p className="text-xs text-slate-500">{k.label}</p>
              <p className="mt-1 text-2xl font-bold text-ink-900">{k.value}</p>
              <div className="mt-1 flex items-center justify-between">
                <span className="text-xs text-slate-400">Target {k.target}</span>
                <Badge color={k.good ? "bg-emerald-100 text-emerald-700 ring-emerald-600/20" : "bg-rose-100 text-rose-700 ring-rose-600/20"}>{k.good ? "On track" : "Off target"}</Badge>
              </div>
            </div>
          ))}
        </div>
      </Card>

      <Card>
        <SectionTitle title="Report Library" subtitle="Generate, schedule & export (PDF / Excel)" />
        <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3">
          {reports.map((r) => (
            <div key={r} className="flex items-center justify-between rounded-lg border border-slate-100 px-3 py-2.5 transition-colors hover:border-brand-200 hover:bg-brand-50/30">
              <div className="flex items-center gap-2">
                <FileText className="h-4 w-4 text-slate-400" />
                <span className="text-sm text-slate-700">{r}</span>
              </div>
              <FileDown className="h-4 w-4 text-brand-500" />
            </div>
          ))}
        </div>
      </Card>
    </div>
  );
}
