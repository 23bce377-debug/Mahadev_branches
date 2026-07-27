import { PrismaClient } from "@prisma/client";

/**
 * Build a runtime-safe connection URL.
 * Neon's pooled endpoint runs PgBouncer (transaction mode). Prisma must disable
 * prepared statements there (`pgbouncer=true`) or it throws intermittent
 * "prepared statement already exists" errors in serverless. We append the right
 * params automatically so it works regardless of how the env var is formatted.
 */
function resolveDbUrl(): string | undefined {
  const url = process.env.DATABASE_URL;
  if (!url) return undefined;
  const isPooled = url.includes("-pooler") || url.includes("pgbouncer");
  if (!isPooled || url.includes("pgbouncer=true")) return url;
  const sep = url.includes("?") ? "&" : "?";
  return `${url}${sep}pgbouncer=true&connection_limit=1`;
}

const globalForPrisma = globalThis as unknown as { prisma?: PrismaClient };

export const db =
  globalForPrisma.prisma ??
  new PrismaClient({
    datasourceUrl: resolveDbUrl(),
    log: process.env.NODE_ENV === "development" ? ["error"] : [],
  });

if (process.env.NODE_ENV !== "production") globalForPrisma.prisma = db;
