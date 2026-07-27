"use client";

import { useState, useTransition } from "react";
import { Badge } from "@/components/ui";
import { SEVERITY_COLOR, timeAgo, cn } from "@/lib/utils";
import { updateAlert } from "@/app/(app)/alerts/actions";
import { Check, Eye, Fuel, Wrench, ShieldAlert, MapPin, User, Clock } from "lucide-react";

type Alert = {
  id: string;
  category: string;
  severity: string;
  title: string;
  message: string;
  status: string;
  createdAt: string;
  assetCode?: string | null;
};

const CAT_ICON: Record<string, React.ElementType> = {
  Fuel: Fuel,
  Maintenance: Wrench,
  Compliance: ShieldAlert,
  Geofence: MapPin,
  Driver: User,
  Idle: Clock,
};

export function AlertsClient({ alerts }: { alerts: Alert[] }) {
  const [cat, setCat] = useState("ALL");
  const [status, setStatus] = useState("Open");
  const [pending, startTransition] = useTransition();

  const categories = [...new Set(alerts.map((a) => a.category))];
  const filtered = alerts.filter((a) => (cat === "ALL" || a.category === cat) && (status === "ALL" || a.status === status));

  const chip = (active: boolean) =>
    cn("rounded-full px-3 py-1 text-xs font-medium ring-1 ring-inset transition-colors",
      active ? "bg-ink-900 text-white ring-ink-900" : "bg-white text-slate-600 ring-slate-200 hover:bg-slate-50");

  return (
    <div>
      <div className="mb-4 flex flex-wrap items-center gap-2">
        <button onClick={() => setCat("ALL")} className={chip(cat === "ALL")}>All categories</button>
        {categories.map((c) => (<button key={c} onClick={() => setCat(c)} className={chip(cat === c)}>{c}</button>))}
        <div className="ml-auto flex gap-2">
          {["Open", "Acknowledged", "Resolved", "ALL"].map((s) => (<button key={s} onClick={() => setStatus(s)} className={chip(status === s)}>{s}</button>))}
        </div>
      </div>

      <div className="space-y-2.5">
        {filtered.map((a) => {
          const Icon = CAT_ICON[a.category] ?? ShieldAlert;
          return (
            <div key={a.id} className={cn("card flex items-start gap-4 p-4 transition-opacity", pending && "opacity-60")}>
              <div className={cn("rounded-xl p-2.5", a.severity === "Critical" ? "bg-rose-50 text-rose-600" : a.severity === "Warning" ? "bg-amber-50 text-amber-600" : "bg-sky-50 text-sky-600")}>
                <Icon className="h-5 w-5" />
              </div>
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2">
                  <p className="font-semibold text-ink-900">{a.title}</p>
                  <Badge color={SEVERITY_COLOR[a.severity]}>{a.severity}</Badge>
                  <Badge>{a.category}</Badge>
                  {a.status !== "Open" && <Badge color="bg-emerald-100 text-emerald-700 ring-emerald-600/20">{a.status}</Badge>}
                </div>
                <p className="mt-0.5 text-sm text-slate-600">{a.message}</p>
                <p className="mt-1 text-xs text-slate-400">{timeAgo(a.createdAt)}{a.assetCode ? ` · ${a.assetCode}` : ""}</p>
              </div>
              {a.status === "Open" && (
                <div className="flex shrink-0 gap-2">
                  <button onClick={() => startTransition(() => updateAlert(a.id, "Acknowledged"))} className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs font-medium text-slate-600 hover:bg-slate-50">
                    <Eye className="h-3.5 w-3.5" /> Ack
                  </button>
                  <button onClick={() => startTransition(() => updateAlert(a.id, "Resolved"))} className="inline-flex items-center gap-1 rounded-lg bg-emerald-500 px-2.5 py-1.5 text-xs font-medium text-white hover:bg-emerald-600">
                    <Check className="h-3.5 w-3.5" /> Resolve
                  </button>
                </div>
              )}
              {a.status === "Acknowledged" && (
                <button onClick={() => startTransition(() => updateAlert(a.id, "Resolved"))} className="inline-flex shrink-0 items-center gap-1 rounded-lg bg-emerald-500 px-2.5 py-1.5 text-xs font-medium text-white hover:bg-emerald-600">
                  <Check className="h-3.5 w-3.5" /> Resolve
                </button>
              )}
            </div>
          );
        })}
        {filtered.length === 0 && <div className="card p-10 text-center text-slate-400">No alerts match these filters.</div>}
      </div>
    </div>
  );
}
