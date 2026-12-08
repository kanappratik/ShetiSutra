import * as React from "react";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";

const badgeVariants = cva(
  "inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-[10px] font-extrabold uppercase tracking-wider transition-colors",
  {
    variants: {
      variant: {
        default: "border-[#19C765]/40 bg-[#A5F02F] text-[#050805]",
        secondary:
          "border-[#c8ded0] bg-[#eef6f0] text-[#15803d] dark:border-[#164028] dark:bg-[#0D2115] dark:text-[#A5F02F]",
        outline:
          "border-[#c8ded0] text-[#36503e] dark:border-[#164028] dark:text-[#C4D6CA]",
        warning:
          "border-amber-500/40 bg-amber-500/15 text-amber-700 dark:text-amber-300",
        destructive:
          "border-rose-500/40 bg-rose-500/15 text-rose-600 dark:text-rose-300",
      },
    },
    defaultVariants: {
      variant: "secondary",
    },
  }
);

export interface BadgeProps
  extends React.HTMLAttributes<HTMLSpanElement>,
    VariantProps<typeof badgeVariants> {}

export function Badge({ className, variant, ...props }: BadgeProps) {
  return <span className={cn(badgeVariants({ variant }), className)} {...props} />;
}
