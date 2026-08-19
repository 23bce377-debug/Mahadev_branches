import { cn } from "@/lib/utils";
import * as React from "react";

export function Card({ className, children }: { className?: string; children: React.ReactNode }) {
  return <div className={cn("card p-5", className)}>{children}</div>;
}

export function Badge({
  children,
  className,
  color,
}: {
  children: React.ReactNode;
  className?: string;
  color?: string;
}) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-bold ring-1 ring-inset shadow-2xs",
        color ?? "bg-slate-100 text-slate-700 ring-slate-400/30",
        className
      )}
    >
      {children}
    </span>
  );
}

/**
 * Standardized yellow vehicle registration number plate.
 * Physical visual reference for drivers and field operators.
 */
export function VehiclePlate({
  plate,
  className,
}: {
  plate: string;
  className?: string;
}) {
  return (
    <span
      className={cn(
        "inline-flex items-center justify-center rounded-lg border-2 border-slate-900 bg-amber-300 px-2.5 py-0.5 font-mono text-sm font-extrabold tracking-wide text-slate-950 shadow-xs select-all",
        className
      )}
    >
      {plate}
    </span>
  );
}

export function SectionTitle({
  title,
  subtitle,
  action,
}: {
  title: string;
  subtitle?: string;
  action?: React.ReactNode;
}) {
  return (
    <div className="mb-4 flex flex-wrap items-end justify-between gap-3">
      <div>
        <h2 className="text-lg font-bold text-ink-900">{title}</h2>
        {subtitle && <p className="mt-0.5 text-xs font-medium text-slate-600">{subtitle}</p>}
      </div>
      {action}
    </div>
  );
}

export function StatCard({
  label,
  value,
  sub,
  icon,
  accent = "brand",
  trend,
}: {
  label: string;
  value: string;
  sub?: string;
  icon?: React.ReactNode;
  accent?: "brand" | "emerald" | "rose" | "amber" | "violet";
  trend?: { dir: "up" | "down"; value: string; good?: boolean };
}) {
  const accents: Record<string, string> = {
    brand: "from-brand-500/10 to-brand-500/0 text-brand-700",
    emerald: "from-emerald-500/10 to-emerald-500/0 text-emerald-700",
    rose: "from-rose-500/10 to-rose-500/0 text-rose-700",
    amber: "from-amber-500/10 to-amber-500/0 text-amber-700",
    violet: "from-violet-500/10 to-violet-500/0 text-violet-700",
  };
  return (
    <div className="card relative overflow-hidden p-5 animate-fade-up">
      <div className={cn("absolute inset-x-0 top-0 h-20 bg-gradient-to-b", accents[accent])} />
      <div className="relative flex items-start justify-between">
        <div>
          <p className="text-sm font-semibold text-slate-700">{label}</p>
          <p className="mt-1 text-2xl font-extrabold tracking-tight text-ink-900">{value}</p>
          {sub && <p className="mt-0.5 text-xs font-medium text-slate-500">{sub}</p>}
        </div>
        {icon && (
          <div className={cn("rounded-xl bg-white p-2 shadow-sm ring-1 ring-black/10", accents[accent])}>
            {icon}
          </div>
        )}
      </div>
      {trend && (
        <p
          className={cn(
            "relative mt-3 inline-flex items-center gap-1 text-xs font-bold",
            trend.good ? "text-emerald-700" : "text-rose-700"
          )}
        >
          {trend.dir === "up" ? "▲" : "▼"} {trend.value}
        </p>
      )}
    </div>
  );
}

export function Progress({ value, className }: { value: number; className?: string }) {
  const color = value >= 75 ? "bg-emerald-600" : value >= 50 ? "bg-amber-500" : "bg-rose-500";
  return (
    <div className={cn("h-2.5 w-full overflow-hidden rounded-full bg-slate-200", className)}>
      <div className={cn("h-full rounded-full transition-all", color)} style={{ width: `${Math.min(100, value)}%` }} />
    </div>
  );
}

export function EmptyState({
  icon: Icon,
  title,
  description,
  action,
  className,
}: {
  icon?: React.ComponentType<{ className?: string }>;
  title: string;
  description: string;
  action?: React.ReactNode;
  className?: string;
}) {
  return (
    <div
      className={cn(
        "flex flex-col items-center justify-center rounded-3xl border-2 border-dashed border-slate-300 bg-white/70 p-8 text-center sm:p-12",
        className
      )}
    >
      {Icon && (
        <div className="mb-3.5 flex h-14 w-14 items-center justify-center rounded-2xl bg-brand-50 text-brand-700 shadow-sm ring-1 ring-brand-200">
          <Icon className="h-7 w-7" />
        </div>
      )}
      <h3 className="text-base font-bold text-ink-900">{title}</h3>
      <p className="mt-1 max-w-sm text-xs font-medium text-slate-600 leading-relaxed">{description}</p>
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}
