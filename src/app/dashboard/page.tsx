import { prisma } from '@/lib/prisma'
import { DashboardClient } from '@/components/dashboard/dashboard-client'

export const dynamic = 'force-dynamic' // Ensure we always fetch fresh data

export default async function DashboardPage() {
  const webhooks = await prisma.webhookEntry.findMany({
    take: 50,
    orderBy: { createdAt: 'desc' },
    include: {
      deliveryAttempts: {
        orderBy: { createdAt: 'desc' },
      },
    },
  })

  return <DashboardClient webhooks={webhooks} />
}
