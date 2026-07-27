import { db } from "@/lib/db";
import { StatCard, Card, SectionTitle, Badge } from "@/components/ui";
import { Donut } from "@/components/charts";
import { WorkOrderEntry, WorkOrderStatus } from "@/components/EntryForms";
import { scoreBreakdownRisk } from "@/lib/analytics";
import { inr, num, fmtDate, timeAgo, STATUS_COLOR, ASSET_CLASS_LABEL } from "@/lib/utils";
import { Wrench, TriangleAlert, Clock, BadgeCheck, Brain } from "lucide-react";
import Link from "next/link";

export const dynamic = "force-dynamic";

const PRIORITY_COLOR: Record<string, string> = {
  Critical: "bg-rose-100 text-rose-700 ring-rose-600/20",
  High: "bg-amber-100 text-amber-700 ring-amber-600/20",
  Medium: "bg-sky-100 text-sky-700 ring-sky-600/20",
  Low: "bg-slate-100 text-slate-600 ring-slate-500/20",
};

export default async function MaintenancePage() {
  const [wos, assets] = await Promise.all([
    db.workOrder.findMany({ include: { asset: true }, orderBy: { reportedAt: "desc" } }),
    db.asset.findMany({ orderBy: { code: "asc" } }),
  ]);
  const assetOpts = assets.map((a) => ({ id: a.id, label: `${a.code} — ${a.name}` }));

  const open = wos.filter((w) => w.status === "Open" || w.status === "In-Progress");
  const breakdowns = wos.filter((w) => w.type === "BREAKDOWN" && (w.status === "Open" || w.status === "In-Progress"));
  const completed = wos.filter((w) => w.completedAt);
  const avgMttr = completed.length ? completed.reduce((s, w) => s + w.downtimeHrs, 0) / completed.length : 0;
  const totalCost = wos.reduce((s, w) => s + w.totalCost, 0);
  const warrantyClaimable = wos.filter((w) => w.warranty).length;

  const byType = ["PM", "BREAKDOWN", "REPAIR"].map((t) => ({ name: t, value: wos.filter((w) => w.type === t).length }));

  const bdCount: Record<string, number> = {};
  for (const w of wos) if (w.type === "BREAKDOWN") bdCount[w.assetId] = (bdCount[w.assetId] || 0) + 1;
  const risk = scoreBreakdownRisk(assets.map((a) => ({ id: a.id, code: a.code, name: a.name, assetClass: a.assetClass, yearMfg: a.yearMfg, healthScore: a.healthScore, serviceDueDate: a.serviceDueDate, lastServiceDate: a.lastServiceDate, breakdownCount: bdCount[a.id] || 0 }))).filter((r) => r.score > 0).slice(0, 10);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-ink-900">Maintenance Management</h1>
          <p className="text-sm text-slate-500">Preventive &amp; breakdown maintenance, work orders, downtime &amp; warranty</p>
        </div>
        <WorkOrderEntry assets={assetOpts} />
      </div>

      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <StatCard label="Open Work Orders" value={num(open.length)} sub={`${wos.length} total`} accent="brand" icon={<Wrench className="h-5 w-5" />} />
        <StatCard label="Active Breakdowns" value={num(breakdowns.length)} sub="Needs urgent attention" accent="rose" icon={<TriangleAlert className="h-5 w-5" />} />
        <StatCard label="Avg MTTR" value={`${avgMttr.toFixed(1)} h`} sub="Mean time to repair" accent="amber" icon={<Clock className="h-5 w-5" />} />
        <StatCard label="Maintenance Spend" value={inr(totalCost, { compact: true })} sub={`${warrantyClaimable} warranty-claimable`} accent="violet" icon={<BadgeCheck className="h-5 w-5" />} />
      </div>

      <div className="grid gap-4 lg:grid-cols-3">
        <Card>
          <SectionTitle title="Work Orders by Type" />
          <Donut data={byType} />
        </Card>
        <Card className="lg:col-span-2">
          <SectionTitle title="Open & In-Progress Work Orders" subtitle="Prioritized queue" />
          <div className="max-h-[300px] space-y-2 overflow-y-auto">
            {open.slice(0, 12).map((w) => (
              <div key={w.id} className="flex items-center justify-between rounded-lg border border-slate-100 p-2.5">
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <Badge color={PRIORITY_COLOR[w.priority]}>{w.priority}</Badge>
                    <span className="text-sm font-semibold text-ink-900">{w.woNo}</span>
                    <span className="text-xs text-slate-400">{w.asset?.code}</span>
                  </div>
                  <p className="truncate text-xs text-slate-500">{w.description}</p>
                </div>
                <Badge color={STATUS_COLOR[w.status]}>{w.status}</Badge>
              </div>
            ))}
          </div>
        </Card>
      </div>

      {risk.length > 0 && (
        <Card className="p-0">
          <div className="flex items-center gap-2 p-5 pb-3">
            <Brain className="h-5 w-5 text-violet-600" />
            <SectionTitle title="Predictive — Breakdown Risk" subtitle="Vehicles most likely to break down next, by age, overdue service, history & health" />
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-slate-50 text-left text-xs uppercase tracking-wider text-slate-500">
                <tr>
                  <th className="px-5 py-3 font-medium">Vehicle</th>
                  <th className="px-5 py-3 font-medium">Class</th>
                  <th className="px-5 py-3 font-medium">Risk</th>
                  <th className="px-5 py-3 font-medium">Why</th>
                </tr>
              </thead>
              <tbody>
                {risk.map((r) => (
                  <tr key={r.id} className="border-t border-slate-100 hover:bg-violet-50/30">
                    <td className="px-5 py-3"><Link href={`/fleet/${r.id}`} className="font-semibold text-brand-700 hover:underline">{r.code}</Link><p className="text-xs text-slate-400">{r.name}</p></td>
                    <td className="px-5 py-3 text-slate-600">{ASSET_CLASS_LABEL[r.assetClass] ?? r.assetClass}</td>
                    <td className="px-5 py-3">
                      <span className={`inline-flex items-center gap-2 rounded-full px-2.5 py-0.5 text-xs font-bold ring-1 ring-inset ${r.level === "High" ? "bg-rose-100 text-rose-700 ring-rose-600/20" : r.level === "Medium" ? "bg-amber-100 text-amber-700 ring-amber-600/20" : "bg-emerald-100 text-emerald-700 ring-emerald-600/20"}`}>{r.score} · {r.level}</span>
                    </td>
                    <td className="px-5 py-3 text-xs text-slate-500">{r.factors.join(" · ")}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      )}

      <Card className="p-0">
        <div className="p-5 pb-3"><SectionTitle title="All Work Orders" /></div>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-slate-50 text-left text-xs uppercase tracking-wider text-slate-500">
              <tr>
                <th className="px-5 py-3 font-medium">WO No.</th>
                <th className="px-5 py-3 font-medium">Asset</th>
                <th className="px-5 py-3 font-medium">Type</th>
                <th className="px-5 py-3 font-medium">Description</th>
                <th className="px-5 py-3 font-medium">Priority</th>
                <th className="px-5 py-3 font-medium">Downtime</th>
                <th className="px-5 py-3 font-medium">Cost</th>
                <th className="px-5 py-3 font-medium">Status</th>
                <th className="px-5 py-3 font-medium">Repair Photos</th>
                <th className="px-5 py-3 font-medium">Reported</th>
              </tr>
            </thead>
            <tbody>
              {wos.slice(0, 40).map((w) => (
                <tr key={w.id} className="border-t border-slate-100 hover:bg-brand-50/30">
                  <td className="px-5 py-3 font-semibold text-ink-900">{w.woNo}</td>
                  <td className="px-5 py-3">{w.asset ? <Link href={`/fleet/${w.assetId}`} className="text-brand-700 hover:underline">{w.asset.code}</Link> : "—"}</td>
                  <td className="px-5 py-3 text-slate-600">{w.type}</td>
                  <td className="px-5 py-3 text-slate-600">{w.description}</td>
                  <td className="px-5 py-3"><Badge color={PRIORITY_COLOR[w.priority]}>{w.priority}</Badge></td>
                  <td className="px-5 py-3 text-slate-600">{w.downtimeHrs.toFixed(0)} h</td>
                  <td className="px-5 py-3 font-medium text-ink-900">{inr(w.totalCost, { compact: true })}</td>
                  <td className="px-5 py-3"><WorkOrderStatus id={w.id} status={w.status} /></td>
                  <td className="px-5 py-3">
                    {(() => {
                      let oldU: string[] = [], newU: string[] = [];
                      try {
                        const p = w.partPhotos ? JSON.parse(w.partPhotos) : null;
                        if (Array.isArray(p)) newU = p;
                        else if (p) { oldU = p.old || []; newU = p.new || []; }
                      } catch { /* ignore */ }
                      if (!oldU.length && !newU.length) return <span className="text-slate-300">—</span>;
                      const grp = (label: string, urls: string[], ring: string) => urls.length ? (
                        <div className="flex items-center gap-1">
                          <span className={`text-[9px] font-bold uppercase ${label === "Old" ? "text-rose-500" : "text-emerald-600"}`}>{label}</span>
                          {urls.slice(0, 2).map((u, i) => <a key={i} href={u} target="_blank" rel="noreferrer"><img src={u} alt={label} className={`h-9 w-9 rounded-md object-cover ring-2 ${ring} transition-transform hover:scale-110`} /></a>)}
                          {urls.length > 2 && <span className="text-[10px] text-slate-400">+{urls.length - 2}</span>}
                        </div>
                      ) : null;
                      return <div className="flex flex-col gap-1">{grp("Old", oldU, "ring-rose-300")}{grp("New", newU, "ring-emerald-300")}</div>;
                    })()}
                  </td>
                  <td className="px-5 py-3 text-xs text-slate-400">{timeAgo(w.reportedAt)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>
    </div>
  );
}
