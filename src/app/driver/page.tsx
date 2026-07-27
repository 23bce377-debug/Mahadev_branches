import { db } from "@/lib/db";
import { getSession } from "@/lib/auth";
import { redirect } from "next/navigation";
import { DriverFuelWizard } from "@/components/DriverFuelWizard";
import { LocationGate } from "@/components/LocationGate";
import { getDieselRate } from "@/lib/settings";

export const dynamic = "force-dynamic";

export default async function DriverPortal() {
  const user = await getSession();
  if (!user) redirect("/login");

  const [assets, baseProject, recent, dieselRate] = await Promise.all([
    db.asset.findMany({ orderBy: { code: "asc" } }),
    db.project.findFirst({ orderBy: { code: "asc" } }),
    db.fuelTransaction.findMany({ where: { type: "ISSUE" }, orderBy: { date: "desc" }, take: 6, include: { asset: true } }),
    getDieselRate(),
  ]);

  const vehicles = assets.map((a) => ({ id: a.id, code: a.code, regNo: a.registrationNo, name: a.name }));
  const recentData = recent.map((f) => ({
    id: f.id, code: f.asset?.code ?? "—", regNo: f.asset?.registrationNo ?? null,
    qty: Math.round(f.quantity), date: f.date.toISOString(), odo: f.odometerPhoto, pump: f.pumpPhoto,
  }));

  return (
    <LocationGate>
      <DriverFuelWizard vehicles={vehicles} driverName={user.name} recent={recentData} defaultProjectId={baseProject?.id ?? null} dieselRate={dieselRate} />
    </LocationGate>
  );
}
