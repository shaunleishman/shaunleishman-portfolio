"use client";

import type { ReactNode } from "react";
import { cn } from "@/lib/utils";
import { groupingPanelIn } from "./grouping-motion";

type GroupingAnimatedPanelProps = {
  panelKey: string;
  children: ReactNode;
  className?: string;
};

/** Key the animated node with `panelKey`. A parent that stays mounted would not replay the enter animation. */
export function GroupingAnimatedPanel({ panelKey, children, className }: GroupingAnimatedPanelProps) {
  return (
    <div key={panelKey} className={cn(groupingPanelIn, className)}>
      {children}
    </div>
  );
}
