import { PersonnelSection } from "@/components/sections/PersonnelSection";
import { ComplianceSection } from "@/components/sections/ComplianceSection";

export const dynamic = "force-dynamic";

export default async function DocumentsMasterPage() {
  return (
    <div className="space-y-10">
      <PersonnelSection />
      <hr className="border-slate-200" />
      <ComplianceSection />
    </div>
  );
}