import * as React from "react";
import { Slot } from "@radix-ui/react-slot";
import { cva, type VariantProps } from "class-variance-authority";

import { cn } from "@/lib/utils";

const buttonVariants = cva(
  "inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-md text-sm font-semibold transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background disabled:pointer-events-none disabled:opacity-45 [&_svg]:size-4 [&_svg]:shrink-0",
  {
    variants: {
      variant: {
        default: "bg-signal text-signal-foreground hover:bg-gold-200 active:translate-y-px",
        gold: "bg-signal text-signal-foreground hover:bg-gold-200 active:translate-y-px",
        secondary:
          "border border-border bg-secondary text-secondary-foreground hover:bg-ink-700",
        outline:
          "border border-border bg-transparent text-foreground hover:bg-ink-800",
        ghost: "text-muted-foreground hover:bg-ink-800 hover:text-foreground",
        destructive:
          "bg-destructive text-destructive-foreground hover:bg-red-500 active:translate-y-px",
        "destructive-outline":
          "border border-red-500/50 bg-transparent text-red-200 hover:bg-red-500/15",
        link: "text-signal underline-offset-4 hover:underline",
      },
      size: {
        default: "h-10 px-4",
        sm: "h-8 rounded-md px-3 text-xs",
        lg: "h-11 rounded-md px-5 text-base [&_svg]:size-4",
        icon: "h-9 w-9 p-0",
        "icon-sm": "h-8 w-8 rounded-md p-0 [&_svg]:size-3.5",
        "icon-lg": "h-11 w-11 rounded-md p-0 [&_svg]:size-5",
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
