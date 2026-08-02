import React from "react";
import { AttendanceDashboard } from "@/components/AttendanceDashboard";
import { SectionTitle } from "@/components/ui";
import Link from "next/link";
import { UserCheck, ShieldCheck, QrCode } from "lucide-react";

export const metadata = {
  title: "Driver Attendance | FleetView ERP",
  description: "Comprehensive driver attendance dashboard, daily check-in logs and shift tracking.",
};

export default function DriverAttendancePage() {
  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-ink-900">Driver & Operator Attendance</h1>
          <p className="text-sm text-slate-500">
            Real-time daily duty register, shift status, check-in verification & supervisor tracking.
          </p>
        </div>

        <div className="flex items-center gap-3">
          <Link
            href="/driver/checkin"
            className="inline-flex items-center gap-2 rounded-xl bg-brand-500 px-4 py-2.5 text-sm font-bold text-white hover:bg-brand-600 shadow-md shadow-brand-500/20"
          >
            <QrCode className="h-4 w-4" /> Driver Check-In Workflow
          </Link>
          <Link
            href="/attendance/approvals"
            className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-bold text-slate-700 hover:bg-slate-50 shadow-sm"
          >
            <ShieldCheck className="h-4 w-4 text-emerald-600" /> Supervisor Approvals
          </Link>
        </div>
      </div>

      <AttendanceDashboard />
    </div>
  );
}
