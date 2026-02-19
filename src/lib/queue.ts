import { Queue } from 'bullmq'

// We parse the REDIS_URL to pass connection options
// This avoids type mismatches between 'ioredis' versions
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
    // Fallback or ignore invalid URL
  }
}

const globalForQueue = globalThis as unknown as { ingestQueue: Queue }

export const ingestQueue =
  globalForQueue.ingestQueue ||
  new Queue('ingest-queue', {
    connection,
    defaultJobOptions: {
      attempts: 5,
      backoff: {
        type: 'exponential',
        delay: 1000,
      },
    },
  })

if (process.env.NODE_ENV !== 'production') globalForQueue.ingestQueue = ingestQueue
