import type { CSSProperties } from "react";

/** Matches the `duration-500` class. Do not copy it into an inline style. An inline duration would ease even when reduced motion drops the class. */
export const GROUPING_TRANSITION_MS = 500;

export const groupingGapTransition =
  "motion-safe:transition-[gap] motion-safe:duration-500 motion-safe:ease-out";

/**
 * Properties the similarity cards and common-region box actually morph.
 * `transition-all` also tracks layout properties these nodes do not change.
 */
export const groupingMorphTransition =
  "motion-safe:transition-[margin,padding,max-height,width,height,opacity,border-radius,background-color,border-color,color,border-width,border-style,align-self] motion-safe:duration-500 motion-safe:ease-out";

export const groupingPanelIn =
  "motion-safe:animate-[grouping-panel-in_0.5s_ease-out_both]";

export const groupingHintIn =
  "motion-safe:animate-[grouping-hint-in_0.35s_ease-out_both]";

export const groupingConnectorIn =
  "motion-safe:animate-[grouping-connector-in_0.45s_ease-out_both]";

export function groupingStaggerDelay(index: number, stepMs = 45): CSSProperties {
  return { animationDelay: `${index * stepMs}ms` };
}

const GROUPING_EXPANDED = {};
const GROUPING_COLLAPSED = { "aria-hidden": true, inert: true } as const;

/** Keep a collapsing row mounted so it can ease shut, and hide it from assistive tech while it is closed. */
export function groupingCollapsedProps(open: boolean) {
  return open ? GROUPING_EXPANDED : GROUPING_COLLAPSED;
}

/**
 * Slider gestures pass `instant` so the gap matches the thumb.
 * Preset clicks pass false and keep the `duration-500` ease.
 */
export function groupingGapStyle(gap: number, instant: boolean): CSSProperties {
  if (instant) return { gap, transitionDuration: "0s" };
  return { gap };
}
