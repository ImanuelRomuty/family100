import Link from "next/link";

import { cn } from "@/lib/utils";

interface LogoProps {
  href?: string | null;
  compact?: boolean;
  className?: string;
  subtitle?: string;
  prefetch?: boolean;
}

export function Logo({ href = "/dashboard", compact = false, className, subtitle, prefetch = true }: LogoProps) {
  const content = (
    <span className={cn("inline-flex items-center gap-3", className)}>
      <span className="relative flex h-10 w-10 shrink-0 items-center justify-center overflow-hidden rounded-xl border border-gold-300/40 bg-gradient-to-br from-gold-200 via-gold-400 to-amber-600 font-display text-[0.7rem] font-black leading-none tracking-tighter text-navy-950 shadow-glow-gold">
        <span className="absolute inset-x-0 top-0 h-1/2 bg-white/25" aria-hidden />
        <span className="relative">100</span>
      </span>
      {!compact ? (
        <span className="flex flex-col leading-none">
          <span className="font-display text-[1.05rem] font-extrabold uppercase tracking-[0.24em] text-white">
            Family
          </span>
          {subtitle ? (
            <span className="mt-1 text-[0.58rem] font-medium uppercase tracking-[0.2em] text-blue-200/60">
              {subtitle}
            </span>
          ) : null}
        </span>
      ) : null}
    </span>
  );

  if (!href) return content;
  return (
    <Link href={href} prefetch={prefetch} aria-label="Family 100 — kembali ke dashboard" className="group inline-flex">
      {content}
    </Link>
  );
}
