import { db } from "@/lib/db";
import { Card, SectionTitle, Badge, StatCard, Progress } from "@/components/ui";
import { TicketForm, DeleteTicketButton } from "@/components/AdminWeighForms";
import { reconcilePairs, byMaterial, byVehicle, SCALE_TOLERANCE_KG, TRANSIT_LOSS_PCT, type TicketLite } from "@/lib/weighbridge";
import { inr, num, fmtDate } from "@/lib/utils";
import { Scale, TriangleAlert, IndianRupee, Truck, PackageX } from "lucide-react";
import Link from "next/link";

export const dynamic = "force-dynamic";

const STATUS_BADGE: Record<string, string> = {
  ok: "bg-emerald-100 text-emerald-700 ring-emerald-600/20",
  watch: "bg-amber-100 text-amber-700 ring-amber-600/20",
  shortage: "bg-rose-100 text-rose-700 ring-rose-600/20",
  unmatched: "bg-rose-600 text-white ring-rose-700/20",
};
const STATUS_LABEL: Record<string, string> = { ok: "Matched", watch: "Watch", shortage: "Shortage", unmatched: "Never received" };

const t = (kg: number) => (kg / 1000).toFixed(2);

export default async function WeighbridgePage() {
  const [tickets, assets, drivers, projects] = await Promise.all([
    db.weighbridgeTicket.findMany({ include: { asset: true, driver: true }, orderBy: { date: "desc" }, take: 800 }),
    db.asset.findMany({ orderBy: { code: "asc" } }),
    db.driver.findMany({ orderBy: { name: "asc" } }),
    db.project.findMany({ orderBy: { code: "asc" } }),
  ]);

  const assetOpts = assets.map((a) => ({ id: a.id, label: `${a.code} — ${a.registrationNo ?? a.name}` }));
  const driverOpts = drivers.map((d) => ({ id: d.id, label: `${d.empCode} — ${d.name}` }));
  const projOpts = projects.map((p) => ({ id: p.id, label: `${p.code} — ${p.name}` }));
  const dispatchNos = tickets.filter((x) => x.kind === "DISPATCH").map((x) => x.ticketNo);
  const assetCode = new Map(assets.map((a) => [a.id, a.code]));

  const lites: TicketLite[] = tickets.map((x) => ({
    id: x.id, ticketNo: x.ticketNo, kind: x.kind, date: x.date, material: x.material,
    grossKg: x.grossKg, tareKg: x.tareKg, netKg: x.netKg, billedKg: x.billedKg,
    rate: x.rate, amount: x.amount, assetId: x.assetId, vendor: x.vendor, pairedTicketNo: x.pairedTicketNo,
  }));

  const pairs = reconcilePairs(lites);
  const materials = byMaterial(pairs);
  const vehicles = byVehicle(pairs);

  const dispatchedKg = pairs.reduce((s, p) => s + p.dispatch.netKg, 0);
  const receivedKg = pairs.reduce((s, p) => s + (p.receipt?.netKg ?? 0), 0);
  const shortageKg = pairs.reduce((s, p) => s + Math.max(0, p.shortageKg), 0);
  const shortagePct = dispatchedKg > 0 ? (shortageKg / dispatchedKg) * 100 : 0;
  const valueAtRisk = pairs.reduce((s, p) => s + p.valueAtRisk, 0);
  const unmatched = pairs.filter((p) => p.status === "unmatched");
  const problems = pairs.filter((p) => p.status !== "ok").sort((a, b) => b.valueAtRisk - a.valueAtRisk);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-ink-900">Weighbridge Reconciliation</h1>
          <p className="text-sm text-slate-500">
            What left the quarry against what reached the site — a tonne short per trip is invisible per trip
          </p>
        </div>
        <TicketForm assets={assetOpts} drivers={driverOpts} projects={projOpts} dispatchNos={dispatchNos} />
      </div>

      <div className="grid grid-cols-2 gap-4 lg:grid-cols-5">
        <StatCard label="Dispatched" value={`${t(dispatchedKg)} t`} sub={`${num(pairs.length)} loads`} accent="brand" icon={<Truck className="h-5 w-5" />} />
        <StatCard label="Received" value={`${t(receivedKg)} t`} sub="weighed in at site" accent="emerald" icon={<Scale className="h-5 w-5" />} />
        <StatCard label="Shortage" value={`${t(shortageKg)} t`} sub={`${shortagePct.toFixed(2)}% of dispatched`} accent={shortagePct > TRANSIT_LOSS_PCT ? "rose" : "amber"} icon={<TriangleAlert className="h-5 w-5" />} />
        <StatCard label="Value at Risk" value={inr(valueAtRisk, { compact: true })} sub="material not accounted for" accent="rose" icon={<IndianRupee className="h-5 w-5" />} />
        <StatCard label="Never Received" value={num(unmatched.length)} sub="dispatch with no receipt" accent="rose" icon={<PackageX className="h-5 w-5" />} />
      </div>

      {tickets.length === 0 && (
        <Card>
          <div className="py-12 text-center">
            <Scale className="mx-auto h-10 w-10 text-slate-300" />
            <p className="mt-3 text-sm font-medium text-ink-900">No weighbridge tickets yet</p>
            <p className="mt-1 text-sm text-slate-500">
              Record a dispatch slip, then the receipt slip that answers it. Anything that doesn&apos;t reconcile shows up here.
            </p>
          </div>
        </Card>
      )}

      {problems.length > 0 && (
        <Card className="border-rose-200 p-0">
          <div className="flex items-center gap-2 p-5 pb-3">
            <TriangleAlert className="h-5 w-5 text-rose-600" />
            <SectionTitle
              title="Loads That Don't Reconcile"
              subtitle={`Tolerance ±${SCALE_TOLERANCE_KG} kg and ${TRANSIT_LOSS_PCT}% transit loss — worst value first`}
            />
          </div>
          <div className="divide-y divide-slate-100">
            {problems.slice(0, 40).map((p) => (
              <div key={p.dispatch.id} className="px-5 py-3">
                <div className="flex flex-wrap items-center gap-2">
                  <Badge color={STATUS_BADGE[p.status]}>{STATUS_LABEL[p.status]}</Badge>
                  <span className="font-mono text-xs text-slate-500">{p.dispatch.ticketNo}</span>
                  {p.receipt && <span className="font-mono text-xs text-slate-400">→ {p.receipt.ticketNo}</span>}
                  <span className="text-sm font-medium text-ink-900">{p.dispatch.material}</span>
                  {p.dispatch.assetId && <span className="text-sm text-slate-500">{assetCode.get(p.dispatch.assetId)}</span>}
                  <span className="text-xs text-slate-400">{fmtDate(p.dispatch.date)}</span>
                </div>
                <div className="mt-1 flex flex-wrap items-center gap-4 text-xs text-slate-500">
                  <span>Dispatched <strong className="text-ink-900">{t(p.dispatch.netKg)} t</strong></span>
                  <span>Received <strong className="text-ink-900">{p.receipt ? `${t(p.receipt.netKg)} t` : "—"}</strong></span>
                  {p.shortageKg > 0 && <span>Short <strong className="text-rose-600">{p.shortageKg.toFixed(0)} kg ({p.shortagePct.toFixed(2)}%)</strong></span>}
                  {p.valueAtRisk > 0 && <span><strong className="text-rose-600">{inr(p.valueAtRisk)}</strong> at risk</span>}
                </div>
                <ul className="mt-1 list-inside list-disc text-sm text-slate-600">
                  {p.reasons.map((r, i) => <li key={i}>{r}</li>)}
                </ul>
              </div>
            ))}
          </div>
        </Card>
      )}

      {(materials.length > 0 || vehicles.length > 0) && (
        <div className="grid gap-4 lg:grid-cols-2">
          {materials.length > 0 && (
            <Card>
              <SectionTitle title="Shortage by Material" subtitle="Which material is going missing" />
              <div className="mt-2 space-y-3">
                {materials.map((m) => {
                  const max = Math.max(...materials.map((x) => x.shortageKg), 1);
                  return (
                    <div key={m.material}>
                      <div className="mb-1 flex justify-between text-sm">
                        <span className="font-medium text-ink-900">{m.material}</span>
                        <span className="text-slate-500">
                          {t(m.shortageKg)} t short of {t(m.dispatchedKg)} t · {m.shortagePct.toFixed(2)}%
                        </span>
                      </div>
                      <Progress value={(m.shortageKg / max) * 100} />
                      <p className="mt-0.5 text-xs text-slate-400">{m.trips} load{m.trips === 1 ? "" : "s"} · {inr(m.valueAtRisk, { compact: true })} at risk</p>
                    </div>
                  );
                })}
              </div>
            </Card>
          )}

          {vehicles.length > 0 && (
            <Card className="p-0">
              <div className="p-5 pb-3">
                <SectionTitle title="Shortage by Vehicle" subtitle="Loss concentrated on particular vehicles is a stronger signal than a fleet average" />
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead className="bg-slate-50 text-left text-xs uppercase tracking-wider text-slate-500">
                    <tr>
                      <th className="px-5 py-3 font-medium">Vehicle</th>
                      <th className="px-5 py-3 text-right font-medium">Loads</th>
                      <th className="px-5 py-3 text-right font-medium">Dispatched</th>
                      <th className="px-5 py-3 text-right font-medium">Short</th>
                      <th className="px-5 py-3 text-right font-medium">%</th>
                    </tr>
                  </thead>
                  <tbody>
                    {vehicles.slice(0, 15).map((v) => (
                      <tr key={v.assetId} className="border-t border-slate-100">
                        <td className="px-5 py-3">
                          <Link href={`/fleet/${v.assetId}`} className="font-semibold text-brand-700 hover:underline">{assetCode.get(v.assetId) ?? "—"}</Link>
                        </td>
                        <td className="px-5 py-3 text-right text-slate-600">{v.trips}</td>
                        <td className="px-5 py-3 text-right text-slate-600">{t(v.dispatchedKg)} t</td>
                        <td className="px-5 py-3 text-right font-medium text-rose-600">{t(v.shortageKg)} t</td>
                        <td className="px-5 py-3 text-right">
                          <span className={v.shortagePct > TRANSIT_LOSS_PCT * 2 ? "font-bold text-rose-600" : "text-amber-600"}>{v.shortagePct.toFixed(2)}%</span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </Card>
          )}
        </div>
      )}

      <Card className="p-0">
        <div className="p-5 pb-3"><SectionTitle title="Tickets" subtitle="Newest first" /></div>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-slate-50 text-left text-xs uppercase tracking-wider text-slate-500">
              <tr>
                <th className="px-5 py-3 font-medium">Date</th>
                <th className="px-5 py-3 font-medium">Ticket</th>
                <th className="px-5 py-3 font-medium">Kind</th>
                <th className="px-5 py-3 font-medium">Material</th>
                <th className="px-5 py-3 font-medium">Vehicle</th>
                <th className="px-5 py-3 text-right font-medium">Gross</th>
                <th className="px-5 py-3 text-right font-medium">Tare</th>
                <th className="px-5 py-3 text-right font-medium">Net</th>
                <th className="px-5 py-3 font-medium">Route</th>
                <th className="px-5 py-3 font-medium">Slip</th>
                <th className="px-5 py-3"></th>
              </tr>
            </thead>
            <tbody>
              {tickets.slice(0, 60).map((x) => (
                <tr key={x.id} className="border-t border-slate-100 hover:bg-brand-50/30">
                  <td className="px-5 py-3 whitespace-nowrap text-slate-600">{fmtDate(x.date)}</td>
                  <td className="px-5 py-3">
                    <span className="font-mono text-xs font-semibold text-ink-900">{x.ticketNo}</span>
                    {x.pairedTicketNo && <span className="block font-mono text-[10px] text-slate-400">↳ {x.pairedTicketNo}</span>}
                  </td>
                  <td className="px-5 py-3">
                    <Badge color={x.kind === "DISPATCH" ? "bg-brand-100 text-brand-700 ring-brand-600/20" : "bg-emerald-100 text-emerald-700 ring-emerald-600/20"}>{x.kind}</Badge>
                  </td>
                  <td className="px-5 py-3 text-slate-600">{x.material}</td>
                  <td className="px-5 py-3 text-slate-600">{x.asset?.code ?? "—"}</td>
                  <td className="px-5 py-3 text-right text-slate-500">{x.grossKg ? num(x.grossKg) : "—"}</td>
                  <td className="px-5 py-3 text-right text-slate-500">{x.tareKg ? num(x.tareKg) : "—"}</td>
                  <td className="px-5 py-3 text-right font-semibold text-ink-900">{num(x.netKg)}</td>
                  <td className="px-5 py-3 text-xs text-slate-500">{[x.fromLocation, x.toLocation].filter(Boolean).join(" → ") || "—"}</td>
                  <td className="px-5 py-3">
                    {x.photo ? <a href={x.photo} target="_blank" rel="noreferrer"><img src={x.photo} alt="slip" className="h-9 w-9 rounded object-cover ring-1 ring-slate-200" /></a> : <span className="text-slate-300">—</span>}
                  </td>
                  <td className="px-5 py-3 text-right"><DeleteTicketButton id={x.id} /></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>
    </div>
  );
}
