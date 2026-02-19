import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/prisma'
import { ingestQueue } from '@/lib/queue'
import { randomUUID } from 'crypto'

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ vaultId: string }> }
) {
  const { vaultId } = await params
  const startTime = Date.now()

  // 1. Validate Vault
  // In a real app, you might cache this validation
  const vault = await prisma.vault.findUnique({
    where: { id: vaultId },
    select: { id: true },
  })

  if (!vault) {
    return NextResponse.json({ error: 'Vault not found' }, { status: 404 })
  }

  // 2. Capture payload
  const rawBody = await request.text()
  const headers = Object.fromEntries(request.headers.entries())
  const searchParams = Object.fromEntries(request.nextUrl.searchParams.entries())

  // Idempotency key
  const hookId = (headers['x-hookvault-id'] as string) || randomUUID()

  try {
    // 3. Store in Postgres (Status: PENDING)
    const webhookEntry = await prisma.webhookEntry.create({
      data: {
        vaultId: vault.id,
        rawBody,
        headers,
        queryParams: searchParams,
        status: 'PENDING',
      },
    })

    // 4. Offload to Queue
    await ingestQueue.add(
      'process-webhook',
      {
        webhookEntryId: webhookEntry.id,
        hookId,
      },
      {
        jobId: webhookEntry.id, // Use DB ID as Job ID for deduplication/tracing
        removeOnComplete: true,
      }
    )

    const latency = Date.now() - startTime

    // 5. Respond 202 Accepted
    return NextResponse.json(
      {
        id: webhookEntry.id,
        status: 'accepted',
        latency_ms: latency,
      },
      {
        status: 202,
        headers: {
          'X-HookVault-ID': hookId as string,
        },
      }
    )
  } catch (error) {
    console.error('Ingest error:', error)
    return NextResponse.json(
      { error: 'Internal Server Error' },
      { status: 500 }
    )
  }
}
