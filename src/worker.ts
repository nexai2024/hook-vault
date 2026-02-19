import 'dotenv/config'
import { Worker, Job } from 'bullmq'
import { redis } from './lib/redis'
import { prisma } from './lib/prisma'

interface WebhookJobData {
  webhookEntryId: string
  hookId: string
}

console.log('Worker starting...')

// Fix: Use redis connection config instead of shared client to avoid IORedis version mismatch
let connection = {
  host: 'localhost',
  port: 6379,
}

if (process.env.REDIS_URL) {
  try {
    const url = new URL(process.env.REDIS_URL)
    connection = {
      host: url.hostname,
      port: Number(url.port) || 6379,
    }
  } catch (e) {
    // Fallback
  }
}

const processWebhook = async (job: Job<WebhookJobData>) => {
  const { webhookEntryId } = job.data
  console.log(`Processing job ${job.id} for entry ${webhookEntryId}`)

  // 1. Fetch Webhook Entry
  const entry = await prisma.webhookEntry.findUnique({
    where: { id: webhookEntryId },
    include: { vault: true },
  })

  if (!entry) {
    console.error(`Webhook entry ${webhookEntryId} not found`)
    return
  }

  // Update Status -> PROCESSING
  await prisma.webhookEntry.update({
    where: { id: entry.id },
    data: { status: 'PROCESSING' },
  })

  const targetUrl = entry.vault.targetUrl
  const startTime = Date.now()

  try {
    // 2. Forward Request
    const response = await fetch(targetUrl, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-HookVault-Event-ID': entry.id,
        // Forward original headers? Be selective or forward safe ones.
        // For simplicity, we forward basic content and custom headers from ingestion if needed
        // but here we just send the payload.
      },
      body: entry.rawBody,
    })

    const latency = Date.now() - startTime
    const responseBody = await response.text()

    // 3. Log Attempt
    await prisma.deliveryAttempt.create({
      data: {
        webhookEntryId: entry.id,
        statusCode: response.status,
        responseBody: responseBody.slice(0, 1000), // Truncate for storage safety
        latencyMs: latency,
        error: !response.ok ? `HTTP ${response.status}` : null,
      },
    })

    if (!response.ok) {
      throw new Error(`Target responded with ${response.status}`)
    }

    // Success -> COMPLETED
    await prisma.webhookEntry.update({
      where: { id: entry.id },
      data: { status: 'COMPLETED' },
    })

    console.log(`Job ${job.id} completed successfully`)

  } catch (error: any) {
    const latency = Date.now() - startTime
    console.error(`Job ${job.id} failed: ${error.message}`)

    // Log failure attempt
    await prisma.deliveryAttempt.create({
      data: {
        webhookEntryId: entry.id,
        statusCode: 0, // 0 for network/connection error
        latencyMs: latency,
        error: error.message,
      },
    })

    // Rethrow to let BullMQ handle retry
    throw error
  }
}

const worker = new Worker(
  'ingest-queue',
  processWebhook,
  {
    connection,
    concurrency: 5,
    limiter: {
      max: 10,
      duration: 1000,
    },
  }
)

worker.on('completed', (job) => {
  console.log(`Job ${job.id} has completed!`)
})

worker.on('failed', async (job, err) => {
  console.log(`Job ${job?.id} has failed with ${err.message}`)

  if (job && job.attemptsMade >= 5) {
    console.log(`Job ${job.id} moved to DLQ (simulated)`)

    // Update Entry -> FAILED
    const { webhookEntryId } = job.data
    await prisma.webhookEntry.update({
      where: { id: webhookEntryId },
      data: { status: 'FAILED' },
    })

    // Mock Alert
    console.warn(`[ALERT] Webhook ${webhookEntryId} failed max retries!`)
  }
})

// Keep process alive
process.on('SIGTERM', async () => {
  await worker.close()
})
