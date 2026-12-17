import * as React from "react";
import { cva, type VariantProps } from "class-variance-authority";

import { cn } from "@/lib/utils";

const badgeVariants = cva(
  "inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 font-display text-[0.68rem] font-semibold uppercase tracking-[0.13em] transition-colors",
  {
    variants: {
      variant: {
        default: "border-blue-400/25 bg-blue-500/15 text-blue-100",
        gold: "border-gold-300/35 bg-gold-400/15 text-gold-200",
        outline: "border-white/15 bg-white/[0.04] text-slate-300",
        success: "border-emerald-400/30 bg-emerald-500/15 text-emerald-200",
        destructive: "border-red-400/35 bg-red-500/15 text-red-200",
        muted: "border-white/10 bg-white/[0.04] text-slate-400",
      },
    },
    defaultVariants: {
      variant: "default",
    },
  },
);

export interface BadgeProps
  extends React.HTMLAttributes<HTMLDivElement>,
    VariantProps<typeof badgeVariants> {}

function Badge({ className, variant, ...props }: BadgeProps) {
  return <div className={cn(badgeVariants({ variant }), className)} {...props} />;
}

export { Badge, badgeVariants };
