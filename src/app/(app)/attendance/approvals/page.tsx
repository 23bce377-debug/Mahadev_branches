import React from "react";
import { SupervisorAttendanceApproval } from "@/components/SupervisorAttendanceApproval";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";

export const metadata = {
  title: "Supervisor Attendance Approvals | FleetView ERP",
  description: "Supervisor verification queue for driver check-ins, GPS proofs, selfies, safety checklists & working hours.",
};

export default function SupervisorApprovalsPage() {
  return (
    <div className="space-y-6">
      <div>
        <Link
          href="/attendance"
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-brand-600 hover:underline mb-2"
        >
          <ArrowLeft className="h-3.5 w-3.5" /> Back to Attendance Register
        </Link>
        <h1 className="text-2xl font-bold tracking-tight text-ink-900">Supervisor Attendance Approvals</h1>
        <p className="text-sm text-slate-500">
          Verify driver check-in selfies, GPS location proofs, safety checklist passes, overtime hours & approve shift logs.
        </p>
      </div>

      <SupervisorAttendanceApproval />
    </div>
  );
}
