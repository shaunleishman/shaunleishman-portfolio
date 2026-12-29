"use client";

import { usePathname } from "next/navigation";
import { useLayoutEffect, useRef } from "react";

/** Thin progress bar — shows reading position on long pages.
 * scaleX is written on the node. Storing the ratio in state would re-render the layout on every scroll. */
export function ScrollProgress() {
  const pathname = usePathname();
  const barRef = useRef<HTMLDivElement>(null);
  const rafRef = useRef<number | null>(null);

  useLayoutEffect(() => {
    function updateProgress() {
      rafRef.current = null;
      const node = barRef.current;
      if (!node) return;

      const doc = document.documentElement;
      const scrollable = doc.scrollHeight - doc.clientHeight;
      const raw = scrollable > 0 ? doc.scrollTop / scrollable : 0;
      const ratio = Math.min(1, Math.max(0, raw));
      node.style.transform = `scaleX(${ratio})`;
    }

    function scheduleUpdate() {
      if (rafRef.current === null) {
        rafRef.current = requestAnimationFrame(updateProgress);
      }
    }

    updateProgress();
    window.addEventListener("scroll", scheduleUpdate, { passive: true });
    window.addEventListener("resize", scheduleUpdate, { passive: true });

    const resizeObserver = new ResizeObserver(scheduleUpdate);
    resizeObserver.observe(document.documentElement);
    resizeObserver.observe(document.body);

    return () => {
      window.removeEventListener("scroll", scheduleUpdate);
      window.removeEventListener("resize", scheduleUpdate);
      resizeObserver.disconnect();
      if (rafRef.current !== null) {
        cancelAnimationFrame(rafRef.current);
        rafRef.current = null;
      }
    };
  }, [pathname]);

  return (
    <div
      className="pointer-events-none fixed left-0 right-0 top-16 z-[60] h-0.5 bg-transparent lg:top-[4.5rem]"
      aria-hidden
    >
      <div
        ref={barRef}
        className="h-full w-full origin-left bg-[var(--color-accent)] will-change-transform motion-reduce:transition-none"
        style={{ transform: "scaleX(0)" }}
      />
    </div>
  );
}
