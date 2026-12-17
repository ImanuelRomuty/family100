import * as React from "react";
import { Slot } from "@radix-ui/react-slot";
import { cva, type VariantProps } from "class-variance-authority";

import { cn } from "@/lib/utils";

const buttonVariants = cva(
  "inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-xl text-sm font-semibold transition-all duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background disabled:pointer-events-none disabled:opacity-45 [&_svg]:size-4 [&_svg]:shrink-0",
  {
    variants: {
      variant: {
        default:
          "bg-primary text-primary-foreground shadow-[0_16px_36px_-18px_rgba(59,130,246,0.9)] hover:bg-blue-500 active:translate-y-px",
        gold: "bg-gradient-to-b from-gold-200 via-gold-300 to-gold-500 text-navy-950 shadow-glow-gold hover:brightness-105 active:translate-y-px",
        secondary:
          "border border-white/10 bg-secondary text-secondary-foreground hover:border-blue-400/30 hover:bg-secondary/80",
        outline:
          "border border-white/15 bg-white/[0.03] text-foreground hover:border-blue-400/40 hover:bg-white/[0.07]",
        ghost: "text-muted-foreground hover:bg-white/[0.06] hover:text-foreground",
        destructive:
          "bg-destructive text-destructive-foreground shadow-[0_16px_36px_-18px_rgba(239,68,68,0.85)] hover:bg-red-500 active:translate-y-px",
        "destructive-outline":
          "border border-red-500/35 bg-red-500/10 text-red-100 hover:border-red-400/60 hover:bg-red-500/20",
        link: "text-blue-300 underline-offset-4 hover:text-blue-200 hover:underline",
      },
      size: {
        default: "h-11 px-5",
        sm: "h-9 rounded-lg px-3.5 text-xs",
        lg: "h-12 rounded-2xl px-7 text-base [&_svg]:size-5",
        icon: "h-10 w-10 p-0",
        "icon-sm": "h-8 w-8 rounded-lg p-0 [&_svg]:size-3.5",
        "icon-lg": "h-12 w-12 rounded-2xl p-0 [&_svg]:size-5",
      },
    },
    defaultVariants: {
      variant: "default",
      size: "default",
    },
  },
);

export interface ButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement>,
    VariantProps<typeof buttonVariants> {
  asChild?: boolean;
}

const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant, size, asChild = false, ...props }, ref) => {
    const Comp = asChild ? Slot : "button";
    return (
      <Comp
        className={cn(buttonVariants({ variant, size, className }))}
        ref={ref}
        {...props}
      />
    );
  },
);
Button.displayName = "Button";

export { Button, buttonVariants };
