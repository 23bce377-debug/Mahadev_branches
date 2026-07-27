"use server";

import { db } from "@/lib/db";
import { revalidatePath } from "next/cache";

export async function updateAlert(id: string, status: "Acknowledged" | "Resolved") {
  await db.alert.update({ where: { id }, data: { status } });
  revalidatePath("/alerts");
  revalidatePath("/");
}
