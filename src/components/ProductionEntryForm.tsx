"use client";

import React, { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Card, SectionTitle } from "@/components/ui";
import {
  Boxes,
  Truck,
  FolderKanban,
  Clock,
  CheckCircle2,
  User,
  Loader2,
  Calendar,
  Layers,
} from "lucide-react";
import { saveProduction } from "@/app/(app)/production/actions";
import { useToast } from "@/components/Toast";

type Opt = { id: string; label: string };

const MATERIALS = ["Earth", "GSB", "WMM", "Aggregate", "Sand", "Bitumen", "Debris", "Concrete", "Other"];

export function ProductionEntryForm({
  assets = [],
  projects = [],
  drivers = [],
}: {
  assets?: Opt[];
  projects?: Opt[];
  drivers?: Opt[];
}) {
  const router = useRouter();
  const toast = useToast();
  const [pending, start] = useTransition();

  const [assetId, setAssetId] = useState(assets[0]?.id ?? "");
  const [projectId, setProjectId] = useState(projects[0]?.id ?? "");
  const [driverId, setDriverId] = useState(drivers[0]?.id ?? "");
  const [date, setDate] = useState(new Date().toISOString().slice(0, 10));
  const [shift, setShift] = useState<"DAY" | "NIGHT">("DAY");
  const [material, setMaterial] = useState("Earth");

  const [outputType, setOutputType] = useState<"TONNES" | "VOLUME" | "TRIPS">("TONNES");
  const [outputVal, setOutputVal] = useState<number | "">(120);
  const [workedHours, setWorkedHours] = useState<number | "">(8);
  const [idleHours, setIdleHours] = useState<number | "">(1);
  const [leadKm, setLeadKm] = useState<number | "">(5);
  const [remarks, setRemarks] = useState("");

  const [submitted, setSubmitted] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (pending) return;

    const newErrors: Record<string, string> = {};

    if (!assetId) {
      newErrors.assetId = "Please select a vehicle / machine.";
    }

    const qty = Number(outputVal);
    const hrs = Number(workedHours);
    const idle = Number(idleHours);

    if (outputVal === "" || isNaN(qty) || qty < 0) {
      newErrors.outputVal = "Please enter a valid output quantity (0 or greater).";
    }

    if (workedHours === "" || isNaN(hrs) || hrs <= 0) {
      newErrors.workedHours = "Working hours must be greater than 0.";
    } else if (hrs > 24) {
      newErrors.workedHours = "Daily working hours cannot exceed 24 hours.";
    }

    if (idleHours !== "" && (isNaN(idle) || idle < 0 || idle > 24)) {
      newErrors.idleHours = "Idle hours must be between 0 and 24.";
    }

    if (Object.keys(newErrors).length > 0) {
      setErrors(newErrors);
      return;
    }

    setErrors({});

    const fd = new FormData();
    fd.set("assetId", assetId);
    fd.set("projectId", projectId);
    fd.set("driverId", driverId);
    fd.set("date", date);
    fd.set("shift", shift);
    fd.set("material", material);
    fd.set("workedHours", String(hrs));
    fd.set("idleHours", String(idle || 0));
    fd.set("leadKm", String(Number(leadKm) || 0));
    fd.set("source", "MANUAL");
    fd.set("note", remarks);

    if (outputType === "TONNES") {
      fd.set("tonnage", String(qty));
    } else if (outputType === "VOLUME") {
      fd.set("volumeM3", String(qty));
    } else if (outputType === "TRIPS") {
      fd.set("trips", String(Math.round(qty)));
    }

    start(async () => {
      try {
        await saveProduction(fd);
        setSubmitted(true);
        toast.success("✓ Production log saved successfully", `${qty} ${outputType.toLowerCase()} recorded`);
        router.refresh();
      } catch (err: unknown) {
        const msg = err instanceof Error ? err.message : "Failed to record production log.";
        setErrors({ form: msg });
        toast.error("Save failed", msg);
      }
    });
  };

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <Card className="p-6 md:p-8 animate-fade-up">
        <SectionTitle
          title="Daily Construction Production Entry"
          subtitle="Supervisor portal to record daily site output, machine working hours & productivity."
        />

        {submitted ? (
          <div className="my-8 rounded-2xl bg-emerald-50 p-6 text-center border border-emerald-200 space-y-4">
            <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-emerald-100 text-emerald-600">
              <CheckCircle2 className="h-8 w-8" />
            </div>
            <h3 className="text-xl font-bold text-emerald-900">Production Log Recorded Successfully!</h3>
            <p className="text-sm text-emerald-700 max-w-md mx-auto">
              The entry has been appended to the live productivity dashboard and site ledger.
            </p>
            <button
              onClick={() => setSubmitted(false)}
              className="mt-2 inline-flex items-center gap-2 rounded-xl bg-emerald-600 px-6 py-2.5 text-sm font-bold text-white hover:bg-emerald-700 shadow-md"
            >
              Log Another Entry
            </button>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-6 mt-6">
            {errors.form && (
              <div className="rounded-xl border border-rose-200 bg-rose-50 p-3 text-xs font-semibold text-rose-700">
                {errors.form}
              </div>
            )}

            {/* Section 1: Date & Shift */}
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label className="block text-xs font-semibold uppercase text-slate-600 mb-1.5 flex items-center gap-1.5">
                  <Calendar className="h-4 w-4 text-brand-600" /> Work Date *
                </label>
                <input
                  type="date"
                  value={date}
                  onChange={(e) => setDate(e.target.value)}
                  required
                  className="w-full rounded-xl border border-slate-300 p-3 text-sm font-medium text-slate-900 focus:border-brand-500 focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold uppercase text-slate-600 mb-1.5">
                  Shift *
                </label>
                <select
                  value={shift}
                  onChange={(e) => setShift(e.target.value as "DAY" | "NIGHT")}
                  className="w-full rounded-xl border border-slate-300 p-3 text-sm font-medium text-slate-900 focus:border-brand-500 focus:outline-none"
                >
                  <option value="DAY">☀️ Day Shift</option>
                  <option value="NIGHT">🌙 Night Shift</option>
                </select>
              </div>
            </div>

            {/* Section 2: Machine & Project */}
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label className="block text-xs font-semibold uppercase text-slate-600 mb-1.5 flex items-center gap-1.5">
                  <Truck className="h-4 w-4 text-brand-600" /> Vehicle / Equipment *
                </label>
                <select
                  value={assetId}
                  onChange={(e) => setAssetId(e.target.value)}
                  required
                  className={`w-full rounded-xl border p-3 text-sm font-medium text-slate-900 focus:outline-none ${
                    errors.assetId ? "border-rose-500 bg-rose-50" : "border-slate-300 focus:border-brand-500"
                  }`}
                >
                  <option value="">— Select Machine —</option>
                  {assets.map((a) => (
                    <option key={a.id} value={a.id}>
                      {a.label}
                    </option>
                  ))}
                </select>
                {errors.assetId && <p className="mt-1 text-xs text-rose-600">{errors.assetId}</p>}
              </div>

              <div>
                <label className="block text-xs font-semibold uppercase text-slate-600 mb-1.5 flex items-center gap-1.5">
                  <FolderKanban className="h-4 w-4 text-brand-600" /> Project / Site
                </label>
                <select
                  value={projectId}
                  onChange={(e) => setProjectId(e.target.value)}
                  className="w-full rounded-xl border border-slate-300 p-3 text-sm font-medium text-slate-900 focus:border-brand-500 focus:outline-none"
                >
                  <option value="">— Unassigned —</option>
                  {projects.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.label}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {/* Section 3: Driver & Material */}
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label className="block text-xs font-semibold uppercase text-slate-600 mb-1.5 flex items-center gap-1.5">
                  <User className="h-4 w-4 text-brand-600" /> Operator / Driver
                </label>
                <select
                  value={driverId}
                  onChange={(e) => setDriverId(e.target.value)}
                  className="w-full rounded-xl border border-slate-300 p-3 text-sm font-medium text-slate-900 focus:border-brand-500 focus:outline-none"
                >
                  <option value="">— None / Auto —</option>
                  {drivers.map((d) => (
                    <option key={d.id} value={d.id}>
                      {d.label}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold uppercase text-slate-600 mb-1.5 flex items-center gap-1.5">
                  <Layers className="h-4 w-4 text-brand-600" /> Material Type
                </label>
                <select
                  value={material}
                  onChange={(e) => setMaterial(e.target.value)}
                  className="w-full rounded-xl border border-slate-300 p-3 text-sm font-medium text-slate-900 focus:border-brand-500 focus:outline-none"
                >
                  {MATERIALS.map((m) => (
                    <option key={m} value={m}>
                      {m}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {/* Section 4: Output Type & Quantity */}
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label className="block text-xs font-semibold uppercase text-slate-600 mb-1.5 flex items-center gap-1.5">
                  <Boxes className="h-4 w-4 text-brand-600" /> Output Metric Type *
                </label>
                <select
                  value={outputType}
                  onChange={(e) => setOutputType(e.target.value as "TONNES" | "VOLUME" | "TRIPS")}
                  className="w-full rounded-xl border border-slate-300 p-3 text-sm font-medium text-slate-900 focus:border-brand-500 focus:outline-none"
                >
                  <option value="TONNES">Tonnage (Tonnes / t)</option>
                  <option value="VOLUME">Volume (Cubic Metres / m³)</option>
                  <option value="TRIPS">Total Trips (Count)</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold uppercase text-slate-600 mb-1.5">
                  Output Quantity *
                </label>
                <input
                  type="number"
                  step="0.1"
                  placeholder="e.g. 120"
                  value={outputVal}
                  onChange={(e) => setOutputVal(e.target.value ? Number(e.target.value) : "")}
                  className={`w-full rounded-xl border p-3 text-sm font-semibold focus:outline-none ${
                    errors.outputVal ? "border-rose-500 bg-rose-50" : "border-slate-300 focus:border-brand-500"
                  }`}
                />
                {errors.outputVal && <p className="mt-1 text-xs text-rose-600">{errors.outputVal}</p>}
              </div>
            </div>

            {/* Section 5: Hours & Haul Lead */}
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
              <div>
                <label className="block text-xs font-semibold uppercase text-slate-600 mb-1.5 flex items-center gap-1.5">
                  <Clock className="h-4 w-4 text-brand-600" /> Worked Hours *
                </label>
                <input
                  type="number"
                  step="0.1"
                  placeholder="e.g. 8.0"
                  value={workedHours}
                  onChange={(e) => setWorkedHours(e.target.value ? Number(e.target.value) : "")}
                  className={`w-full rounded-xl border p-3 text-sm font-semibold focus:outline-none ${
                    errors.workedHours ? "border-rose-500 bg-rose-50" : "border-slate-300 focus:border-brand-500"
                  }`}
                />
                {errors.workedHours && <p className="mt-1 text-xs text-rose-600">{errors.workedHours}</p>}
              </div>

              <div>
                <label className="block text-xs font-semibold uppercase text-slate-600 mb-1.5 flex items-center gap-1.5">
                  <Clock className="h-4 w-4 text-slate-400" /> Idle Hours
                </label>
                <input
                  type="number"
                  step="0.1"
                  placeholder="e.g. 1.0"
                  value={idleHours}
                  onChange={(e) => setIdleHours(e.target.value ? Number(e.target.value) : "")}
                  className="w-full rounded-xl border border-slate-300 p-3 text-sm font-semibold focus:border-brand-500 focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold uppercase text-slate-600 mb-1.5 flex items-center gap-1.5">
                  <Truck className="h-4 w-4 text-slate-400" /> Haul Lead (km)
                </label>
                <input
                  type="number"
                  step="0.1"
                  placeholder="e.g. 5.0"
                  value={leadKm}
                  onChange={(e) => setLeadKm(e.target.value ? Number(e.target.value) : "")}
                  className="w-full rounded-xl border border-slate-300 p-3 text-sm font-semibold focus:border-brand-500 focus:outline-none"
                />
              </div>
            </div>

            {/* Section 6: Remarks */}
            <div>
              <label className="block text-xs font-semibold uppercase text-slate-600 mb-1.5">
                Supervisor Remarks / Notes
              </label>
              <textarea
                rows={2}
                placeholder="Notes on quarry source, chainage, weather delays..."
                value={remarks}
                onChange={(e) => setRemarks(e.target.value)}
                className="w-full rounded-xl border border-slate-300 p-3 text-sm focus:border-brand-500 focus:outline-none"
              />
            </div>

            <button
              type="submit"
              disabled={pending}
              className="w-full py-4 rounded-xl bg-brand-600 text-white font-bold text-base hover:bg-brand-700 shadow-xl shadow-brand-500/25 transition-all disabled:opacity-60 flex items-center justify-center gap-2 cursor-pointer"
            >
              {pending && <Loader2 className="h-5 w-5 animate-spin" />}
              {pending ? "Saving Daily Log…" : "Submit Daily Production Log"}
            </button>
          </form>
        )}
      </Card>
    </div>
  );
}
