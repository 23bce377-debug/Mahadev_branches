/**
 * "My Work" — the driver's home screen, and the only page most of them will
 * ever open.
 *
 * The question it answers is the one asked at the start of a shift: can I take
 * this vehicle out, and what does somebody need to know about it? Everything
 * that could stop the truck at a check post or on the hard shoulder is at the
 * top; the rest is a list of doors to walk through.
 *
 * Every query below hangs off `access.driverId`. There is deliberately no code
 * path that reads the fleet.
 */
import { requirePage } from "@/lib/access";
import { fmtDate } from "@/lib/utils";
import {
  myBasics, latestIgnition, vehicleState, whereIsIt, myTrips, todaysTrips,
  myShift, myServiceDue, myPersonDocs, myVehicleDocs, type DocRow,
} from "./_data";
import { MyHeader, NotLinked, NoVehicle, Screen, Hero, Notice, Fact, Tile } from "./_ui";

export const dynamic = "force-dynamic";

export default async function MyWorkPage() {
  const access = await requirePage("my.work");
  const { driver, vehicle } = await myBasics(access);

  if (!driver) {
    return (
      <Screen>
        <MyHeader href="/my" />
        <NotLinked loginName={access.session.name} />
      </Screen>
    );
  }

  const now = new Date();

  // Only the driver's own rows are ever fetched — their trips, their shift,
  // their papers, and the one vehicle assigned to them.
  const [trips, shift, ignition, personDocs] = await Promise.all([
    myTrips(driver.id, 30),
    myShift(driver.id, now),
    vehicle ? latestIgnition(vehicle.id) : Promise.resolve(null),
    myPersonDocs(driver, now),
  ]);

  const [place, service, vehicleDocs] = await Promise.all([
    vehicle ? whereIsIt(vehicle) : Promise.resolve(""),
    vehicle ? myServiceDue(vehicle, now) : Promise.resolve([]),
    vehicle ? myVehicleDocs(vehicle.id, now) : Promise.resolve([]),
  ]);

  const today = todaysTrips(trips, now);
  const todayKm = today.reduce((sum, t) => sum + t.distanceKm, 0);

  const overdue = service.filter((s) => s.status === "overdue");
  const dueSoon = service.filter((s) => s.status === "due");

  // Papers a driver would be stopped for, and papers about to become that.
  const allDocs = [...personDocs, ...vehicleDocs];
  const expired = allDocs.filter((d) => d.state === "expired" || d.state === "missing");
  const expiring = allDocs.filter((d) => d.state === "expiring");

  const state = vehicle ? vehicleState(vehicle, ignition, now) : null;

  return (
    <Screen>
      <MyHeader
        href="/my"
        note={`${driver.name.split(" ")[0]} · ${fmtDate(now)}`}
        regNo={vehicle?.registrationNo ?? undefined}
      />

      {!vehicle && <NoVehicle />}

      {vehicle && state && (
        <>
          <Hero
            tone={state.tone}
            label={state.label}
            hint={state.hint}
            meta={`${vehicle.registrationNo ?? vehicle.code} · ${place}`}
            spokenText={`Vehicle status: ${state.label}. ${state.hint}`}
          />

          <div className="grid grid-cols-2 gap-3">
            <Fact
              label="Today's Trips"
              value={String(today.length)}
              sub={today.length === 0 ? "No trips recorded today" : undefined}
            />
            <Fact
              label="Distance Today"
              value={`${Math.round(todayKm)} km`}
            />
          </div>
        </>
      )}

      <Fact
        label="Duty Status"
        value={shift.label}
        sub={shift.detail}
        tone={shift.tone}
      />

      {/* Critical warnings with 1-Tap Audio Playback in English */}
      {expired.length > 0 && (
        <Notice
          tone="bad"
          title="Vehicle Documents Incomplete — Do Not Move Vehicle"
          lines={expired.map(docLine)}
          href="/my/documents"
          cta="See Documents"
          spokenText="Warning! Vehicle documents are expired or missing. Do not move the vehicle. Contact your supervisor."
        />
      )}

      {overdue.length > 0 && (
        <Notice
          tone="bad"
          title="Service Overdue"
          lines={overdue.map((s) => `${s.task} — ${s.label}`)}
          href="/my/service"
          cta="See Service"
          spokenText="Attention: Vehicle service is overdue. Please report to the workshop."
        />
      )}

      {overdue.length === 0 && dueSoon.length > 0 && (
        <Notice
          tone="warn"
          title="Service Due Soon"
          lines={dueSoon.map((s) => `${s.task} — ${s.label}`)}
          href="/my/service"
          cta="See Service"
          spokenText="Notice: Vehicle maintenance service is due soon."
        />
      )}

      {expired.length === 0 && expiring.length > 0 && (
        <Notice
          tone="warn"
          title="Documents Expiring Soon"
          lines={expiring.map(docLine)}
          href="/my/documents"
          cta="See Documents"
          spokenText="Notice: Some vehicle compliance documents are expiring soon."
        />
      )}

      <nav className="space-y-3 pt-1">
        <Tile
          href="/my/vehicle"
          label="My Vehicle"
          hint={vehicle ? (vehicle.registrationNo ?? vehicle.code) : "No vehicle yet"}
        />
        <Tile
          href="/my/trips"
          label="My Trips"
          hint={`${trips.length} recent trips recorded`}
        />
        <Tile
          href="/my/fuel"
          label="Fuel Entry"
          hint="Record fuel fill & meter photos"
        />
        <Tile
          href="/my/service"
          label="Service & Repairs"
          hint="Check maintenance schedule and report defects"
          badge={overdue.length > 0 ? { tone: "bad", text: `${overdue.length} Due` } : undefined}
        />
        <Tile
          href="/my/documents"
          label="My Documents"
          hint="Driving license and vehicle compliance"
          badge={expired.length > 0 ? { tone: "bad", text: `${expired.length} Expired` } : undefined}
        />
      </nav>
    </Screen>
  );
}

/** One line of plain warning per document, with the number of days spelled out. */
function docLine(d: DocRow): string {
  if (d.state === "missing") return `${d.label} — Missing record`;
  if (d.state === "expired") return `${d.label} — Expired ${Math.abs(d.days ?? 0)} days ago`;
  return `${d.label} — ${d.days} days remaining`;
}
