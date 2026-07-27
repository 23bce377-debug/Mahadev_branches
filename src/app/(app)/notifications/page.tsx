import { db } from "@/lib/db";
import { StatCard, Card, SectionTitle, Badge } from "@/components/ui";
import { num, fmtDate, ASSET_CLASS_LABEL } from "@/lib/utils";
import { Wrench, TriangleAlert, CalendarClock, ShieldAlert, BellRing } from "lucide-react";
import { PushButton, SendTestPush } from "@/components/PushButton";
import Link from "next/link";

export const dynamic = "force-dynamic";

const DAY = 86400000;

export default async function NotificationsPage() {
  const [assets, breakdowns, expiringDocs] = await Promise.all([
    db.asset.findMany({ where: { serviceDueDate: { not: null } }, include: { project: true } }),
    db.workOrder.findMany({ where: { type: "BREAKDOWN", status: { in: ["Open", "In-Progress"] } }, include: { asset: true }, orderBy: { reportedAt: "desc" } }),
    db.complianceDoc.count({ where: { status: { in: ["Expiring", "Expired"] } } }),
  ]);

  const withDays = assets
    .map((a) => ({ a, days: Math.ceil((new Date(a.serviceDueDate!).getTime() - Date.now()) / DAY) }))
    .sort((x, y) => x.days - y.days);
  const overdue = withDays.filter((x) => x.days < 0);
  const dueSoon = withDays.filter((x) => x.days >= 0 && x.days <= 15);
  const upcoming = withDays.filter((x) => x.days > 15 && x.days <= 45);

  const Row = ({ a, days }: { a: (typeof withDays)[number]["a"]; days: number }) => (
    <Link href={`/fleet/${a.id}`} className="flex items-center justify-between border-b border-slate-50 px-5 py-3 last:border-0 hover:bg-brand-50/30">
      <div className="flex items-center gap-3">
        <div className={`rounded-xl p-2 ${days < 0 ? "bg-rose-50 text-rose-600" : days <= 15 ? "bg-amber-50 text-amber-600" : "bg-sky-50 text-sky-600"}`}>
          <Wrench className="h-5 w-5" />
        </div>
        <div>
          <p className="font-semibold text-ink-900">{a.code} <span className="font-normal text-slate-400">· {a.registrationNo ?? a.name}</span></p>
          <p className="text-xs text-slate-500">{ASSET_CLASS_LABEL[a.assetClass] ?? a.assetClass} · {a.project?.code ?? "—"}</p>
        </div>
      </div>
      <div className="text-right">
        <p className={`text-sm font-bold ${days < 0 ? "text-rose-600" : days <= 15 ? "text-amber-600" : "text-slate-600"}`}>
          {days < 0 ? `${Math.abs(days)} days overdue` : days === 0 ? "Due today" : `in ${days} days`}
        </p>
        <p className="text-xs text-slate-400">Service due {fmtDate(a.serviceDueDate!)}</p>
      </div>
    </Link>
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-ink-900">Notification Centre</h1>
          <p className="text-sm text-slate-500">Service reminders, breakdowns &amp; compliance alerts for your fleet</p>
        </div>
        <div className="flex items-center gap-2">
          <PushButton />
          <SendTestPush />
        </div>
      </div>

      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <StatCard label="Service Overdue" value={num(overdue.length)} sub="Act now" accent="rose" icon={<TriangleAlert className="h-5 w-5" />} />
        <StatCard label="Service Due Soon" value={num(dueSoon.length)} sub="Within 15 days" accent="amber" icon={<CalendarClock className="h-5 w-5" />} />
        <StatCard label="Open Breakdowns" value={num(breakdowns.length)} sub="Needs repair" accent="brand" icon={<Wrench className="h-5 w-5" />} />
        <StatCard label="Docs Expiring" value={num(expiringDocs)} sub="Insurance / permit / fitness" accent="violet" icon={<ShieldAlert className="h-5 w-5" />} />
      </div>

      {overdue.length > 0 && (
        <Card className="p-0">
          <div className="flex items-center gap-2 p-5 pb-3"><TriangleAlert className="h-5 w-5 text-rose-600" /><SectionTitle title="Service Overdue" subtitle="These vehicles have missed their service date" /></div>
          <div>{overdue.map((x) => <Row key={x.a.id} a={x.a} days={x.days} />)}</div>
        </Card>
      )}

      <Card className="p-0">
        <div className="flex items-center gap-2 p-5 pb-3"><CalendarClock className="h-5 w-5 text-amber-600" /><SectionTitle title="Service Due Soon (15 days)" /></div>
        {dueSoon.length === 0 ? <p className="px-5 pb-5 text-sm text-slate-400">Nothing due in the next 15 days.</p> : <div>{dueSoon.map((x) => <Row key={x.a.id} a={x.a} days={x.days} />)}</div>}
      </Card>

      <div className="grid gap-4 lg:grid-cols-2">
        <Card className="p-0">
          <div className="flex items-center gap-2 p-5 pb-3"><Wrench className="h-5 w-5 text-brand-600" /><SectionTitle title="Open Breakdowns" /></div>
          {breakdowns.length === 0 ? <p className="px-5 pb-5 text-sm text-slate-400">No active breakdowns.</p> : (
            <div>{breakdowns.map((w) => (
              <Link key={w.id} href="/maintenance" className="flex items-center justify-between border-b border-slate-50 px-5 py-3 last:border-0 hover:bg-brand-50/30">
                <div><p className="font-semibold text-ink-900">{w.asset?.code} <span className="font-normal text-slate-400">· {w.woNo}</span></p><p className="text-xs text-slate-500">{w.description}</p></div>
                <Badge color="bg-rose-100 text-rose-700 ring-rose-600/20">{w.status}</Badge>
              </Link>
            ))}</div>
          )}
        </Card>
        <Card className="p-0">
          <div className="flex items-center gap-2 p-5 pb-3"><CalendarClock className="h-5 w-5 text-sky-600" /><SectionTitle title="Upcoming Service (16–45 days)" /></div>
          {upcoming.length === 0 ? <p className="px-5 pb-5 text-sm text-slate-400">Nothing upcoming.</p> : <div>{upcoming.slice(0, 10).map((x) => <Row key={x.a.id} a={x.a} days={x.days} />)}</div>}
        </Card>
      </div>
    </div>
  );
}
