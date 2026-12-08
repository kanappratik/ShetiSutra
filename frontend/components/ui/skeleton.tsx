import { cn } from "@/lib/utils";

export function Skeleton({ className, ...props }: React.HTMLAttributes<HTMLDivElement>) {
  return (
    <div
      className={cn(
        "animate-pulse rounded-md bg-[#dfeee4] dark:bg-[#112419]",
        className
      )}
      {...props}
    />
  );
}
