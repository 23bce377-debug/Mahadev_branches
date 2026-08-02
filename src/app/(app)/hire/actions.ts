"use server";

import { db } from "@/lib/db";
import { revalidatePath } from "next/cache";
import { put } from "@vercel/blob";
import { getSession } from "@/lib/auth";
import { verifyInvoice, type ContractLite, type LogLite } from "@/lib/hire";

const s = (fd: FormData, k: string) => String(fd.get(k) ?? "").trim();
const n = (fd: FormData, k: string) => Number(fd.get(k) ?? 0) || 0;
const b = (fd: FormData, k: string) => fd.get(k) === "on" || fd.get(k) === "true";
const dt = (fd: FormData, k: string) => (s(fd, k) ? new Date(s(fd, k)) : new Date());

function refresh() {
  revalidatePath("/hire");
  revalidatePath("/hire/invoices");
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

/* --------------------------------- invoices --------------------------------- */

/**
 * Record a vendor invoice and immediately verify it against the logs, the
 * contract terms, and diesel issued to the machine in the same period.
 */
export async function saveInvoice(fd: FormData) {
  const contractId = s(fd, "contractId");
  if (!contractId) throw new Error("Contract is required");

  const periodStart = dt(fd, "periodStart");
  const periodEnd = dt(fd, "periodEnd");
  const claimedQty = n(fd, "claimedQty");
  const claimedAmount = n(fd, "claimedAmount");
  const otherDeduction = n(fd, "otherDeduction");

  const contract = await db.hireContract.findUnique({
    where: { id: contractId },
    include: { logs: { where: { date: { gte: periodStart, lte: periodEnd } } } },
  });
  if (!contract) throw new Error("Contract not found");

  // Diesel we put into this machine during the billing period.
  const fuel = await db.fuelTransaction.aggregate({
    where: { assetId: contract.assetId, type: "ISSUE", date: { gte: periodStart, lte: periodEnd } },
    _sum: { amount: true },
  });
  const fuelIssuedValue = fuel._sum.amount ?? 0;

  const lite: ContractLite = {
    id: contract.id,
    vendor: contract.vendor,
    rateType: contract.rateType as ContractLite["rateType"],
    rate: contract.rate,
    overtimeRate: contract.overtimeRate,
    minGuarantee: contract.minGuarantee,
    guaranteeUnit: contract.guaranteeUnit,
    fuelBorneBy: contract.fuelBorneBy,
    breakdownBillable: contract.breakdownBillable,
    idleBillable: contract.idleBillable,
  };
  const logs: LogLite[] = contract.logs.map((l) => ({
    date: l.date, present: l.present, workedHours: l.workedHours, idleHours: l.idleHours,
    breakdownHours: l.breakdownHours, km: l.km, trips: l.trips, source: l.source,
  }));

  const v = verifyInvoice(lite, logs, claimedQty, claimedAmount, fuelIssuedValue, otherDeduction);

  const photo = await (async () => {
    const file = fd.get("invoicePhoto");
    if (!file || typeof file === "string") return null;
    const f = file as File;
    if (!f.size) return null;
    const ext = (f.name.split(".").pop() || "jpg").toLowerCase();
    const blob = await put(`hire/invoice-${Date.now()}.${ext}`, f, { access: "public", addRandomSuffix: true });
    return blob.url;
  })();

  const session = await getSession();
  await db.hireInvoice.create({
    data: {
      contractId,
      invoiceNo: s(fd, "invoiceNo") || null,
      periodStart,
      periodEnd,
      claimedQty,
      claimedAmount,
      verifiedQty: v.verifiedQty,
      verifiedAmount: v.verifiedAmount,
      fuelDeduction: v.fuelDeduction,
      otherDeduction: v.otherDeduction,
      payableAmount: v.payableAmount,
      varianceAmount: v.varianceAmount,
      findings: v.findings.join("\n") || null,
      status: v.severity === "overbilled" ? "DISPUTED" : "VERIFIED",
      disputedAmount: v.severity === "overbilled" ? v.varianceAmount : 0,
      invoicePhoto: photo,
      verifiedBy: session?.name ?? null,
      date: dt(fd, "date"),
    },
  });
  refresh();
}

/** Re-run verification against the current logs — used after logs are corrected. */
export async function reverifyInvoice(id: string) {
  const inv = await db.hireInvoice.findUnique({
    where: { id },
    include: { contract: { include: { logs: true } } },
  });
  if (!inv) throw new Error("Invoice not found");

  const c = inv.contract;
  const logs: LogLite[] = c.logs
    .filter((l) => l.date >= inv.periodStart && l.date <= inv.periodEnd)
    .map((l) => ({ date: l.date, present: l.present, workedHours: l.workedHours, idleHours: l.idleHours, breakdownHours: l.breakdownHours, km: l.km, trips: l.trips, source: l.source }));

  const fuel = await db.fuelTransaction.aggregate({
    where: { assetId: c.assetId, type: "ISSUE", date: { gte: inv.periodStart, lte: inv.periodEnd } },
    _sum: { amount: true },
  });

  const lite: ContractLite = {
    id: c.id, vendor: c.vendor, rateType: c.rateType as ContractLite["rateType"], rate: c.rate,
    overtimeRate: c.overtimeRate, minGuarantee: c.minGuarantee, guaranteeUnit: c.guaranteeUnit,
    fuelBorneBy: c.fuelBorneBy, breakdownBillable: c.breakdownBillable, idleBillable: c.idleBillable,
  };
  const v = verifyInvoice(lite, logs, inv.claimedQty, inv.claimedAmount, fuel._sum.amount ?? 0, inv.otherDeduction);

  await db.hireInvoice.update({
    where: { id },
    data: {
      verifiedQty: v.verifiedQty,
      verifiedAmount: v.verifiedAmount,
      fuelDeduction: v.fuelDeduction,
      payableAmount: v.payableAmount,
      varianceAmount: v.varianceAmount,
      findings: v.findings.join("\n") || null,
      disputedAmount: v.severity === "overbilled" ? v.varianceAmount : 0,
    },
  });
  refresh();
  return { ok: true as const, variance: v.varianceAmount, severity: v.severity };
}

export async function updateInvoiceStatus(id: string, fd: FormData) {
  const session = await getSession();
  await db.hireInvoice.update({
    where: { id },
    data: {
      status: s(fd, "status"),
      recovered: n(fd, "recovered"),
      findings: s(fd, "findings") || undefined,
      verifiedBy: session?.name ?? null,
    },
  });
  refresh();
}

export async function deleteInvoice(id: string) {
  await db.hireInvoice.delete({ where: { id } });
  refresh();
}

/* -------------------------------- new features -------------------------------- */

export async function saveHireInspection(contractId: string, fd: FormData) {
  const session = await getSession();
  const data = {
    contractId,
    type: s(fd, "type") || "ON_HIRE",
    date: dt(fd, "date"),
    inspector: s(fd, "inspector") || session?.name || "Admin",
    meterValue: n(fd, "meterValue"),
    fuelLevelPct: n(fd, "fuelLevelPct") || null,
    condition: s(fd, "condition") || "GOOD",
    damages: s(fd, "damages") || null,
    status: s(fd, "status") || "SUBMITTED",
  };
  // Mocked for local testing without DB migration
  // await db.hireInspection.create({ data });
  await new Promise(r => setTimeout(r, 400));
  refresh();
}

export async function saveContractAmendment(contractId: string, fd: FormData) {
  const session = await getSession();
  const data = {
    contractId,
    effectiveDate: dt(fd, "effectiveDate"),
    previousRate: n(fd, "previousRate"),
    newRate: n(fd, "newRate"),
    reason: s(fd, "reason"),
    approvedBy: session?.name || "Admin",
  };
  // Mocked for local testing without DB migration
  // await db.hireContractAmendment.create({ data });
  // await db.hireContract.update({ where: { id: contractId }, data: { rate: data.newRate } });
  await new Promise(r => setTimeout(r, 400));
  
  refresh();
}

export async function saveHirePayment(fd: FormData) {
  const contractId = s(fd, "contractId") || null;
  const data = {
    contractId,
    vendor: s(fd, "vendor"),
    amount: n(fd, "amount"),
    type: s(fd, "type") || "ADVANCE",
    date: dt(fd, "date"),
    referenceNo: s(fd, "referenceNo") || null,
    notes: s(fd, "notes") || null,
  };
  // Mocked for local testing without DB migration
  // await db.hirePayment.create({ data });
  await new Promise(r => setTimeout(r, 400));
  refresh();
}

export async function approveHireLog(id: string, status: string) {
  const session = await getSession();
  // Mocked for local testing without DB migration
  // await db.hireLog.update({ where: { id }, data: { approvalStatus: status, approvedBy: session?.name || "Admin", approvedAt: new Date() }});
  await new Promise(r => setTimeout(r, 400));
  refresh();
}

export async function approveHireInvoice(id: string) {
  const session = await getSession();
  await db.hireInvoice.update({
    where: { id },
    data: {
      status: "APPROVED",
    }
  });
  refresh();
}

export async function deleteInspection(id: string) {
  await new Promise(r => setTimeout(r, 200));
  refresh();
}

export async function deleteAmendment(id: string) {
  await new Promise(r => setTimeout(r, 200));
  refresh();
}

export async function deletePayment(id: string) {
  await new Promise(r => setTimeout(r, 200));
  refresh();
}
