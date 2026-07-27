import { db } from "@/lib/db";
import { StatCard, Card, SectionTitle } from "@/components/ui";
import { MultiBar, Donut } from "@/components/charts";
import { inr, num, ASSET_CLASS_LABEL } from "@/lib/utils";
import { Wallet, Fuel, Wrench, TrendingUp } from "lucide-react";
import Link from "next/link";

export const dynamic = "force-dynamic";

export default async function CostsPage() {
  const [costs, assets, trips] = await Promise.all([
    db.costTransaction.findMany(),
    db.asset.findMany(),
    db.trip.findMany(),
  ]);

  const total = costs.reduce((s, c) => s + c.amount, 0);
  const byHeadMap: Record<string, number> = {};
  for (const c of costs) byHeadMap[c.costHead] = (byHeadMap[c.costHead] || 0) + c.amount;
  const fuelCost = byHeadMap["FUEL"] || 0;
  const maintCost = byHeadMap["MAINTENANCE"] || 0;

  const byHead = Object.entries(byHeadMap).map(([name, value]) => ({ name, value })).sort((a, b) => b.value - a.value);

  // monthly trend
  const months = [...new Set(costs.map((c) => c.period))].sort();
  const heads = ["FUEL", "MAINTENANCE", "OPERATOR", "DEPRECIATION", "HIRE", "EMI", "INSURANCE", "TYRE", "TOLL"];
  const byMonth = months.map((m) => {
    const row: Record<string, number | string> = { month: m.slice(2) };
    for (const h of heads) row[h] = costs.filter((c) => c.period === m && c.costHead === h).reduce((s, c) => s + c.amount, 0);
    return row;
  });

  // cost per asset (rank)
  const totalKm = trips.reduce((s, t) => s + t.distanceKm, 0);
  const totalHours = trips.reduce((s, t) => s + t.engineHours, 0);
  const assetCost: Record<string, number> = {};
  for (const c of costs) if (c.assetId) assetCost[c.assetId] = (assetCost[c.assetId] || 0) + c.amount;
  const ranked = assets
    .map((a) => ({ a, cost: assetCost[a.id] || 0 }))
    .sort((x, y) => y.cost - x.cost)
    .slice(0, 12);

  const costPerKm = totalKm ? fuelCost / totalKm : 0;
  const costPerHr = totalHours ? total / totalHours : 0;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-ink-900">Cost &amp; Profitability</h1>
        <p className="text-sm text-slate-500">TCO by asset, cost-per-unit, and operating cost analytics (6 months)</p>
      </div>

      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <StatCard label="Total Operating Cost" value={inr(total, { compact: true })} sub="Last 6 months" accent="brand" icon={<Wallet className="h-5 w-5" />} />
        <StatCard label="Fuel Cost" value={inr(fuelCost, { compact: true })} sub={`${((fuelCost / total) * 100).toFixed(0)}% of total`} accent="rose" icon={<Fuel className="h-5 w-5" />} />
        <StatCard label="Maintenance Cost" value={inr(maintCost, { compact: true })} sub={`${((maintCost / total) * 100).toFixed(0)}% of total`} accent="amber" icon={<Wrench className="h-5 w-5" />} />
        <StatCard label="Avg Cost / Engine-Hr" value={inr(costPerHr)} sub={`Cost/km ≈ ${inr(costPerKm)}`} accent="violet" icon={<TrendingUp className="h-5 w-5" />} />
      </div>

      <div className="grid gap-4 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <SectionTitle title="Monthly Cost Trend by Head" />
          <MultiBar data={byMonth} keys={heads} xKey="month" />
        </Card>
        <Card>
          <SectionTitle title="Cost Distribution" subtitle="By cost head" />
          <Donut data={byHead} />
        </Card>
      </div>

      <Card className="p-0">
        <div className="p-5 pb-3"><SectionTitle title="Most Expensive Assets (TCO)" subtitle="Total cost over 6 months — candidates for repair-vs-retire review" /></div>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-slate-50 text-left text-xs uppercase tracking-wider text-slate-500">
              <tr>
                <th className="px-5 py-3 font-medium">#</th>
                <th className="px-5 py-3 font-medium">Asset</th>
                <th className="px-5 py-3 font-medium">Class</th>
                <th className="px-5 py-3 font-medium">Ownership</th>
                <th className="px-5 py-3 font-medium">Utilization</th>
                <th className="px-5 py-3 font-medium">6-mo Cost</th>
              </tr>
            </thead>
            <tbody>
              {ranked.map((r, i) => (
                <tr key={r.a.id} className="border-t border-slate-100 hover:bg-brand-50/30">
                  <td className="px-5 py-3 text-slate-400">{i + 1}</td>
                  <td className="px-5 py-3"><Link href={`/fleet/${r.a.id}`} className="font-semibold text-brand-700 hover:underline">{r.a.code}</Link><p className="text-xs text-slate-400">{r.a.name}</p></td>
                  <td className="px-5 py-3 text-slate-600">{ASSET_CLASS_LABEL[r.a.assetClass]}</td>
                  <td className="px-5 py-3 text-slate-600">{r.a.ownershipType}</td>
                  <td className="px-5 py-3 text-slate-600">{r.a.utilization}%</td>
                  <td className="px-5 py-3 font-semibold text-ink-900">{inr(r.cost, { compact: true })}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>
    </div>
  );
}
