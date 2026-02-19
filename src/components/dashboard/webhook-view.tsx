import { Badge } from '@/components/ui/badge'
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card'
import { ScrollArea } from '@/components/ui/scroll-area'
import { Separator } from '@/components/ui/separator'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'
import { WebhookEntry, WebhookStatus } from '@prisma/client'
import { formatDistanceToNow } from 'date-fns'
import { CheckCircle, Clock, XCircle, PlayCircle, Loader2 } from 'lucide-react'
import { useState, useTransition } from 'react'
import { Button } from '@/components/ui/button'
import { replayWebhook } from '@/lib/actions'
import { toast } from 'sonner'
import { cn } from '@/lib/utils'

interface WebhookListProps {
  webhooks: WebhookEntry[]
  selectedId: string | null
  onSelect: (id: string) => void
}

export function WebhookList({ webhooks, selectedId, onSelect }: WebhookListProps) {
  return (
    <ScrollArea className="h-[calc(100vh-120px)] w-full rounded-md border">
      <div className="flex flex-col">
        {webhooks.map((hook) => (
          <button
            key={hook.id}
            onClick={() => onSelect(hook.id)}
            className={cn(
              'flex flex-col items-start gap-2 border-b p-4 text-left text-sm transition-all hover:bg-accent',
              selectedId === hook.id && 'bg-accent'
            )}
          >
            <div className="flex w-full flex-col gap-1">
              <div className="flex items-center justify-between">
                <span className="font-semibold">
                  {formatDistanceToNow(new Date(hook.createdAt), { addSuffix: true })}
                </span>
                <StatusBadge status={hook.status} />
              </div>
              <span className="line-clamp-2 text-xs text-muted-foreground">
                ID: {hook.id.slice(-8)}
              </span>
            </div>
          </button>
        ))}
        {webhooks.length === 0 && (
          <div className="p-8 text-center text-muted-foreground">
            No webhooks found
          </div>
        )}
      </div>
    </ScrollArea>
  )
}

function StatusBadge({ status }: { status: WebhookStatus }) {
  if (status === 'COMPLETED') {
    return (
      <Badge variant="default" className="bg-green-600 hover:bg-green-700">
        <CheckCircle className="mr-1 h-3 w-3" /> Success
      </Badge>
    )
  }
  if (status === 'FAILED') {
    return (
      <Badge variant="destructive">
        <XCircle className="mr-1 h-3 w-3" /> Failed
      </Badge>
    )
  }
  if (status === 'PROCESSING') {
    return (
      <Badge variant="secondary" className="animate-pulse">
        <Loader2 className="mr-1 h-3 w-3 animate-spin" /> Processing
      </Badge>
    )
  }
  return (
    <Badge variant="outline">
      <Clock className="mr-1 h-3 w-3" /> Pending
    </Badge>
  )
}

interface WebhookDetailProps {
  webhook: (WebhookEntry & { deliveryAttempts: any[] }) | null
}

export function WebhookDetail({ webhook }: WebhookDetailProps) {
  const [isPending, startTransition] = useTransition()

  if (!webhook) {
    return (
      <div className="flex h-full items-center justify-center p-8 text-muted-foreground">
        Select a webhook to view details
      </div>
    )
  }

  const handleReplay = () => {
    startTransition(async () => {
      try {
        await replayWebhook(webhook.id)
        toast.success('Webhook re-queued for delivery')
      } catch (error) {
        toast.error('Failed to replay webhook')
      }
    })
  }

  return (
    <div className="flex h-full flex-col gap-4 p-4">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-2xl font-bold tracking-tight">Webhook Details</h2>
          <p className="text-sm text-muted-foreground">
            ID: {webhook.id}
          </p>
        </div>
        <Button onClick={handleReplay} disabled={isPending}>
          {isPending ? (
            <Loader2 className="mr-2 h-4 w-4 animate-spin" />
          ) : (
            <PlayCircle className="mr-2 h-4 w-4" />
          )}
          Replay Webhook
        </Button>
      </div>

      <Separator />

      <div className="grid gap-4 md:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>Request Info</CardTitle>
          </CardHeader>
          <CardContent className="space-y-2 text-sm">
            <div className="grid grid-cols-3 gap-1">
              <span className="font-medium">Received:</span>
              <span className="col-span-2">
                {new Date(webhook.createdAt).toLocaleString()}
              </span>
            </div>
            <div className="grid grid-cols-3 gap-1">
              <span className="font-medium">Status:</span>
              <span className="col-span-2">
                <StatusBadge status={webhook.status} />
              </span>
            </div>
            <div className="grid grid-cols-3 gap-1">
              <span className="font-medium">Method:</span>
              <span className="col-span-2">POST</span>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Delivery History</CardTitle>
          </CardHeader>
          <CardContent>
            <ScrollArea className="h-[150px]">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Status</TableHead>
                    <TableHead>Time</TableHead>
                    <TableHead>Latency</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {webhook.deliveryAttempts.map((attempt) => (
                    <TableRow key={attempt.id}>
                      <TableCell>
                        {attempt.statusCode ? (
                          <Badge variant={attempt.statusCode >= 200 && attempt.statusCode < 300 ? 'outline' : 'destructive'}>
                            {attempt.statusCode}
                          </Badge>
                        ) : (
                          <Badge variant="destructive">Error</Badge>
                        )}
                      </TableCell>
                      <TableCell className="text-xs">
                        {formatDistanceToNow(new Date(attempt.createdAt), { addSuffix: true })}
                      </TableCell>
                      <TableCell className="text-xs">
                        {attempt.latencyMs}ms
                      </TableCell>
                    </TableRow>
                  ))}
                  {webhook.deliveryAttempts.length === 0 && (
                    <TableRow>
                      <TableCell colSpan={3} className="text-center text-muted-foreground">
                        No delivery attempts yet
                      </TableCell>
                    </TableRow>
                  )}
                </TableBody>
              </Table>
            </ScrollArea>
          </CardContent>
        </Card>
      </div>

      <Card className="flex-1">
        <CardHeader>
          <CardTitle>Payload & Headers</CardTitle>
          <CardDescription>Raw data received from source</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div>
            <h4 className="mb-2 text-sm font-medium">Headers</h4>
            <div className="rounded-md bg-muted p-4 font-mono text-xs">
              <pre>{JSON.stringify(webhook.headers, null, 2)}</pre>
            </div>
          </div>
          <div>
            <h4 className="mb-2 text-sm font-medium">Body</h4>
            <div className="rounded-md bg-muted p-4 font-mono text-xs">
              <ScrollArea className="h-[200px]">
                <pre>{webhook.rawBody}</pre>
              </ScrollArea>
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  )
}
