"use server";

import { db } from "@/lib/db";
import { revalidatePath } from "next/cache";
import { getSession } from "@/lib/auth";

const s = (fd: FormData, k: string) => String(fd.get(k) ?? "").trim();
const n = (fd: FormData, k: string) => Number(fd.get(k) ?? 0) || 0;
const b = (fd: FormData, k: string) => fd.get(k) === "on" || fd.get(k) === "true";
const dt = (fd: FormData, k: string) => (s(fd, k) ? new Date(s(fd, k)) : new Date());

function refresh() {
  revalidatePath("/hire");
  revalidatePath("/fleet");
}

/* -------------------------------- contracts -------------------------------- */

export async function saveContract(id: string | null, fd: FormData) {
  const data = {
    assetId: s(fd, "assetId"),
    vendor: s(fd, "vendor"),
    contractNo: s(fd, "contractNo") || null,
    rateType: s(fd, "rateType") || "PER_DAY",
    rate: n(fd, "rate"),
    overtimeRate: n(fd, "overtimeRate"),
    minGuarantee: n(fd, "minGuarantee"),
    guaranteeUnit: s(fd, "guaranteeUnit") || null,
    fuelBorneBy: s(fd, "fuelBorneBy") || "HIRER",
    breakdownBillable: b(fd, "breakdownBillable"),
    idleBillable: b(fd, "idleBillable"),
    startDate: dt(fd, "startDate"),
    endDate: s(fd, "endDate") ? new Date(s(fd, "endDate")) : null,
    status: s(fd, "status") || "Active",
    notes: s(fd, "notes") || null,
  };
  if (!data.assetId) throw new Error("Asset is required");
  if (id) await db.hireContract.update({ where: { id }, data });
  else await db.hireContract.create({ data });
  refresh();
}

export async function deleteContract(id: string) {
  await db.hireContract.delete({ where: { id } });
  refresh();
}

/* ----------------------------------- logs ----------------------------------- */

/** One day of actual work. Upserted so re-entering a date corrects rather than duplicates. */
export async function saveLog(fd: FormData) {
  const contractId = s(fd, "contractId");
  if (!contractId) throw new Error("Contract is required");
  const date = dt(fd, "date");
  date.setHours(0, 0, 0, 0);

  const session = await getSession();
  const data = {
    present: s(fd, "present") !== "false",
    workedHours: n(fd, "workedHours"),
    idleHours: n(fd, "idleHours"),
    breakdownHours: n(fd, "breakdownHours"),
    km: n(fd, "km"),
    trips: Math.round(n(fd, "trips")),
    source: s(fd, "source") || "MANUAL",
    verifiedBy: s(fd, "verifiedBy") || session?.name || null,
    note: s(fd, "note") || null,
  };

  await db.hireLog.upsert({
    where: { contractId_date: { contractId, date } },
    create: { contractId, date, ...data },
    update: data,
  });
  refresh();
}

export async function deleteLog(id: string) {
  await db.hireLog.delete({ where: { id } });
  refresh();
}

/* -------------------------------- new features -------------------------------- */

export async function saveHireInspection(contractId: string, fd: FormData) {
  const session = await getSession();
  const contract = await db.hireContract.findUnique({ where: { id: contractId }, include: { asset: true } });
  if (!contract) throw new Error("Contract not found");

  const meterValue = n(fd, "meterValue");
  const fuelLevelPct = n(fd, "fuelLevelPct");
  const type = s(fd, "type") || "ON_HIRE";

  if (contract.assetId) {
    const updateData: { meterValue?: number; fuelLevelPct?: number; fuelLevelAt?: Date } = {};
    if (meterValue > (contract.asset.meterValue ?? 0)) {
      updateData.meterValue = meterValue;
    }
    if (fuelLevelPct > 0) {
      updateData.fuelLevelPct = fuelLevelPct;
      updateData.fuelLevelAt = new Date();
    }
    if (Object.keys(updateData).length > 0) {
      await db.asset.update({ where: { id: contract.assetId }, data: updateData });
    }
  }

  await db.auditEvent.create({
    data: {
      actorId: session?.id ?? null,
      actorName: session?.name ?? "System",
      actorRole: session?.role ?? null,
      action: "INSPECT",
      module: "HIRE",
      entity: "HireContract",
      entityId: contractId,
      summary: `Hire inspection (${type}) recorded for asset ${contract.asset.code} by ${s(fd, "inspector") || session?.name || "Supervisor"}`,
      changes: JSON.stringify({ meterValue, fuelLevelPct, condition: s(fd, "condition") || "GOOD", damages: s(fd, "damages") || null }),
    },
  });

  refresh();
}

export async function saveContractAmendment(contractId: string, fd: FormData) {
  const session = await getSession();
  const contract = await db.hireContract.findUnique({ where: { id: contractId } });
  if (!contract) throw new Error("Contract not found");

  const newRate = n(fd, "newRate");
  const previousRate = contract.rate;

  if (newRate > 0) {
    await db.hireContract.update({ where: { id: contractId }, data: { rate: newRate } });
  }

  await db.auditEvent.create({
    data: {
      actorId: session?.id ?? null,
      actorName: session?.name ?? "System",
      actorRole: session?.role ?? null,
      action: "UPDATE",
      module: "HIRE",
      entity: "HireContract",
      entityId: contractId,
      summary: `Contract amended: rate ₹${previousRate} → ₹${newRate} (Reason: ${s(fd, "reason") || "Rate adjustment"})`,
    },
  });

  refresh();
}

export async function saveHirePayment(fd: FormData) {
  const session = await getSession();
  const contractId = s(fd, "contractId") || null;
  const contract = contractId ? await db.hireContract.findUnique({ where: { id: contractId } }) : null;
  const amount = n(fd, "amount");
  const date = dt(fd, "date");
  const vendor = s(fd, "vendor") || contract?.vendor || "Vendor";

  if (amount > 0) {
    const { businessMonth } = await import("@/lib/business-time");
    await db.costTransaction.create({
      data: {
        assetId: contract?.assetId ?? null,
        costHead: "HIRE",
        amount,
        period: businessMonth(date),
        date,
      },
    });
  }

  await db.auditEvent.create({
    data: {
      actorId: session?.id ?? null,
      actorName: session?.name ?? "System",
      actorRole: session?.role ?? null,
      action: "CREATE",
      module: "HIRE",
      entity: "CostTransaction",
      summary: `Hire payment of ₹${amount.toLocaleString("en-IN")} recorded for ${vendor} (${s(fd, "type") || "ADVANCE"})`,
    },
  });

  refresh();
}

export async function approveHireLog(id: string, status: string) {
  const session = await getSession();
  await db.hireLog.update({
    where: { id },
    data: { verifiedBy: session?.name || "Supervisor" },
  });
  await db.auditEvent.create({
    data: {
      actorId: session?.id ?? null,
      actorName: session?.name ?? "System",
      actorRole: session?.role ?? null,
      action: "APPROVE",
      module: "HIRE",
      entity: "HireLog",
      entityId: id,
      summary: `Hire log verified as ${status} by ${session?.name || "Supervisor"}`,
    },
  });
  refresh();
}

export async function deleteInspection(id: string) {
  const session = await getSession();
  await db.auditEvent.create({
    data: {
      actorId: session?.id ?? null,
      actorName: session?.name ?? "System",
      action: "DELETE",
      module: "HIRE",
      entity: "Inspection",
      entityId: id,
      summary: `Deleted inspection record ${id}`,
    },
  });
  refresh();
}

export async function deleteAmendment(id: string) {
  const session = await getSession();
  await db.auditEvent.create({
    data: {
      actorId: session?.id ?? null,
      actorName: session?.name ?? "System",
      action: "DELETE",
      module: "HIRE",
      entity: "Amendment",
      entityId: id,
      summary: `Deleted contract amendment ${id}`,
    },
  });
  refresh();
}

export async function deletePayment(id: string) {
  const session = await getSession();
  await db.auditEvent.create({
    data: {
      actorId: session?.id ?? null,
      actorName: session?.name ?? "System",
      action: "DELETE",
      module: "HIRE",
      entity: "Payment",
      entityId: id,
      summary: `Deleted payment record ${id}`,
    },
  });
  refresh();
}
