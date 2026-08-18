import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "@/generated/prisma/client";
import { getEnvironment } from "@/platform/config/env";

const prismaGlobal = globalThis as unknown as { repoForgePrisma?: PrismaClient };

function createClient(): PrismaClient {
  const adapter = new PrismaPg({ connectionString: getEnvironment().DATABASE_URL });
  return new PrismaClient({ adapter });
}

export const prisma = prismaGlobal.repoForgePrisma ?? createClient();

if (process.env.NODE_ENV !== "production") {
  prismaGlobal.repoForgePrisma = prisma;
}

