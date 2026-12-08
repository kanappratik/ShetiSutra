"use client";

import React from "react";
import { motion } from "framer-motion";
import { Sprout } from "lucide-react";
import { Skeleton } from "@/components/ui/skeleton";

export function LoadingSpinner({
  label = "Loading ShetiSutra...",
  compact = false,
}: {
  label?: string;
  compact?: boolean;
}) {
  return (
    <div
      className={`flex flex-col items-center justify-center gap-3 ${
        compact ? "py-6" : "py-14"
      }`}
    >
      <div className="relative flex h-14 w-14 items-center justify-center">
        <motion.span
          animate={{ rotate: 360 }}
          transition={{ repeat: Infinity, duration: 1.5, ease: "linear" }}
          className="absolute inset-0 rounded-full border-2 border-[#164028] border-t-[#A5F02F] border-r-[#19C765]"
        />
        <motion.span
          animate={{ scale: [0.92, 1.08, 0.92], opacity: [0.55, 1, 0.55] }}
          transition={{ repeat: Infinity, duration: 1.8, ease: "easeInOut" }}
          className="flex h-10 w-10 items-center justify-center rounded-full bg-[#A5F02F]/15 text-[#A5F02F]"
        >
          <Sprout className="h-5 w-5" />
        </motion.span>
      </div>
      <motion.div
        animate={{ opacity: [0.6, 1, 0.6] }}
        transition={{ repeat: Infinity, duration: 1.6, ease: "easeInOut" }}
        className="text-xs font-bold tracking-wide text-[#15803d] dark:text-[#A5F02F]"
      >
        {label}
      </motion.div>
    </div>
  );
}

export function ChartLoadingSkeleton() {
  return (
    <div className="grid gap-4 lg:grid-cols-12">
      <div className="card space-y-3 p-5 lg:col-span-5">
        <Skeleton className="h-4 w-32" />
        <Skeleton className="h-5 w-52" />
        <Skeleton className="h-44 w-full rounded-xl" />
      </div>
      <div className="card space-y-3 p-5 lg:col-span-4">
        <Skeleton className="h-4 w-28" />
        <Skeleton className="h-5 w-44" />
        <div className="flex h-44 items-center justify-center">
          <Skeleton className="h-36 w-36 rounded-full" />
        </div>
      </div>
      <div className="card space-y-3 p-5 lg:col-span-3">
        <Skeleton className="h-4 w-28" />
        <Skeleton className="h-5 w-36" />
        <Skeleton className="h-44 w-full rounded-xl" />
      </div>
    </div>
  );
}

export function PageLoadingView({ label = "Syncing live farm intelligence..." }: { label?: string }) {
  return (
    <div className="space-y-5 py-2">
      <div className="card relative overflow-hidden p-6">
        <motion.div
          animate={{ x: ["-100%", "200%"] }}
          transition={{ repeat: Infinity, duration: 1.8, ease: "easeInOut" }}
          className="pointer-events-none absolute inset-y-0 w-1/3 bg-gradient-to-r from-transparent via-[#A5F02F]/10 to-transparent"
        />
        <LoadingSpinner label={label} compact />
      </div>
      <ChartLoadingSkeleton />
    </div>
  );
}
