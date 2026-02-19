import Link from "next/link";
import { Button } from "@/components/ui/button";

export default function Home() {
  return (
    <div className="flex min-h-screen flex-col items-center justify-center gap-6 bg-background p-8 text-center">
      <h1 className="text-4xl font-bold tracking-tight lg:text-5xl">
        HookVault
      </h1>
      <p className="max-w-[600px] text-muted-foreground md:text-xl">
        A production-ready webhook proxy and management system.
        Ingest, process, and replay webhooks with confidence.
      </p>
      <Link href="/dashboard">
        <Button size="lg" className="gap-2">
          Go to Dashboard
        </Button>
      </Link>
    </div>
  );
}
