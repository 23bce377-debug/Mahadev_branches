import { db } from "@/lib/db";
import { Card, SectionTitle, Badge, StatCard } from "@/components/ui";
import { AlertRuleEditor, SeedAlertRulesButton, SweepButton } from "@/components/AlertRuleForms";
import { alertStats } from "@/lib/alerts";
import { num, fmtDate } from "@/lib/utils";
import { Bell, TriangleAlert, Clock, ArrowLeft, BellOff } from "lucide-react";
import Link from "next/link";

export const dynamic = "force-dynamic";

const SEV: Record<string, string> = {
  Critical: "bg-rose-100 text-rose-700 ring-rose-600/20",
  Warning: "bg-amber-100 text-amber-700 ring-amber-600/20",
  Info: "bg-slate-100 text-slate-600 ring-slate-500/20",
};

export default async function AlertRulesPage() {
  const [rules, alerts] = await Promise.all([
    db.alertRule.findMany({ orderBy: [{ category: "asc" }, { code: "asc" }] }),
    db.alert.findMany({ take: 500, orderBy: { createdAt: "desc" } }),
  ]);

  const stats = alertStats(alerts.map((a) => ({
    category: a.category, severity: a.severity, status: a.status,
    createdAt: a.createdAt, acknowledgedAt: a.acknowledgedAt, escalatedAt: a.escalatedAt,
  })));

  const grouped = rules.reduce<Record<string, typeof rules>>((acc, r) => { (acc[r.category] ||= []).push(r); return acc; }, {});
  const disabled = rules.filter((r) => !r.enabled).length;

  return (
    <div className="space-y-6">
      <Link href="/alerts" className="inline-flex items-center gap-1.5 text-sm font-medium text-brand-600 hover:underline">
        <ArrowLeft className="h-4 w-4" /> Back to Alerts
      </Link>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-ink-900">Alert Rules &amp; Escalation</h1>
          <p className="text-sm text-slate-500">
            What raises an alert, how loud, and how long it may sit unacknowledged before it is chased
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          {rules.length === 0 && <SeedAlertRulesButton />}
          <SweepButton />
        </div>
      </div>

      <div className="grid grid-cols-2 gap-4 lg:grid-cols-5">
        <StatCard label="Rules" value={num(rules.length)} sub={`${num(disabled)} quieted`} accent="brand" icon={<Bell className="h-5 w-5" />} />
        <StatCard label="Open Alerts" value={num(stats.open)} sub={`${num(stats.critical)} critical`} accent={stats.critical > 0 ? "rose" : "amber"} icon={<TriangleAlert className="h-5 w-5" />} />
        <StatCard label="Escalated" value={num(stats.escalated)} sub="sat too long unacknowledged" accent={stats.escalated > 0 ? "rose" : "emerald"} icon={<Clock className="h-5 w-5" />} />
        <StatCard label="Avg Response" value={stats.avgAckHours != null ? `${stats.avgAckHours.toFixed(1)}h` : "—"} sub="to acknowledge" accent="violet" icon={<Clock className="h-5 w-5" />} />
        <StatCard label="Resolved" value={num(stats.resolved)} sub="closed out" accent="emerald" icon={<BellOff className="h-5 w-5" />} />
      </div>

      {rules.length === 0 && (
        <Card>
          <div className="py-12 text-center">
            <Bell className="mx-auto h-10 w-10 text-slate-300" />
            <p className="mt-3 text-sm font-medium text-ink-900">No alert rules installed</p>
            <p className="mt-1 text-sm text-slate-500">
              Press <strong>Run Alert Sweep</strong> — it installs the rule set on first run, then checks every module for conditions worth raising.
            </p>
          </div>
        </Card>
      )}

      {Object.entries(grouped).map(([cat, list]) => (
        <Card key={cat} className="p-0">
          <div className="p-5 pb-3"><SectionTitle title={cat} subtitle={`${list.length} rule${list.length === 1 ? "" : "s"}`} /></div>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-slate-50 text-left text-xs uppercase tracking-wider text-slate-500">
                <tr>
                  <th className="px-5 py-3 font-medium">Rule</th>
                  <th className="px-5 py-3 font-medium">Severity</th>
                  <th className="px-5 py-3 text-right font-medium">Threshold</th>
                  <th className="px-5 py-3 text-right font-medium">Escalate</th>
                  <th className="px-5 py-3 font-medium">Channels</th>
                  <th className="px-5 py-3 text-right font-medium">Hits</th>
                  <th className="px-5 py-3 font-medium">State</th>
                  <th className="px-5 py-3"></th>
                </tr>
              </thead>
              <tbody>
                {list.map((r) => (
                  <tr key={r.id} className="border-t border-slate-100 align-top hover:bg-brand-50/30">
                    <td className="px-5 py-3">
                      <p className="font-semibold text-ink-900">{r.name}</p>
                      <p className="mt-0.5 max-w-md text-xs text-slate-500">{r.description}</p>
                      <p className="font-mono text-[10px] text-slate-400">{r.code}</p>
                    </td>
                    <td className="px-5 py-3"><Badge color={SEV[r.severity] ?? SEV.Info}>{r.severity}</Badge></td>
                    <td className="px-5 py-3 text-right font-medium text-ink-900">
                      {r.threshold > 0 ? <>{r.threshold}{r.thresholdUnit ? <span className="text-xs font-normal text-slate-400"> {r.thresholdUnit}</span> : null}</> : <span className="text-slate-300">any</span>}
                    </td>
                    <td className="px-5 py-3 text-right text-slate-600">{r.escalateAfterHours}h</td>
                    <td className="px-5 py-3 text-xs text-slate-500">{r.channels.split(",").join(", ").toLowerCase()}</td>
                    <td className="px-5 py-3 text-right text-slate-600">{r.hits || <span className="text-slate-300">0</span>}</td>
                    <td className="px-5 py-3">
                      <Badge color={r.enabled ? "bg-emerald-100 text-emerald-700 ring-emerald-600/20" : "bg-slate-100 text-slate-500 ring-slate-400/20"}>
                        {r.enabled ? "Enabled" : "Quieted"}
                      </Badge>
                    </td>
                    <td className="px-5 py-3 text-right">
                      <AlertRuleEditor rule={{ id: r.id, code: r.code, name: r.name, threshold: r.threshold, thresholdUnit: r.thresholdUnit, severity: r.severity, enabled: r.enabled, escalateAfterHours: r.escalateAfterHours, channels: r.channels }} />
                    </td>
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
