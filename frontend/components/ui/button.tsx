import * as React from "react";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";

const buttonVariants = cva(
  "inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-md text-xs font-bold transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#19C765] disabled:pointer-events-none disabled:opacity-50 active:scale-[0.98]",
  {
    variants: {
      variant: {
        default: "bg-[#A5F02F] text-[#050805] shadow-sm hover:bg-[#b7f655]",
        primary: "bg-[#19C765] text-[#050805] shadow-sm hover:bg-[#24dc74]",
        destructive: "bg-rose-600 text-white shadow-sm hover:bg-rose-700",
        outline:
          "border border-[#c3d9c9] bg-white text-[#0D2414] hover:border-[#19C765] hover:bg-[#eef6f0] dark:border-[#164028] dark:bg-[#070B08] dark:text-[#C4D6CA] dark:hover:border-[#A5F02F] dark:hover:text-white",
        secondary:
          "bg-[#eef6f0] text-[#0D2414] hover:bg-[#dfeee4] dark:bg-[#112419] dark:text-[#A5F02F] dark:hover:bg-[#183323]",
        ghost:
          "text-[#2c4734] hover:bg-[#eef6f0] hover:text-[#0D2414] dark:text-[#A7B9AC] dark:hover:bg-[#0e1911] dark:hover:text-white",
      },
      size: {
        default: "h-9 px-4 py-2",
        sm: "h-8 rounded-sm px-3 text-[11px]",
        lg: "h-10 rounded-md px-6 text-sm",
        icon: "h-9 w-9",
      },
    },
    defaultVariants: {
      variant: "default",
      size: "default",
    },
  }
);

export interface ButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement>,
    VariantProps<typeof buttonVariants> {}

const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant, size, ...props }, ref) => (
    <button
      ref={ref}
      className={cn(buttonVariants({ variant, size, className }))}
      {...props}
    />
  )
);
Button.displayName = "Button";

export { Button, buttonVariants };
