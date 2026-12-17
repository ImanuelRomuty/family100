import Link from "next/link";

import { cn } from "@/lib/utils";

interface LogoProps {
  href?: string | null;
  compact?: boolean;
  className?: string;
  subtitle?: string;
  prefetch?: boolean;
}

function Mark({ className }: { className?: string }) {
  return (
    <span
      className={cn(
        "relative inline-flex h-9 w-9 shrink-0 items-center justify-center border border-paper bg-ink-950 text-paper",
        className,
      )}
      aria-hidden
    >
      <span className="absolute inset-x-0 top-1/2 h-px bg-ink-600" />
      <span className="absolute inset-y-0 left-1/2 w-px bg-ink-600" />
      <span className="absolute left-1.5 top-1.5 h-1 w-2.5 bg-signal" />
      <span className="relative font-display text-[0.7rem] font-bold leading-none tracking-tight">100</span>
    </span>
  );
}

export function Logo({ href = "/dashboard", compact = false, className, subtitle, prefetch = true }: LogoProps) {
  const content = (
    <span className={cn("inline-flex items-center gap-2.5", className)}>
      <Mark />
      {!compact ? (
        <span className="flex flex-col leading-none">
          <span className="font-display text-base font-bold uppercase tracking-[0.08em] text-paper">
            Family 100
          </span>
          {subtitle ? (
            <span className="mt-1 text-[0.65rem] font-medium uppercase tracking-[0.12em] text-paper-muted">
              {subtitle}
            </span>
          ) : null}
        </span>
      ) : null}
    </span>
  );

  if (!href) return content;
  return (
    <Link href={href} prefetch={prefetch} aria-label="Family 100 — kembali ke dashboard" className="inline-flex">
      {content}
    </Link>
  );
}
