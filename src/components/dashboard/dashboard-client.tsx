'use client'

import { useEffect, useState } from 'react'
import { useRouter } from 'next/navigation'
import { WebhookEntry, DeliveryAttempt } from '@prisma/client'
import { WebhookList, WebhookDetail } from './webhook-view'
import { CreateVaultDialog } from './create-vault-dialog'
import { Switch } from '@/components/ui/switch'
import { Label } from '@/components/ui/label'
import { toast } from 'sonner'
import { Badge } from '@/components/ui/badge'

interface DashboardClientProps {
  webhooks: (WebhookEntry & { deliveryAttempts: DeliveryAttempt[] })[]
}

export function DashboardClient({ webhooks }: DashboardClientProps) {
  const [selectedId, setSelectedId] = useState<string | null>(
    webhooks[0]?.id || null
  )
  const [liveMode, setLiveMode] = useState(false)
  const router = useRouter()

  useEffect(() => {
    if (!liveMode) return

    const interval = setInterval(() => {
      router.refresh()
    }, 3000)

    return () => clearInterval(interval)
  }, [liveMode, router])

  const selectedWebhook = webhooks.find((w) => w.id === selectedId) || null

  return (
    <div className="flex h-screen w-full flex-col overflow-hidden bg-background">
      {/* Header */}
      <header className="flex h-14 items-center justify-between border-b px-4 lg:h-[60px] lg:px-6">
        <div className="flex items-center gap-2 font-semibold">
          <span className="">HookVault</span>
          <Badge variant="outline">v1.0</Badge>
        </div>
        <div className="flex items-center gap-4">
          <div className="flex items-center gap-2">
            <Switch
              id="live-mode"
              checked={liveMode}
              onCheckedChange={(checked) => {
                setLiveMode(checked)
                if (checked) toast.success('Live mode enabled')
              }}
            />
            <Label htmlFor="live-mode" className="text-sm">
              Live Feed
            </Label>
          </div>
          <CreateVaultDialog />
        </div>
      </header>

      {/* Main Content */}
      <div className="grid flex-1 overflow-hidden md:grid-cols-[300px_1fr] lg:grid-cols-[400px_1fr]">
        <div className="flex flex-col border-r bg-muted/10">
          <div className="p-4">
            <h2 className="mb-2 text-sm font-semibold text-muted-foreground uppercase tracking-wider">
              Incoming Events
            </h2>
            <WebhookList
              webhooks={webhooks}
              selectedId={selectedId}
              onSelect={setSelectedId}
            />
          </div>
        </div>
        <div className="flex flex-col overflow-hidden bg-background/50">
          <WebhookDetail webhook={selectedWebhook} />
        </div>
      </div>
    </div>
  )
}
