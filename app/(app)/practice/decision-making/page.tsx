"use client";

// app/(app)/practice/decision-making/page.tsx
// Lists published Decision Making mocks; each starts the full-screen exam runner.
import { useEffect, useState } from "react";
import Link from "next/link";
import { Clock, FileText } from "lucide-react";

import { getPublishedDmMocks } from "@/lib/dm/api";
import type { DMMockSummary } from "@/lib/dm/types";
import { buttonVariants } from "@/components/ui/button";

export default function DecisionMakingPage() {
  const [mocks, setMocks] = useState<DMMockSummary[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let alive = true;
    getPublishedDmMocks()
      .then((m) => alive && setMocks(m))
      .catch((e) => alive && setError(String(e?.message ?? e)));
    return () => {
      alive = false;
    };
  }, []);

  return (
    <div className="mx-auto max-w-3xl px-4 py-16 sm:px-6 sm:py-24">
      <h1 className="text-2xl font-semibold tracking-tight sm:text-3xl">Decision Making</h1>
      <p className="text-muted-foreground mt-2">
        Sit a timed Decision Making mock in the real UCAT-style interface.
      </p>

      {error && <p className="text-destructive mt-8">Couldn&apos;t load mocks: {error}</p>}
      {mocks === null && !error && <p className="text-muted-foreground mt-8">Loading mocks…</p>}
      {mocks && mocks.length === 0 && (
        <p className="text-muted-foreground mt-8">No published mocks yet.</p>
      )}

      <div className="mt-8 grid gap-3">
        {mocks?.map((m) => (
          <div
            key={m.id}
            className="border-border bg-card flex items-center justify-between rounded-xl border p-4"
          >
            <div>
              <div className="font-medium">{m.title}</div>
              <div className="text-muted-foreground mt-1 flex items-center gap-4 text-sm">
                <span className="flex items-center gap-1.5">
                  <FileText size={14} /> {m.questionCount} questions
                </span>
                <span className="flex items-center gap-1.5">
                  <Clock size={14} /> {Math.round(m.timeLimitS / 60)} min
                </span>
              </div>
            </div>
            <Link href={`/exam/dm/${m.id}`} className={buttonVariants({ size: "lg" })}>
              Start
            </Link>
          </div>
        ))}
      </div>
    </div>
  );
}
