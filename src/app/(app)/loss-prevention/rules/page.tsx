import { db } from "@/lib/db";
import { Card, SectionTitle, Badge } from "@/components/ui";
import { RuleEditor, SeedRulesButton } from "@/components/LossForms";
import { fmtDate } from "@/lib/utils";
import { ArrowLeft, SlidersHorizontal } from "lucide-react";
import Link from "next/link";

export const dynamic = "force-dynamic";

const SEV: Record<string, string> = {
  HIGH: "bg-rose-100 text-rose-700 ring-rose-600/20",
  MEDIUM: "bg-amber-100 text-amber-700 ring-amber-600/20",
  LOW: "bg-slate-100 text-slate-600 ring-slate-500/20",
};
const DOMAIN_LABEL: Record<string, string> = {
  FUEL: "Fuel", HIRE: "Hire / vendor", MAINTENANCE: "Maintenance", METER: "Meter", COMPLIANCE: "Compliance", TRIP: "Trips",
};

export default async function RulesPage() {
  const rules = await db.controlRule.findMany({ orderBy: [{ domain: "asc" }, { severity: "asc" }, { code: "asc" }] });

  const grouped = rules.reduce<Record<string, typeof rules>>((acc, r) => {
    (acc[r.domain] ||= []).push(r);
    return acc;
  }, {});

  return (
    <div className="space-y-6">
      <Link href="/loss-prevention" className="inline-flex items-center gap-1.5 text-sm font-medium text-brand-600 hover:underline">
        <ArrowLeft className="h-4 w-4" /> Back to Loss Prevention
      </Link>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-ink-900">Control Rule Library</h1>
          <p className="text-sm text-slate-500">
            The rules that decide what counts as a signal. Thresholds are data, so they can be tuned per site without a redeploy.
          </p>
        </div>
        <SeedRulesButton />
      </div>

      {rules.length === 0 && (
        <Card>
          <div className="py-12 text-center">
            <SlidersHorizontal className="mx-auto h-10 w-10 text-slate-300" />
            <p className="mt-3 text-sm font-medium text-ink-900">No rules installed</p>
            <p className="mt-1 text-sm text-slate-500">Press <strong>Install Rule Library</strong> to load the shipped control set.</p>
          </div>
        </Card>
      )}

      {Object.entries(grouped).map(([domain, list]) => (
        <Card key={domain} className="p-0">
          <div className="p-5 pb-3">
            <SectionTitle title={DOMAIN_LABEL[domain] ?? domain} subtitle={`${list.length} rule${list.length === 1 ? "" : "s"}`} />
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-slate-50 text-left text-xs uppercase tracking-wider text-slate-500">
                <tr>
                  <th className="px-5 py-3 font-medium">Rule</th>
                  <th className="px-5 py-3 font-medium">Severity</th>
                  <th className="px-5 py-3 text-right font-medium">Threshold</th>
                  <th className="px-5 py-3 text-right font-medium">Hits</th>
                  <th className="px-5 py-3 font-medium">State</th>
                  <th className="px-5 py-3 font-medium">Updated</th>
                  <th className="px-5 py-3"></th>
                </tr>
              </thead>
              <tbody>
                {list.map((r) => (
                  <tr key={r.id} className="border-t border-slate-100 align-top hover:bg-brand-50/30">
                    <td className="px-5 py-3">
                      <p className="font-semibold text-ink-900">{r.name}</p>
                      <p className="mt-0.5 max-w-md text-xs text-slate-500">{r.description}</p>
                      <p className="mt-0.5 font-mono text-[11px] text-slate-400">{r.code}</p>
                    </td>
                    <td className="px-5 py-3"><Badge color={SEV[r.severity] ?? SEV.LOW}>{r.severity}</Badge></td>
                    <td className="px-5 py-3 text-right font-medium text-ink-900">
                      {r.threshold > 0 ? <>{r.threshold}{r.thresholdUnit ? <span className="text-xs font-normal text-slate-400"> {r.thresholdUnit}</span> : null}</> : <span className="text-slate-300">any</span>}
                    </td>
                    <td className="px-5 py-3 text-right font-medium text-slate-600">{r.hits || <span className="text-slate-300">0</span>}</td>
                    <td className="px-5 py-3">
                      <div className="flex flex-col gap-1">
                        <Badge color={r.enabled ? "bg-emerald-100 text-emerald-700 ring-emerald-600/20" : "bg-slate-100 text-slate-500 ring-slate-400/20"}>{r.enabled ? "Enabled" : "Disabled"}</Badge>
                        {r.enabled && !r.autoCase && <Badge color="bg-amber-100 text-amber-700 ring-amber-600/20">Detect only</Badge>}
                      </div>
                    </td>
                    <td className="px-5 py-3 text-xs text-slate-400">{fmtDate(r.updatedAt)}</td>
                    <td className="px-5 py-3 text-right"><RuleEditor rule={{ id: r.id, code: r.code, name: r.name, threshold: r.threshold, thresholdUnit: r.thresholdUnit, severity: r.severity, enabled: r.enabled, autoCase: r.autoCase }} /></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      ))}
    </div>
  );
}
