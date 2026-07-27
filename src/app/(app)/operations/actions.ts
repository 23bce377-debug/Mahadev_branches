"use server";

import { db } from "@/lib/db";
import { revalidatePath } from "next/cache";
import { getSession } from "@/lib/auth";
import { audit } from "@/app/(app)/admin/actions";

const s = (fd: FormData, k: string) => String(fd.get(k) ?? "").trim();
const n = (fd: FormData, k: string) => Number(fd.get(k) ?? 0) || 0;

function refresh() {
  revalidatePath("/operations");
  revalidatePath("/projects");
  revalidatePath("/fleet");
}

/* ---------------------------------- sites ---------------------------------- */

export async function saveSite(id: string | null, fd: FormData) {
  const projectId = s(fd, "projectId");
  if (!projectId) throw new Error("Project is required");
  const data = {
    projectId,
    code: s(fd, "code"),
    name: s(fd, "name"),
    type: s(fd, "type") || "WORK_FRONT",
    lat: n(fd, "lat"),
    lng: n(fd, "lng"),
    radiusM: n(fd, "radiusM") || 500,
    address: s(fd, "address") || null,
    active: fd.get("active") == null ? true : fd.get("active") === "on",
  };
  if (!data.code || !data.name) throw new Error("Site code and name are required");
  if (id) await db.site.update({ where: { id }, data });
  else await db.site.create({ data });
  await audit({ action: id ? "UPDATE" : "CREATE", module: "PROJECT", entity: "Site", summary: `Site ${data.code} — ${data.name}` });
  refresh();
}

export async function deleteSite(id: string) {
  await db.site.delete({ where: { id } });
  refresh();
}

export async function saveEquipmentPlan(fd: FormData) {
  const projectId = s(fd, "projectId");
  const assetClass = s(fd, "assetClass");
  if (!projectId || !assetClass) throw new Error("Project and machine class are required");
  const data = {
    plannedCount: Math.max(0, Math.round(n(fd, "plannedCount"))),
    fromDate: s(fd, "fromDate") ? new Date(s(fd, "fromDate")) : new Date(),
    toDate: s(fd, "toDate") ? new Date(s(fd, "toDate")) : null,
    budgetPerDay: n(fd, "budgetPerDay"),
    notes: s(fd, "notes") || null,
  };
  await db.equipmentPlan.upsert({
    where: { projectId_assetClass: { projectId, assetClass } },
    create: { projectId, assetClass, ...data },
    update: data,
  });
  refresh();
}

export async function deleteEquipmentPlan(id: string) {
  await db.equipmentPlan.delete({ where: { id } });
  refresh();
}

/* ------------------------------- allocations ------------------------------- */

export async function saveAllocation(fd: FormData) {
  const assetId = s(fd, "assetId");
  const projectId = s(fd, "projectId");
  if (!assetId || !projectId) throw new Error("Asset and project are required");
  const session = await getSession();

  const alloc = await db.allocation.create({
    data: {
      assetId, projectId,
      siteId: s(fd, "siteId") || null,
      fromDate: s(fd, "fromDate") ? new Date(s(fd, "fromDate")) : new Date(),
      toDate: s(fd, "toDate") ? new Date(s(fd, "toDate")) : null,
      status: s(fd, "status") || "PLANNED",
      purpose: s(fd, "purpose") || null,
      ratePerDay: n(fd, "ratePerDay"),
      allocatedBy: session?.name ?? null,
      notes: s(fd, "notes") || null,
    },
  });

  // An ACTIVE allocation is the operational truth, so mirror it onto the asset.
  if (alloc.status === "ACTIVE") {
    await db.asset.update({ where: { id: assetId }, data: { projectId } });
  }
  await audit({ action: "CREATE", module: "OPERATIONS", entity: "Allocation", entityId: alloc.id, summary: `Asset allocated to project` });
  refresh();
}

export async function updateAllocationStatus(id: string, fd: FormData) {
  const status = s(fd, "status");
  const alloc = await db.allocation.update({
    where: { id },
    data: {
      status,
      toDate: s(fd, "toDate") ? new Date(s(fd, "toDate")) : undefined,
      releasedOn: status === "RELEASED" ? new Date() : null,
      notes: s(fd, "notes") || undefined,
    },
  });
  if (status === "ACTIVE") await db.asset.update({ where: { id: alloc.assetId }, data: { projectId: alloc.projectId } });
  if (status === "RELEASED") await db.asset.update({ where: { id: alloc.assetId }, data: { projectId: null } });
  await audit({ action: "UPDATE", module: "OPERATIONS", entity: "Allocation", entityId: id, summary: `Allocation set to ${status}` });
  refresh();
}

export async function deleteAllocation(id: string) {
  await db.allocation.delete({ where: { id } });
  refresh();
}

/* ------------------------------ mobilisation ------------------------------ */

export async function saveMobilization(fd: FormData) {
  const assetId = s(fd, "assetId");
  if (!assetId) throw new Error("Asset is required");
  const session = await getSession();

  await db.mobilizationOrder.create({
    data: {
      assetId,
      fromProjectId: s(fd, "fromProjectId") || null,
      toProjectId: s(fd, "toProjectId") || null,
      requestedDate: s(fd, "requestedDate") ? new Date(s(fd, "requestedDate")) : new Date(),
      transportMode: s(fd, "transportMode") || "SELF_DRIVE",
      transporter: s(fd, "transporter") || null,
      distanceKm: n(fd, "distanceKm"),
      cost: n(fd, "cost"),
      status: s(fd, "status") || "REQUESTED",
      requestedBy: session?.name ?? null,
      notes: s(fd, "notes") || null,
    },
  });
  refresh();
}

export async function updateMobilization(id: string, fd: FormData) {
  const status = s(fd, "status");
  const order = await db.mobilizationOrder.update({
    where: { id },
    data: {
      status,
      dispatchDate: s(fd, "dispatchDate") ? new Date(s(fd, "dispatchDate")) : undefined,
      arrivalDate: s(fd, "arrivalDate") ? new Date(s(fd, "arrivalDate")) : undefined,
      cost: n(fd, "cost"),
      notes: s(fd, "notes") || undefined,
    },
  });

  // A machine in transit is producing nothing; on arrival it joins its new project.
  if (status === "IN_TRANSIT") {
    await db.asset.update({ where: { id: order.assetId }, data: { status: "In-Transit" } });
  }
  if (status === "ARRIVED") {
    await db.asset.update({
      where: { id: order.assetId },
      data: { status: "Active", ...(order.toProjectId ? { projectId: order.toProjectId } : {}) },
    });
    await db.assetLifecycleEvent.create({
      data: { assetId: order.assetId, kind: "TRANSFERRED", toValue: order.toProjectId ?? null, amount: order.cost, note: `Mobilisation by ${order.transportMode}` },
    });
  }
  await audit({ action: "UPDATE", module: "OPERATIONS", entity: "MobilizationOrder", entityId: id, summary: `Mobilisation ${status}` });
  refresh();
}

export async function deleteMobilization(id: string) {
  await db.mobilizationOrder.delete({ where: { id } });
  refresh();
}
