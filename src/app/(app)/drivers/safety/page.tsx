import { db } from "@/lib/db";
import { Card, SectionTitle, Badge, StatCard, Progress } from "@/components/ui";
import { CompetencyForm, ViolationForm, ViolationAction, DeleteRow } from "@/components/PeopleDocForms";
import { driverScorecard, eligibility, VIOLATION_LABEL, type DriverLite, type ViolationLite, type CompetencyLite } from "@/lib/drivers";
import { inr, num, fmtDate, timeAgo, ASSET_CLASS_LABEL } from "@/lib/utils";
import { ShieldCheck, TriangleAlert, IdCard, Ban, IndianRupee, ArrowLeft } from "lucide-react";
import Link from "next/link";

export const dynamic = "force-dynamic";

const BAND: Record<string, string> = {
  excellent: "bg-emerald-100 text-emerald-700 ring-emerald-600/20",
  good: "bg-brand-100 text-brand-700 ring-brand-600/20",
  watch: "bg-amber-100 text-amber-700 ring-amber-600/20",
  critical: "bg-rose-100 text-rose-700 ring-rose-600/20",
};
const SEV: Record<string, string> = {
  MINOR: "bg-slate-100 text-slate-600 ring-slate-500/20",
  MAJOR: "bg-amber-100 text-amber-700 ring-amber-600/20",
  CRITICAL: "bg-rose-100 text-rose-700 ring-rose-600/20",
};

export default async function DriverSafetyPage() {
  const [drivers, violations, competencies, assets] = await Promise.all([
    db.driver.findMany({ orderBy: { name: "asc" } }),
    db.violation.findMany({ include: { driver: true, asset: true }, orderBy: { date: "desc" }, take: 300 }),
    db.competency.findMany(),
    db.asset.findMany({ orderBy: { code: "asc" } }),
  ]);

  const driverOpts = drivers.map((d) => ({ id: d.id, label: `${d.empCode} — ${d.name}` }));
  const assetOpts = assets.map((a) => ({ id: a.id, label: `${a.code} — ${a.registrationNo ?? a.name}` }));
  const classOpts = Object.entries(ASSET_CLASS_LABEL).map(([value, label]) => ({ value, label }));

  const vByDriver = new Map<string, ViolationLite[]>();
  for (const v of violations) {
    const arr = vByDriver.get(v.driverId) ?? [];
    arr.push({ id: v.id, type: v.type, severity: v.severity, points: v.points, date: v.date, penalty: v.penalty, status: v.status });
    vByDriver.set(v.driverId, arr);
  }
  const cByDriver = new Map<string, CompetencyLite[]>();
  for (const c of competencies) {
    const arr = cByDriver.get(c.driverId) ?? [];
    arr.push({ assetClass: c.assetClass, level: c.level, expiresOn: c.expiresOn });
    cByDriver.set(c.driverId, arr);
  }

  const cards = drivers
    .map((d) => {
      const lite: DriverLite = { id: d.id, empCode: d.empCode, name: d.name, type: d.type, licenseNo: d.licenseNo, licenseExpiry: d.licenseExpiry, status: d.status };
      return driverScorecard(lite, vByDriver.get(d.id) ?? [], cByDriver.get(d.id) ?? []);
    })
    .sort((a, b) => a.score - b.score);

  // Who is currently assigned to a machine they aren't cleared for?
  const ineligible = assets
    .filter((a) => a.driverId)
    .map((a) => {
      const d = drivers.find((x) => x.id === a.driverId);
      if (!d) return null;
      const lite: DriverLite = { id: d.id, empCode: d.empCode, name: d.name, type: d.type, licenseNo: d.licenseNo, licenseExpiry: d.licenseExpiry, status: d.status };
      const card = cards.find((c) => c.driver.id === d.id)!;
      const el = eligibility(lite, a.assetClass, cByDriver.get(d.id) ?? [], card.score);
      return el.eligible ? null : { asset: a, driver: d, result: el };
    })
    .filter(Boolean) as { asset: (typeof assets)[number]; driver: (typeof drivers)[number]; result: ReturnType<typeof eligibility> }[];

  const expiredLic = cards.filter((c) => c.licenceState === "expired").length;
  const critical = cards.filter((c) => c.band === "critical").length;
  const openViolations = violations.filter((v) => v.status === "OPEN").length;
  const penalties = violations.filter((v) => v.status !== "DISMISSED").reduce((s, v) => s + v.penalty, 0);

  return (
    <div className="space-y-6">
      <Link href="/drivers" className="inline-flex items-center gap-1.5 text-sm font-medium text-brand-600 hover:underline">
        <ArrowLeft className="h-4 w-4" /> Back to Drivers
      </Link>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-ink-900">Driver Safety &amp; Competency</h1>
          <p className="text-sm text-slate-500">
            Scores computed from what actually happened, with old events fading — and machines nobody is cleared to operate
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <CompetencyForm drivers={driverOpts} classes={classOpts} />
          <ViolationForm drivers={driverOpts} assets={assetOpts} />
        </div>
      </div>

      <div className="grid grid-cols-2 gap-4 lg:grid-cols-5">
        <StatCard label="People" value={num(drivers.length)} sub={`${num(competencies.length)} competencies`} accent="brand" icon={<IdCard className="h-5 w-5" />} />
        <StatCard label="Critical Scores" value={num(critical)} sub="below 50" accent="rose" icon={<TriangleAlert className="h-5 w-5" />} />
        <StatCard label="Expired Licences" value={num(expiredLic)} sub="must not be assigned" accent="rose" icon={<Ban className="h-5 w-5" />} />
        <StatCard label="Open Violations" value={num(openViolations)} sub={`${num(violations.length)} total`} accent="amber" icon={<ShieldCheck className="h-5 w-5" />} />
        <StatCard label="Penalties" value={inr(penalties, { compact: true })} sub="levied" accent="violet" icon={<IndianRupee className="h-5 w-5" />} />
      </div>

      {ineligible.length > 0 && (
        <Card className="border-rose-200 p-0">
          <div className="flex items-center gap-2 p-5 pb-3">
            <Ban className="h-5 w-5 text-rose-600" />
            <SectionTitle title="Assigned But Not Eligible" subtitle="These people are currently on machines they are not cleared to operate" />
          </div>
          <div className="divide-y divide-slate-100">
            {ineligible.map(({ asset, driver, result }) => (
              <div key={asset.id} className="px-5 py-3">
                <div className="flex flex-wrap items-center gap-2">
                  <Link href={`/fleet/${asset.id}`} className="font-semibold text-brand-700 hover:underline">{asset.code}</Link>
                  <span className="text-sm text-slate-500">{ASSET_CLASS_LABEL[asset.assetClass] ?? asset.assetClass}</span>
                  <span className="text-sm font-medium text-ink-900">← {driver.name}</span>
                </div>
                <ul className="mt-1 list-inside list-disc text-sm text-rose-700">
                  {result.blockers.map((b, i) => <li key={i}>{b}</li>)}
                </ul>
              </div>
            ))}
          </div>
        </Card>
      )}

      <Card className="p-0">
        <div className="p-5 pb-3">
          <SectionTitle title="Driver Scorecards" subtitle="Lowest score first — points decay over a year so people can recover" />
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-slate-50 text-left text-xs uppercase tracking-wider text-slate-500">
              <tr>
                <th className="px-5 py-3 font-medium">Person</th>
                <th className="px-5 py-3 font-medium">Score</th>
                <th className="px-5 py-3 font-medium">Licence</th>
                <th className="px-5 py-3 font-medium">Cleared For</th>
                <th className="px-5 py-3 text-right font-medium">Violations</th>
                <th className="px-5 py-3 text-right font-medium">Penalties</th>
                <th className="px-5 py-3 font-medium">Flags</th>
              </tr>
            </thead>
            <tbody>
              {cards.map((c) => (
                <tr key={c.driver.id} className="border-t border-slate-100 align-top hover:bg-brand-50/30">
                  <td className="px-5 py-3">
                    <span className="font-semibold text-ink-900">{c.driver.name}</span>
                    <p className="text-xs text-slate-400">{c.driver.empCode} · {c.driver.type}</p>
                  </td>
                  <td className="px-5 py-3">
                    <div className="w-24">
                      <div className="mb-1 flex items-center gap-2">
                        <span className="text-lg font-bold text-ink-900">{c.score}</span>
                        <Badge color={BAND[c.band]}>{c.band}</Badge>
                      </div>
                      <Progress value={c.score} />
                    </div>
                  </td>
                  <td className="px-5 py-3">
                    <span className={c.licenceState === "expired" ? "font-semibold text-rose-600" : c.licenceState === "expiring" ? "font-medium text-amber-600" : "text-slate-600"}>
                      {c.licenceState === "expired" ? `Expired ${Math.abs(c.licenceDays)}d ago` : `${c.licenceDays}d left`}
                    </span>
                    <p className="text-xs text-slate-400">{c.driver.licenseNo}</p>
                  </td>
                  <td className="px-5 py-3">
                    {c.competencies.length ? (
                      <div className="flex max-w-xs flex-wrap gap-1">
                        {c.competencies.map((k) => (
                          <Badge key={k.assetClass} color="bg-slate-100 text-slate-600 ring-slate-500/20">
                            {ASSET_CLASS_LABEL[k.assetClass] ?? k.assetClass}
                          </Badge>
                        ))}
                      </div>
                    ) : <span className="text-xs text-rose-600">none recorded</span>}
                  </td>
                  <td className="px-5 py-3 text-right">
                    <span className="font-medium text-ink-900">{c.violations}</span>
                    {c.recentViolations > 0 && <p className="text-xs text-amber-600">{c.recentViolations} in 90d</p>}
                  </td>
                  <td className="px-5 py-3 text-right text-slate-600">{c.penalties > 0 ? inr(c.penalties, { compact: true }) : "—"}</td>
                  <td className="px-5 py-3">
                    {c.flags.length ? (
                      <ul className="max-w-xs list-inside list-disc text-xs text-slate-500">
                        {c.flags.map((f, i) => <li key={i}>{f}</li>)}
                      </ul>
                    ) : <Badge color="bg-emerald-100 text-emerald-700 ring-emerald-600/20">Clear</Badge>}
                  </td>
                </tr>
              ))}
              {cards.length === 0 && <tr><td colSpan={7} className="px-5 py-10 text-center text-slate-400">No drivers on record.</td></tr>}
            </tbody>
          </table>
        </div>
      </Card>

      <Card className="p-0">
        <div className="p-5 pb-3"><SectionTitle title="Violation Log" subtitle="Dismissed events stop counting toward the score" /></div>
        <div className="max-h-96 overflow-y-auto">
          <table className="w-full text-sm">
            <thead className="sticky top-0 bg-slate-50 text-left text-xs uppercase tracking-wider text-slate-500">
              <tr>
                <th className="px-5 py-2.5 font-medium">Date</th>
                <th className="px-5 py-2.5 font-medium">Person</th>
                <th className="px-5 py-2.5 font-medium">Type</th>
                <th className="px-5 py-2.5 font-medium">Severity</th>
                <th className="px-5 py-2.5 text-right font-medium">Points</th>
                <th className="px-5 py-2.5 font-medium">Machine</th>
                <th className="px-5 py-2.5 text-right font-medium">Penalty</th>
                <th className="px-5 py-2.5 font-medium">Status</th>
                <th className="px-5 py-2.5"></th>
              </tr>
            </thead>
            <tbody>
              {violations.map((v) => (
                <tr key={v.id} className={`border-t border-slate-100 ${v.status === "DISMISSED" ? "opacity-50" : ""}`}>
                  <td className="px-5 py-2.5 whitespace-nowrap text-slate-600">{fmtDate(v.date)}</td>
                  <td className="px-5 py-2.5 font-medium text-ink-900">{v.driver.name}</td>
                  <td className="px-5 py-2.5 text-slate-600">{VIOLATION_LABEL[v.type] ?? v.type}</td>
                  <td className="px-5 py-2.5"><Badge color={SEV[v.severity] ?? SEV.MINOR}>{v.severity}</Badge></td>
                  <td className="px-5 py-2.5 text-right font-medium text-slate-700">{v.points}</td>
                  <td className="px-5 py-2.5 text-slate-600">{v.asset?.code ?? "—"}</td>
                  <td className="px-5 py-2.5 text-right text-slate-600">{v.penalty > 0 ? inr(v.penalty) : "—"}</td>
                  <td className="px-5 py-2.5">
                    <Badge color={v.status === "OPEN" ? "bg-rose-100 text-rose-700 ring-rose-600/20" : v.status === "ACTIONED" ? "bg-emerald-100 text-emerald-700 ring-emerald-600/20" : "bg-slate-100 text-slate-500 ring-slate-400/20"}>
                      {v.status}
                    </Badge>
                  </td>
                  <td className="px-5 py-2.5">
                    <div className="flex items-center justify-end gap-1">
                      <ViolationAction v={{ id: v.id, status: v.status, actionTaken: v.actionTaken, penalty: v.penalty }} />
                      <DeleteRow id={v.id} kind="violation" />
                    </div>
                  </td>
                </tr>
              ))}
              {violations.length === 0 && <tr><td colSpan={9} className="px-5 py-10 text-center text-slate-400">No violations recorded — every driver starts at 100.</td></tr>}
            </tbody>
          </table>
        </div>
      </Card>
    </div>
  );
}
