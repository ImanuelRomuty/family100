import * as React from "react";
import { cva, type VariantProps } from "class-variance-authority";

import { cn } from "@/lib/utils";

const badgeVariants = cva(
  "inline-flex items-center gap-1.5 rounded-sm border px-2 py-0.5 font-sans text-[0.68rem] font-semibold uppercase tracking-[0.08em]",
  {
    variants: {
      variant: {
        default: "border-border bg-ink-800 text-paper",
        gold: "border-signal/50 bg-signal/10 text-signal",
        outline: "border-border bg-transparent text-muted-foreground",
        success: "border-emerald-500/40 bg-emerald-500/10 text-emerald-200",
        destructive: "border-red-500/45 bg-red-500/10 text-red-200",
        muted: "border-border bg-transparent text-muted-foreground",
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
