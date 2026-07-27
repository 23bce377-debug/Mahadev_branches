import { db } from "@/lib/db";
import { StatCard, Card, SectionTitle, Badge, Progress } from "@/components/ui";
import { DriverEntry, DeleteButton } from "@/components/EntryForms";
import { num, fmtDate } from "@/lib/utils";
import { Users, ShieldCheck, Award, TriangleAlert } from "lucide-react";

export const dynamic = "force-dynamic";

function scoreColor(s: number) {
  return s >= 80 ? "text-emerald-600" : s >= 65 ? "text-amber-600" : "text-rose-600";
}

export default async function DriversPage() {
  const drivers = await db.driver.findMany({ orderBy: { safetyScore: "desc" } });

  const operators = drivers.filter((d) => d.type === "OPERATOR").length;
  const avgSafety = Math.round(drivers.reduce((s, d) => s + d.safetyScore, 0) / drivers.length);
  const avgPerf = Math.round(drivers.reduce((s, d) => s + d.performanceScore, 0) / drivers.length);
  const expiringSoon = drivers.filter((d) => (new Date(d.licenseExpiry).getTime() - Date.now()) / 86400000 < 30).length;

  const top = drivers.slice(0, 3);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-ink-900">Drivers &amp; Operators</h1>
          <p className="text-sm text-slate-500">Profiles, licenses, safety &amp; performance scoring</p>
        </div>
        <DriverEntry />
      </div>

      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <StatCard label="Total Workforce" value={num(drivers.length)} sub={`${operators} operators, ${drivers.length - operators} drivers`} accent="brand" icon={<Users className="h-5 w-5" />} />
        <StatCard label="Avg Safety Score" value={`${avgSafety}`} sub="Fleet-wide" accent="emerald" icon={<ShieldCheck className="h-5 w-5" />} />
        <StatCard label="Avg Performance" value={`${avgPerf}`} sub="Fleet-wide" accent="violet" icon={<Award className="h-5 w-5" />} />
        <StatCard label="License Expiring" value={num(expiringSoon)} sub="Within 30 days" accent="amber" icon={<TriangleAlert className="h-5 w-5" />} />
      </div>

      <div className="grid gap-4 lg:grid-cols-3">
        {top.map((d, i) => (
          <Card key={d.id} className="relative overflow-hidden">
            <div className="absolute right-4 top-4 text-3xl">{["🥇", "🥈", "🥉"][i]}</div>
            <p className="text-xs uppercase tracking-wider text-slate-400">Top Performer #{i + 1}</p>
            <p className="mt-1 text-lg font-bold text-ink-900">{d.name}</p>
            <p className="text-xs text-slate-400">{d.empCode} · {d.type}</p>
            <div className="mt-3 grid grid-cols-2 gap-3 text-sm">
              <div><p className="text-xs text-slate-400">Safety</p><p className={`text-lg font-bold ${scoreColor(d.safetyScore)}`}>{d.safetyScore}</p></div>
              <div><p className="text-xs text-slate-400">Performance</p><p className={`text-lg font-bold ${scoreColor(d.performanceScore)}`}>{d.performanceScore}</p></div>
            </div>
          </Card>
        ))}
      </div>

      <Card className="p-0">
        <div className="p-5 pb-3"><SectionTitle title="Workforce Directory" /></div>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-slate-50 text-left text-xs uppercase tracking-wider text-slate-500">
              <tr>
                <th className="px-5 py-3 font-medium">Name</th>
                <th className="px-5 py-3 font-medium">Code</th>
                <th className="px-5 py-3 font-medium">Type</th>
                <th className="px-5 py-3 font-medium">License Expiry</th>
                <th className="px-5 py-3 font-medium">Attendance</th>
                <th className="px-5 py-3 font-medium">Safety</th>
                <th className="px-5 py-3 font-medium">Performance</th>
                <th className="px-5 py-3 font-medium">Actions</th>
              </tr>
            </thead>
            <tbody>
              {drivers.map((d) => {
                const days = (new Date(d.licenseExpiry).getTime() - Date.now()) / 86400000;
                return (
                  <tr key={d.id} className="border-t border-slate-100 hover:bg-brand-50/30">
                    <td className="px-5 py-3 font-medium text-ink-900">{d.name}</td>
                    <td className="px-5 py-3 text-slate-500">{d.empCode}</td>
                    <td className="px-5 py-3"><Badge color={d.type === "OPERATOR" ? "bg-violet-50 text-violet-700 ring-violet-600/20" : "bg-brand-50 text-brand-700 ring-brand-600/20"}>{d.type}</Badge></td>
                    <td className="px-5 py-3">
                      <span className={days < 0 ? "font-medium text-rose-600" : days < 30 ? "font-medium text-amber-600" : "text-slate-600"}>{fmtDate(d.licenseExpiry)}</span>
                    </td>
                    <td className="px-5 py-3">
                      <div className="flex items-center gap-2"><Progress value={d.attendance} className="w-14" /><span className="text-xs text-slate-500">{d.attendance}%</span></div>
                    </td>
                    <td className="px-5 py-3"><span className={`font-bold ${scoreColor(d.safetyScore)}`}>{d.safetyScore}</span></td>
                    <td className="px-5 py-3"><span className={`font-bold ${scoreColor(d.performanceScore)}`}>{d.performanceScore}</span></td>
                    <td className="px-5 py-3">
                      <div className="flex gap-1.5">
                        <DriverEntry driver={{ id: d.id, empCode: d.empCode, name: d.name, phone: d.phone, type: d.type, licenseNo: d.licenseNo, licenseExpiry: new Date(d.licenseExpiry).toISOString(), certifications: d.certifications, safetyScore: d.safetyScore, performanceScore: d.performanceScore, attendance: d.attendance, status: d.status }} />
                        <DeleteButton kind="driver" id={d.id} label={d.name} />
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </Card>
    </div>
  );
}
