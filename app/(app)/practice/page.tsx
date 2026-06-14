// app/(app)/practice/page.tsx
import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight } from "lucide-react";

export const metadata: Metadata = {
  title: "Practice",
};

const SECTIONS = [
  { href: "/practice/decision-making", label: "Decision Making", ready: true },
  { href: "/practice", label: "Verbal Reasoning", ready: false },
  { href: "/practice", label: "Quantitative Reasoning", ready: false },
  { href: "/practice", label: "Abstract Reasoning", ready: false },
  { href: "/practice", label: "Situational Judgement", ready: false },
];

export default function PracticePage() {
  return (
    <div className="mx-auto max-w-3xl px-4 py-16 sm:px-6 sm:py-24">
      <h1 className="text-2xl font-semibold tracking-tight sm:text-3xl">Practice</h1>
      <p className="text-muted-foreground mt-2">Choose a section to practise.</p>

      <div className="mt-8 grid gap-3">
        {SECTIONS.map((s) => {
          const inner = (
            <div className="border-border bg-card flex items-center justify-between rounded-xl border p-4">
              <span className="font-medium">{s.label}</span>
              {s.ready ? (
                <ArrowRight size={18} className="text-muted-foreground" />
              ) : (
                <span className="text-muted-foreground text-sm">Coming soon</span>
              )}
            </div>
          );
          return s.ready ? (
            <Link
              key={s.label}
              href={s.href}
              className="block transition-opacity hover:opacity-80"
            >
              {inner}
            </Link>
          ) : (
            <div key={s.label} className="opacity-60">
              {inner}
            </div>
          );
        })}
      </div>
    </div>
  );
}
