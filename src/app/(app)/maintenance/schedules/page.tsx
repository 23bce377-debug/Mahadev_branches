import { db } from "@/lib/db";
import { Card, SectionTitle, Badge, StatCard, Progress } from "@/components/ui";
import { ScheduleForm, SeedPmButton, RaiseWoButton, CompleteWoForm, DeleteRow } from "@/components/MaintTyreForms";
import { pmDue, reliability, type ScheduleLite, type WoLite } from "@/lib/maintenance";
import { inr, num, fmtDate, ASSET_CLASS_LABEL } from "@/lib/utils";
import { CalendarClock, TriangleAlert, Wrench, Activity, IndianRupee, ArrowLeft } from "lucide-react";
import Link from "next/link";

export const dynamic = "force-dynamic";

const WINDOW_DAYS = 365;

const DUE_BADGE: Record<string, string> = {
  overdue: "bg-rose-100 text-rose-700 ring-rose-600/20",
  due: "bg-amber-100 text-amber-700 ring-amber-600/20",
  upcoming: "bg-sky-100 text-sky-700 ring-sky-600/20",
  ok: "bg-emerald-100 text-emerald-700 ring-emerald-600/20",
};
const DUE_LABEL: Record<string, string> = { overdue: "Overdue", due: "Due now", upcoming: "Coming up", ok: "OK" };

export default async function SchedulesPage() {
  const since = new Date(); since.setDate(since.getDate() - WINDOW_DAYS);

  const [schedules, assets, openWos, allWos] = await Promise.all([
    db.maintenanceSchedule.findMany({ where: { active: true }, include: { asset: true }, orderBy: { taskName: "asc" } }),
    db.asset.findMany({ orderBy: { code: "asc" } }),
    db.workOrder.findMany({ where: { status: { in: ["Open", "In-Progress"] } }, include: { asset: true, lines: true, checklist: true }, orderBy: { reportedAt: "desc" } }),
    db.workOrder.findMany({ where: { reportedAt: { gte: since } } }),
  ]);

  const assetOpts = assets.map((a) => ({ id: a.id, label: `${a.code} — ${a.registrationNo ?? a.name}` }));
  const classOpts = Object.entries(ASSET_CLASS_LABEL).map(([value, label]) => ({ value, label }));

  const rel = reliability(
    allWos.map((w): WoLite => ({ id: w.id, type: w.type, status: w.status, totalCost: w.totalCost, downtimeHrs: w.downtimeHrs, reportedAt: w.reportedAt, completedAt: w.completedAt })),
    WINDOW_DAYS
  );

  const dues = schedules
    .filter((s) => s.asset)
    .map((s) => {
      const meterIsHours = s.asset!.primaryMeter === "SMU";
      const lite: ScheduleLite = {
        id: s.id, taskName: s.taskName, intervalKm: s.intervalKm, intervalHours: s.intervalHours,
        intervalDays: s.intervalDays, lastDoneMeter: s.lastDoneMeter, lastDoneDate: s.lastDoneDate, estimatedCost: s.estimatedCost,
      };
      return { schedule: s, due: pmDue(lite, s.asset!.meterValue, meterIsHours) };
    })
    .sort((a, b) => b.due.progressPct - a.due.progressPct);

  const overdue = dues.filter((d) => d.due.status === "overdue");
  const dueNow = dues.filter((d) => d.due.status === "due");
  const upcoming = dues.filter((d) => d.due.status === "upcoming");
  const forecastCost = [...overdue, ...dueNow].reduce((s, d) => s + d.schedule.estimatedCost, 0);

  return (
    <div className="space-y-6">
      <Link href="/maintenance" className="inline-flex items-center gap-1.5 text-sm font-medium text-brand-600 hover:underline">
        <ArrowLeft className="h-4 w-4" /> Back to Maintenance
      </Link>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-ink-900">Preventive Maintenance</h1>
          <p className="text-sm text-slate-500">
            Due-ness driven by whichever trips first — kilometres, engine-hours or calendar days
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          {schedules.length === 0 && <SeedPmButton />}
          <ScheduleForm assets={assetOpts} classes={classOpts} />
        </div>
      </div>

      <div className="grid grid-cols-2 gap-4 lg:grid-cols-5">
        <StatCard label="Overdue" value={num(overdue.length)} sub="past interval" accent="rose" icon={<TriangleAlert className="h-5 w-5" />} />
        <StatCard label="Due Now" value={num(dueNow.length)} sub={`${num(upcoming.length)} coming up`} accent="amber" icon={<CalendarClock className="h-5 w-5" />} />
        <StatCard label="Forecast Spend" value={inr(forecastCost, { compact: true })} sub="overdue + due tasks" accent="brand" icon={<IndianRupee className="h-5 w-5" />} />
        <StatCard label="Planned Ratio" value={`${rel.plannedRatio.toFixed(0)}%`} sub={`${rel.breakdowns} breakdowns / 12mo`} accent={rel.plannedRatio >= 60 ? "emerald" : "amber"} icon={<Activity className="h-5 w-5" />} />
        <StatCard
          label="MTBF / MTTR"
          value={rel.mtbfDays ? `${rel.mtbfDays.toFixed(0)}d` : "—"}
          sub={rel.mttrHours ? `${rel.mttrHours.toFixed(1)}h to repair` : "no breakdowns"}
          accent="violet"
          icon={<Wrench className="h-5 w-5" />}
        />
      </div>

      {schedules.length === 0 && (
        <Card>
          <div className="py-12 text-center">
            <CalendarClock className="mx-auto h-10 w-10 text-slate-300" />
            <p className="mt-3 text-sm font-medium text-ink-900">No PM schedules yet</p>
            <p className="mt-1 text-sm text-slate-500">
              Press <strong>Install PM Templates</strong> to apply standard service tasks to every matching machine, anchored to its current meter.
            </p>
          </div>
        </Card>
      )}

      {dues.length > 0 && (
        <Card className="p-0">
          <div className="p-5 pb-3">
            <SectionTitle title="Service Due Board" subtitle="Most urgent first — raise a work order straight from a due task" />
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-slate-50 text-left text-xs uppercase tracking-wider text-slate-500">
                <tr>
                  <th className="px-5 py-3 font-medium">Machine</th>
                  <th className="px-5 py-3 font-medium">Task</th>
                  <th className="px-5 py-3 font-medium">Interval</th>
                  <th className="px-5 py-3 font-medium">Progress</th>
                  <th className="px-5 py-3 font-medium">Remaining</th>
                  <th className="px-5 py-3 text-right font-medium">Est. Cost</th>
                  <th className="px-5 py-3 font-medium">Status</th>
                  <th className="px-5 py-3"></th>
                </tr>
              </thead>
              <tbody>
                {dues.slice(0, 80).map(({ schedule: s, due }) => (
                  <tr key={s.id} className="border-t border-slate-100 hover:bg-brand-50/30">
                    <td className="px-5 py-3">
                      <Link href={`/fleet/${s.assetId}`} className="font-semibold text-brand-700 hover:underline">{s.asset!.code}</Link>
                      <p className="text-xs text-slate-400">
                        {s.asset!.primaryMeter === "SMU" ? `${num(s.asset!.meterValue)} hrs` : `${num(s.asset!.meterValue)} km`}
                      </p>
                    </td>
                    <td className="px-5 py-3 font-medium text-ink-900">{s.taskName}</td>
                    <td className="px-5 py-3 text-xs text-slate-500">
                      {[s.intervalKm ? `${num(s.intervalKm)} km` : null, s.intervalHours ? `${num(s.intervalHours)} hrs` : null, s.intervalDays ? `${s.intervalDays} days` : null].filter(Boolean).join(" · ") || "—"}
                    </td>
                    <td className="px-5 py-3">
                      <div className="w-28">
                        <Progress value={Math.min(100, due.progressPct)} />
                        <p className="mt-0.5 text-xs text-slate-400">{due.progressPct.toFixed(0)}%</p>
                      </div>
                    </td>
                    <td className={`px-5 py-3 text-sm ${due.status === "overdue" ? "font-semibold text-rose-600" : "text-slate-600"}`}>{due.label}</td>
                    <td className="px-5 py-3 text-right text-slate-600">{s.estimatedCost ? inr(s.estimatedCost, { compact: true }) : "—"}</td>
                    <td className="px-5 py-3"><Badge color={DUE_BADGE[due.status]}>{DUE_LABEL[due.status]}</Badge></td>
                    <td className="px-5 py-3">
                      <div className="flex items-center justify-end gap-2">
                        {(due.status === "overdue" || due.status === "due") && <RaiseWoButton scheduleId={s.id} />}
                        <DeleteRow id={s.id} kind="schedule" />
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      )}

      <Card className="p-0">
        <div className="p-5 pb-3">
          <SectionTitle title={`Open Work Orders (${openWos.length})`} subtitle="Job cards with their labour and parts lines" />
        </div>
        <div className="divide-y divide-slate-100">
          {openWos.map((w) => {
            const criticalOpen = w.checklist.filter((c) => c.critical && !c.done).length;
            return (
              <div key={w.id} className="p-5">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-mono text-xs text-slate-400">{w.woNo}</span>
                      <Link href={`/fleet/${w.assetId}`} className="font-bold text-brand-700 hover:underline">{w.asset.code}</Link>
                      <Badge color={w.type === "BREAKDOWN" ? "bg-rose-100 text-rose-700 ring-rose-600/20" : w.type === "PM" ? "bg-emerald-100 text-emerald-700 ring-emerald-600/20" : "bg-sky-100 text-sky-700 ring-sky-600/20"}>{w.type}</Badge>
                      <Badge color="bg-slate-100 text-slate-600 ring-slate-500/20">{w.status}</Badge>
                      {criticalOpen > 0 && <Badge color="bg-rose-100 text-rose-700 ring-rose-600/20">{criticalOpen} critical unticked</Badge>}
                    </div>
                    <p className="mt-1 font-medium text-ink-900">{w.description}</p>
                    <p className="mt-0.5 text-xs text-slate-500">
                      Reported {fmtDate(w.reportedAt)} · {inr(w.totalCost)} · {w.downtimeHrs}h downtime
                      {w.technician ? ` · ${w.technician}` : ""}
                    </p>
                  </div>
                  <CompleteWoForm wo={{ id: w.id, woNo: w.woNo, laborCost: w.laborCost, partsCost: w.partsCost, downtimeHrs: w.downtimeHrs, meterAtService: w.meterAtService }} />
                </div>

                {w.lines.length > 0 && (
                  <div className="mt-3 overflow-x-auto rounded-lg ring-1 ring-slate-100">
                    <table className="w-full text-sm">
                      <thead className="bg-slate-50 text-left text-xs uppercase tracking-wider text-slate-500">
                        <tr>
                          <th className="px-4 py-2 font-medium">Kind</th>
                          <th className="px-4 py-2 font-medium">Description</th>
                          <th className="px-4 py-2 font-medium">Part No.</th>
                          <th className="px-4 py-2 text-right font-medium">Qty</th>
                          <th className="px-4 py-2 text-right font-medium">Rate</th>
                          <th className="px-4 py-2 text-right font-medium">Amount</th>
                          <th className="px-4 py-2"></th>
                        </tr>
                      </thead>
                      <tbody>
                        {w.lines.map((l) => (
                          <tr key={l.id} className="border-t border-slate-100">
                            <td className="px-4 py-2 text-slate-600">{l.kind}</td>
                            <td className="px-4 py-2 font-medium text-ink-900">{l.description}</td>
                            <td className="px-4 py-2 text-slate-500">{l.partNo ?? "—"}</td>
                            <td className="px-4 py-2 text-right text-slate-600">{l.qty}</td>
                            <td className="px-4 py-2 text-right text-slate-600">{inr(l.rate)}</td>
                            <td className="px-4 py-2 text-right font-medium text-ink-900">{inr(l.amount)}</td>
                            <td className="px-4 py-2 text-right"><DeleteRow id={l.id} kind="woline" /></td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}

                {w.checklist.length > 0 && (
                  <ul className="mt-3 space-y-1.5">
                    {w.checklist.map((c) => (
                      <li key={c.id} className="flex items-center gap-2 text-sm">
                        <span className={`inline-block h-2 w-2 rounded-full ${c.done ? "bg-emerald-500" : c.critical ? "bg-rose-500" : "bg-slate-300"}`} />
                        <span className={c.done ? "text-slate-400 line-through" : "text-slate-700"}>{c.task}</span>
                        {c.critical && !c.done && <Badge color="bg-rose-100 text-rose-700 ring-rose-600/20">critical</Badge>}
                        {c.doneBy && <span className="text-xs text-slate-400">— {c.doneBy}</span>}
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            );
          })}
          {openWos.length === 0 && <p className="py-10 text-center text-sm text-slate-400">No open work orders.</p>}
        </div>
      </Card>
    </div>
  );
}
