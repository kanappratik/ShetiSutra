"use client";

import React, { useEffect, useState } from "react";
import { usePathname } from "next/navigation";
import { AnimatePresence, motion } from "framer-motion";
import "locomotive-scroll/locomotive-scroll.css";

export function LocomotiveMotionProvider({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const [navLoading, setNavLoading] = useState(false);

  // Smooth inertia scrolling via Locomotive Scroll v5
  useEffect(() => {
    let instance: { destroy?: () => void } | null = null;
    let active = true;

    (async () => {
      try {
        const mod = await import("locomotive-scroll");
        if (!active) return;
        const LocomotiveScroll = mod.default;
        instance = new LocomotiveScroll({
          lenisOptions: {
            duration: 1.05,
            smoothWheel: true,
            wheelMultiplier: 0.95,
          },
        });
      } catch {
        // Fallback gracefully to native smooth scroll
      }
    })();

    return () => {
      active = false;
      try {
        instance?.destroy?.();
      } catch {
        // Ignore cleanup errors
      }
    };
  }, [pathname]);

  // Brief route-change top progress shimmer
  useEffect(() => {
    setNavLoading(true);
    const t = setTimeout(() => setNavLoading(false), 380);
    return () => clearTimeout(t);
  }, [pathname]);

  return (
    <>
      <AnimatePresence>
        {navLoading && (
          <motion.div
            key={`progress-${pathname}`}
            initial={{ scaleX: 0.08, opacity: 1 }}
            animate={{ scaleX: 1, opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.36, ease: "easeOut" }}
            style={{ transformOrigin: "left center" }}
            className="fixed inset-x-0 top-0 z-[100] h-[3px] bg-gradient-to-r from-[#19C765] via-[#A5F02F] to-sky-400 shadow-[0_0_12px_rgba(165,240,47,0.75)]"
          />
        )}
      </AnimatePresence>

      <motion.div
        key={pathname}
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.28, ease: [0.22, 1, 0.36, 1] }}
      >
        {children}
      </motion.div>
    </>
  );
}
