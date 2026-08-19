/**
 * The driver app's visual vocabulary.
 *
 * ─────────────────────────────────────────────────────────────────────────────
 * WHY THIS IS SEPARATE FROM `components/ui.tsx`
 *
 * The office UI is read on a desk monitor by someone who uses software all day.
 * This one is read on a mobile phone screen in bright sunlight by a field driver:
 *
 *   • one idea per block, never a complex table,
 *   • every tappable element is at least 56px tall for easy tapping with gloves,
 *   • color carries meaning (red = stop/problem, amber = check/due, green = good/ready),
 *   • 1-tap audio speech assist for reading notices out loud,
 *   • plain, simple, and concise English without technical jargon.
 * ─────────────────────────────────────────────────────────────────────────────
 */
import Link from "next/link";
import * as React from "react";
import { cn } from "@/lib/utils";
import { Card, VehiclePlate } from "@/components/ui";
import { SpeakButton } from "@/components/SpeakButton";
import { DRIVER_MODULES } from "@/lib/navigation";
import type { Tone } from "./_data";
import {
  LayoutDashboard, Truck, Route, Fuel, Wrench, ShieldCheck,
  UserX, TruckIcon, ChevronRight, type LucideIcon, AlertTriangle,
} from "lucide-react";

/* ------------------------------------------------------------------- tones */

export const TONE: Record<Tone, { box: string; text: string; dot: string; chip: string }> = {
  ok: { box: "bg-emerald-50 ring-emerald-300", text: "text-emerald-900", dot: "bg-emerald-600", chip: "bg-emerald-100 text-emerald-900 ring-1 ring-emerald-300" },
  warn: { box: "bg-amber-50 ring-amber-300", text: "text-amber-950", dot: "bg-amber-500", chip: "bg-amber-100 text-amber-950 ring-1 ring-amber-300" },
  bad: { box: "bg-rose-50 ring-rose-300", text: "text-rose-950", dot: "bg-rose-600", chip: "bg-rose-100 text-rose-950 ring-1 ring-rose-300" },
  info: { box: "bg-brand-50 ring-brand-300", text: "text-brand-900", dot: "bg-brand-600", chip: "bg-brand-100 text-brand-900 ring-1 ring-brand-300" },
  muted: { box: "bg-slate-50 ring-slate-300", text: "text-slate-800", dot: "bg-slate-500", chip: "bg-slate-100 text-slate-800 ring-1 ring-slate-300" },
};

/* ------------------------------------------------------------------ header */

const ICONS: Record<string, LucideIcon> = {
  LayoutDashboard, Truck, Route, Fuel, Wrench, ShieldCheck,
};

export function MyHeader({ href, note, regNo }: { href: string; note?: string; regNo?: string }) {
  const item = DRIVER_MODULES.find((m) => m.href === href);
  const Icon = item ? ICONS[item.icon] ?? LayoutDashboard : LayoutDashboard;
  return (
    <header className="flex items-center justify-between gap-3">
      <div className="flex items-center gap-3">
        <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-brand-500 text-white shadow-md shadow-brand-500/20">
          <Icon className="h-6 w-6" />
        </span>
        <div className="min-w-0">
          <h1 className="text-2xl font-extrabold tracking-tight text-ink-900">{item?.label ?? "My Work"}</h1>
          <p className="truncate text-xs font-semibold text-slate-500">{note ?? item?.hint}</p>
        </div>
      </div>
      {regNo && <VehiclePlate plate={regNo} />}
    </header>
  );
}

/* ------------------------------------------------------------ empty states */

export function NotLinked({ loginName }: { loginName: string }) {
  return (
    <Card className="text-center p-6 border-2 border-amber-200 bg-amber-50/40">
      <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-amber-100 text-amber-700 ring-4 ring-amber-100">
        <UserX className="h-8 w-8" />
      </div>
      <h2 className="mt-4 text-xl font-bold text-ink-900">Account Not Connected</h2>
      <p className="mx-auto mt-2 max-w-sm text-base leading-relaxed text-slate-700">
        Your login is not yet connected to your driver profile. Please ask your supervisor to link
        <span className="font-bold text-ink-900"> ({loginName}) </span>
        to your driver record.
      </p>
      <div className="mt-4">
        <SpeakButton
          text={`Your account is not yet connected to your driver record. Please ask your supervisor to connect ${loginName}.`}
          label="Listen"
        />
      </div>
    </Card>
  );
}

export function NoVehicle() {
  return (
    <Card className="text-center p-6 border-2 border-slate-200">
      <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-slate-100 text-slate-600">
        <TruckIcon className="h-8 w-8" />
      </div>
      <h2 className="mt-4 text-xl font-bold text-ink-900">No Vehicle Assigned</h2>
      <p className="mx-auto mt-2 max-w-sm text-sm leading-relaxed text-slate-600">
        Your supervisor will assign a vehicle to you before your shift begins.
      </p>
    </Card>
  );
}

export function Nothing({ children }: { children: React.ReactNode }) {
  return (
    <div className="rounded-2xl border-2 border-dashed border-slate-300 px-4 py-8 text-center text-base font-medium text-slate-600">
      {children}
    </div>
  );
}

/* ------------------------------------------------------------------ blocks */

export function Hero({
  tone,
  label,
  hint,
  meta,
  spokenText,
}: {
  tone: Tone;
  label: string;
  hint: string;
  meta?: string;
  spokenText?: string;
}) {
  const t = TONE[tone];
  return (
    <div className={cn("rounded-3xl px-5 py-6 ring-2 shadow-xs", t.box)}>
      <div className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <span className={cn("h-4 w-4 shrink-0 rounded-full", t.dot)} />
          <p className={cn("text-3xl font-extrabold leading-none tracking-tight", t.text)}>{label}</p>
        </div>
        {spokenText && (
          <SpeakButton text={spokenText} variant="compact" />
        )}
      </div>
      <p className={cn("mt-3 text-base font-bold leading-snug", t.text)}>{hint}</p>
      {meta && <p className="mt-1.5 text-xs font-semibold text-slate-600">{meta}</p>}
    </div>
  );
}

/** A warning worth stopping for — with 1-tap voice playback */
export function Notice({
  tone,
  title,
  lines,
  href,
  cta,
  spokenText,
}: {
  tone: Tone;
  title: string;
  lines?: string[];
  href?: string;
  cta?: string;
  spokenText?: string;
}) {
  const t = TONE[tone];
  const speechNarration = spokenText || `${title}. ${lines ? lines.join(". ") : ""}`;

  return (
    <div className={cn("rounded-3xl p-5 ring-2 shadow-xs", t.box)}>
      <div className="flex items-start justify-between gap-3">
        <div className="flex items-start gap-2.5">
          <AlertTriangle className={cn("h-6 w-6 shrink-0 mt-0.5", tone === "bad" ? "text-rose-600" : "text-amber-600")} />
          <div>
            <p className={cn("text-lg font-extrabold leading-snug", t.text)}>{title}</p>
          </div>
        </div>
        <SpeakButton text={speechNarration} variant="compact" label="Listen" />
      </div>

      {lines && lines.length > 0 && (
        <ul className={cn("mt-3 space-y-1.5 text-sm font-semibold leading-snug pl-2 border-l-2", tone === "bad" ? "border-rose-300" : "border-amber-300", t.text)}>
          {lines.map((l, i) => (
            <li key={i} className="flex gap-2">
              <span aria-hidden>•</span>
              <span>{l}</span>
            </li>
          ))}
        </ul>
      )}

      {href && cta && (
        <Link
          href={href}
          className="mt-4 inline-flex min-h-[50px] items-center justify-center rounded-2xl bg-white px-5 text-sm font-extrabold text-ink-900 shadow-sm ring-1 ring-black/10 active:scale-98"
        >
          {cta}
        </Link>
      )}
    </div>
  );
}

export function Fact({
  label,
  value,
  sub,
  tone,
}: {
  label: string;
  value: string;
  sub?: string;
  tone?: Tone;
}) {
  return (
    <div className="rounded-3xl bg-white p-4 ring-1 ring-slate-200 shadow-xs">
      <p className="text-xs font-bold text-slate-500">{label}</p>
      <p className={cn("mt-1 text-2xl font-extrabold tracking-tight", tone ? TONE[tone].text : "text-ink-900")}>
        {value}
      </p>
      {sub && <p className="mt-0.5 text-xs font-semibold text-slate-500">{sub}</p>}
    </div>
  );
}

export function Row({
  title,
  subtitle,
  right,
  rightSub,
  tone,
  plate,
}: {
  title: string;
  subtitle?: string;
  right?: string;
  rightSub?: string;
  tone?: Tone;
  plate?: string;
}) {
  return (
    <div className="flex min-h-[68px] items-center justify-between gap-3 border-b border-slate-100 px-4 py-3.5 last:border-0 hover:bg-slate-50/50">
      <div className="min-w-0">
        <div className="flex items-center gap-2">
          {plate && <VehiclePlate plate={plate} className="text-xs py-0 px-1.5" />}
          <p className="truncate text-base font-bold text-ink-900">{title}</p>
        </div>
        {subtitle && <p className="truncate text-xs font-medium text-slate-600 mt-0.5">{subtitle}</p>}
      </div>
      {right && (
        <div className="shrink-0 text-right">
          <p className={cn("text-base font-extrabold", tone ? TONE[tone].text : "text-ink-900")}>{right}</p>
          {rightSub && <p className="text-xs font-medium text-slate-500">{rightSub}</p>}
        </div>
      )}
    </div>
  );
}

export function Chip({ tone, children }: { tone: Tone; children: React.ReactNode }) {
  return (
    <span className={cn("inline-flex items-center rounded-full px-3 py-1 text-xs font-extrabold", TONE[tone].chip)}>
      {children}
    </span>
  );
}

export function Tile({
  href,
  label,
  hint,
  badge,
}: {
  href: string;
  label: string;
  hint: string;
  badge?: { tone: Tone; text: string };
}) {
  const item = DRIVER_MODULES.find((m) => m.href === href);
  const Icon = item ? ICONS[item.icon] ?? LayoutDashboard : LayoutDashboard;
  return (
    <Link
      href={href}
      className="flex min-h-[76px] items-center gap-4 rounded-3xl bg-white px-4 py-3.5 ring-1 ring-slate-200 shadow-xs transition-all active:scale-[0.99] active:bg-slate-50"
    >
      <span className="flex h-13 w-13 shrink-0 items-center justify-center rounded-2xl bg-brand-50 text-brand-600 ring-1 ring-brand-100">
        <Icon className="h-7 w-7" />
      </span>
      <span className="min-w-0 flex-1">
        <span className="block text-lg font-extrabold text-ink-900">{label}</span>
        <span className="block truncate text-xs font-semibold text-slate-500">{hint}</span>
      </span>
      {badge && <Chip tone={badge.tone}>{badge.text}</Chip>}
      <ChevronRight className="h-6 w-6 shrink-0 text-slate-400" />
    </Link>
  );
}

export function Screen({ children }: { children: React.ReactNode }) {
  return <div className="mx-auto max-w-xl space-y-5 pb-12 pt-2 px-1">{children}</div>;
}

export function Group({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section>
      <h2 className="mb-2 px-2 text-base font-bold text-slate-700">{title}</h2>
      <div className="overflow-hidden rounded-3xl bg-white ring-1 ring-slate-200 shadow-xs">{children}</div>
    </section>
  );
}
