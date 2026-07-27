// M8 — Hire / rental & contractor billing verification.
//
// The control this module provides: a vendor invoice is never approved on the
// vendor's word. Every claimed day, hour, km or trip is checked against what the
// site actually logged, the contract's own terms are applied (minimum guarantee,
// non-billable breakdown time), and any diesel we issued that the vendor is
// contractually meant to bear is deducted.
//
//   payable = min(claimed, supported-by-logs, contract terms) − deductions
//
// The gap between `claimed` and `payable` is the recoverable amount.

export type RateType = "PER_DAY" | "PER_HOUR" | "PER_KM" | "PER_TRIP" | "MONTHLY";

export type ContractLite = {
  id: string;
  vendor: string;
  rateType: RateType;
  rate: number;
  overtimeRate: number;
  minGuarantee: number;
  guaranteeUnit: string | null;
  fuelBorneBy: string;
  breakdownBillable: boolean;
  idleBillable: boolean;
};

export type LogLite = {
  date: Date;
  present: boolean;
  workedHours: number;
  idleHours: number;
  breakdownHours: number;
  km: number;
  trips: number;
  source: string;
};

export const RATE_UNIT: Record<RateType, string> = {
  PER_DAY: "days",
  PER_HOUR: "hours",
  PER_KM: "km",
  PER_TRIP: "trips",
  MONTHLY: "months",
};

/** Label for the quantity a rate type bills on. */
export function unitOf(rateType: string): string {
  return RATE_UNIT[rateType as RateType] ?? "units";
}

/**
 * Billable quantity supported by the site logs, in the contract's own unit.
 *
 * Hours are the subtle case: a machine that was present but idle may still be
 * billable (many hire contracts pay for availability, not utilisation), while
 * breakdown time usually is not. Both are contract flags rather than assumptions.
 */
export function supportedQty(contract: ContractLite, logs: LogLite[]): { qty: number; workedHours: number; presentDays: number; breakdownHours: number; idleHours: number; km: number; trips: number } {
  const present = logs.filter((l) => l.present);
  const presentDays = present.length;
  const workedHours = present.reduce((s, l) => s + l.workedHours, 0);
  const idleHours = present.reduce((s, l) => s + l.idleHours, 0);
  const breakdownHours = logs.reduce((s, l) => s + l.breakdownHours, 0);
  const km = present.reduce((s, l) => s + l.km, 0);
  const trips = present.reduce((s, l) => s + l.trips, 0);

  let qty = 0;
  switch (contract.rateType) {
    case "PER_DAY": {
      // A day with no worked hours and no distance isn't a billable day, even if
      // someone marked the machine "present".
      qty = present.filter((l) => l.workedHours > 0 || l.km > 0 || l.trips > 0 || (contract.idleBillable && l.idleHours > 0)).length;
      break;
    }
    case "PER_HOUR": {
      qty = workedHours + (contract.idleBillable ? idleHours : 0);
      if (contract.breakdownBillable) qty += breakdownHours;
      // Apply the daily minimum guarantee per present day, not to the total.
      if (contract.minGuarantee > 0 && contract.guaranteeUnit === "HOURS_PER_DAY") {
        qty = present.reduce((s, l) => {
          const h = l.workedHours + (contract.idleBillable ? l.idleHours : 0) + (contract.breakdownBillable ? l.breakdownHours : 0);
          return s + Math.max(h, contract.minGuarantee);
        }, 0);
      }
      break;
    }
    case "PER_KM":
      qty = km;
      break;
    case "PER_TRIP":
      qty = trips;
      break;
    case "MONTHLY":
      qty = presentDays > 0 ? 1 : 0;
      break;
  }

  // Monthly-guarantee contracts float the day count up to the guaranteed minimum.
  if (contract.rateType === "PER_DAY" && contract.minGuarantee > 0 && contract.guaranteeUnit === "DAYS_PER_MONTH") {
    qty = Math.max(qty, Math.min(contract.minGuarantee, logs.length));
  }

  return { qty, workedHours, presentDays, breakdownHours, idleHours, km, trips };
}

export type Verification = {
  claimedQty: number;
  claimedAmount: number;
  verifiedQty: number;
  verifiedAmount: number;
  fuelDeduction: number;
  otherDeduction: number;
  payableAmount: number;
  varianceAmount: number; // claimed − payable, positive = overbilled
  unit: string;
  logDays: number;
  findings: string[];
  severity: "ok" | "review" | "overbilled";
};

/**
 * Verify one vendor invoice against the logs, the contract and any fuel we issued.
 * `fuelIssuedValue` is the rupee value of diesel put into this asset during the period.
 */
export function verifyInvoice(
  contract: ContractLite,
  logs: LogLite[],
  claimedQty: number,
  claimedAmount: number,
  fuelIssuedValue: number,
  otherDeduction = 0
): Verification {
  const unit = unitOf(contract.rateType);
  const sup = supportedQty(contract, logs);
  const findings: string[] = [];

  // Never pay for more than the logs support.
  const verifiedQty = Math.min(claimedQty, sup.qty);
  const verifiedAmount = verifiedQty * contract.rate;

  if (logs.length === 0) {
    findings.push("No site logs for this period — the invoice cannot be verified. Do not approve until logs are entered.");
  } else if (claimedQty > sup.qty + 0.001) {
    const gap = claimedQty - sup.qty;
    findings.push(
      `Vendor claims ${claimedQty.toFixed(1)} ${unit} but site logs support only ${sup.qty.toFixed(1)} ${unit} — ${gap.toFixed(1)} ${unit} unsupported.`
    );
  } else if (claimedQty < sup.qty - 0.001) {
    findings.push(`Vendor claimed ${claimedQty.toFixed(1)} ${unit}, less than the ${sup.qty.toFixed(1)} ${unit} logged. Billed in our favour.`);
  }

  if (sup.breakdownHours > 0 && !contract.breakdownBillable) {
    findings.push(`${sup.breakdownHours.toFixed(1)} breakdown hours excluded as non-billable per contract.`);
  }
  if (sup.idleHours > 0 && !contract.idleBillable) {
    findings.push(`${sup.idleHours.toFixed(1)} idle hours excluded as non-billable per contract.`);
  }

  // Rate check — catches a vendor quietly billing above the agreed rate.
  if (claimedQty > 0) {
    const impliedRate = claimedAmount / claimedQty;
    if (impliedRate > contract.rate * 1.01) {
      findings.push(`Invoice implies ₹${impliedRate.toFixed(2)} per ${unit.replace(/s$/, "")} against a contracted ₹${contract.rate.toFixed(2)}.`);
    }
  }

  // Fuel we supplied but the vendor is contractually meant to bear.
  const fuelDeduction = contract.fuelBorneBy === "VENDOR" ? fuelIssuedValue : 0;
  if (fuelDeduction > 0) {
    findings.push(`₹${fuelDeduction.toFixed(0)} of diesel issued to this machine is the vendor's cost under the contract — deducted.`);
  }

  const manualLogs = logs.filter((l) => l.source === "MANUAL").length;
  if (logs.length > 0 && manualLogs === logs.length) {
    findings.push("All logs for this period were entered manually — no GPS or operator-app corroboration.");
  }

  const payableAmount = Math.max(0, verifiedAmount - fuelDeduction - otherDeduction);
  const varianceAmount = claimedAmount - payableAmount;

  let severity: Verification["severity"] = "ok";
  if (logs.length === 0) severity = "review";
  else if (varianceAmount > Math.max(1, claimedAmount * 0.02)) severity = "overbilled";
  else if (findings.length > 0) severity = "review";

  return {
    claimedQty,
    claimedAmount,
    verifiedQty,
    verifiedAmount,
    fuelDeduction,
    otherDeduction,
    payableAmount,
    varianceAmount,
    unit,
    logDays: logs.length,
    findings,
    severity,
  };
}

/** Utilisation of a hired machine — low utilisation on a day-rate contract is money burnt. */
export function utilisation(contract: ContractLite, logs: LogLite[], periodDays: number) {
  const sup = supportedQty(contract, logs);
  const capacityHours = periodDays * 8;
  return {
    presentDays: sup.presentDays,
    periodDays,
    workedHours: sup.workedHours,
    idleHours: sup.idleHours,
    breakdownHours: sup.breakdownHours,
    presencePct: periodDays > 0 ? (sup.presentDays / periodDays) * 100 : 0,
    utilPct: capacityHours > 0 ? (sup.workedHours / capacityHours) * 100 : 0,
  };
}
