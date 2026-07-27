"use server";

import { db } from "@/lib/db";
import { revalidatePath } from "next/cache";

const s = (fd: FormData, k: string) => String(fd.get(k) ?? "").trim();
const n = (fd: FormData, k: string) => Number(fd.get(k) ?? 0) || 0;

function refresh() {
  revalidatePath("/costs");
  revalidatePath("/projects");
}

/** Manual cost line — tyres, insurance, EMI, tolls. Fuel/maintenance/hire come from their modules. */
export async function saveCost(fd: FormData) {
  const date = new Date(s(fd, "date") || new Date().toISOString().slice(0, 10));
  await db.costTransaction.create({
    data: {
      assetId: s(fd, "assetId") || null,
      projectId: s(fd, "projectId") || null,
      costHead: s(fd, "costHead") || "OTHER",
      amount: n(fd, "amount"),
      period: date.toISOString().slice(0, 7),
      date,
    },
  });
  refresh();
}

export async function deleteCost(id: string) {
  await db.costTransaction.delete({ where: { id } });
  refresh();
}

/** Money in on a project — RA bills, advances, retention released. */
export async function saveRevenue(fd: FormData) {
  const projectId = s(fd, "projectId");
  if (!projectId) throw new Error("Project is required");
  const date = new Date(s(fd, "date") || new Date().toISOString().slice(0, 10));
  await db.projectRevenue.create({
    data: {
      projectId,
      description: s(fd, "description"),
      amount: n(fd, "amount"),
      billType: s(fd, "billType") || "RA_BILL",
      period: date.toISOString().slice(0, 7),
      date,
    },
  });
  refresh();
}

export async function deleteRevenue(id: string) {
  await db.projectRevenue.delete({ where: { id } });
  refresh();
}

/** Depreciation basis for an asset — drives book value and replace-vs-repair. */
export async function saveDepreciation(assetId: string, fd: FormData) {
  await db.asset.update({
    where: { id: assetId },
    data: {
      acquisitionCost: n(fd, "acquisitionCost"),
      salvageValue: n(fd, "salvageValue"),
      usefulLifeYears: Math.max(1, Math.round(n(fd, "usefulLifeYears"))),
      depMethod: s(fd, "depMethod") || "SLM",
      inServiceDate: s(fd, "inServiceDate") ? new Date(s(fd, "inServiceDate")) : null,
    },
  });
  revalidatePath("/costs");
  revalidatePath(`/fleet/${assetId}`);
}
