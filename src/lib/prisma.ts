import { PrismaClient } from '@prisma/client'

const globalForPrisma = globalThis as unknown as { prisma: PrismaClient }

// Reverting to valid constructor options.
// The issue "PrismaClient needs to be constructed with a non-empty, valid PrismaClientOptions" implies that passing NOTHING is not allowed if the generated client expects something?
// Or maybe I passed undefined implicitly?
//
// But wait, the previous error "Using engine type 'client'..." was happening because something WAS forcing engine type 'client'.
//
// I will try to pass a simple explicit log option again, which is standard.
// AND I will check if I can use the `Prisma` namespace to type it correctly if needed, but `PrismaClient` class usage is correct.
//
// The root cause of "Using engine type client..." might be related to how Next.js edge runtime or something is detecting the environment?
// But this is `src/app/api/v1/ingest/[vaultId]/route.ts`. Is it running on Edge?
// Next.js 16 defaults?
// I should check route.ts to see if it has `export const runtime = 'edge'`.
// If it does, `prisma-client-js` won't work without an adapter (engine type client).
//
// Let's check `src/app/api/v1/ingest/[vaultId]/route.ts` first.

export const prisma =
  globalForPrisma.prisma ||
  new PrismaClient({
    log: ['query'],
  })

if (process.env.NODE_ENV !== 'production') globalForPrisma.prisma = prisma
