'use server'

import { ingestQueue } from './queue'
import { prisma } from './prisma'
import { randomUUID } from 'crypto'
import { revalidatePath } from 'next/cache'

export async function replayWebhook(webhookEntryId: string) {
  // 1. Fetch original entry
  const entry = await prisma.webhookEntry.findUnique({
    where: { id: webhookEntryId },
    select: { id: true, vaultId: true },
  })

  if (!entry) {
    throw new Error('Webhook entry not found')
  }

  const hookId = `replay-${randomUUID()}`

  await ingestQueue.add(
    'process-webhook',
    {
      webhookEntryId: entry.id,
      hookId,
    },
    {
      jobId: `${entry.id}-${Date.now()}`,
      removeOnComplete: true,
    }
  )

  revalidatePath('/dashboard')
  return { success: true }
}

export async function createVault(name: string, targetUrl: string, userId: string = 'default-user') {
  if (!name || !targetUrl) {
    throw new Error('Name and Target URL are required')
  }

  // Validate URL format
  try {
    new URL(targetUrl)
  } catch (e) {
    throw new Error('Invalid Target URL')
  }

  const vault = await prisma.vault.create({
    data: {
      name,
      targetUrl,
      userId,
    },
  })

  revalidatePath('/dashboard')
  return vault
}
