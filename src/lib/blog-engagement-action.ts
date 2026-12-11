import { flushSync } from "react-dom";
import type { Dispatch, SetStateAction } from "react";
import {
  reconcileEngagementAction,
  type BlogEngagementStats,
  type EngagementActionResult,
  type EngagementMetric,
} from "@/lib/blog-engagement-shared";

/**
 * Apply one optimistic like or share, then keep or drop that +1 from the response.
 * The baseline is read in the same update that adds the count, so a newer count is not rolled back.
 */
export async function commitEngagementMetric(
  setStats: Dispatch<SetStateAction<BlogEngagementStats>>,
  slug: string,
  metric: EngagementMetric,
  request: () => Promise<EngagementActionResult>,
): Promise<EngagementActionResult> {
  let baseline = -1;

  flushSync(() => {
    setStats((current) => {
      if (current.slug !== slug) return current;
      baseline = current[metric];
      return { ...current, [metric]: baseline + 1 };
    });
  });

  if (baseline < 0) return { ok: false };

  let result: EngagementActionResult;
  try {
    result = await request();
  } catch {
    result = { ok: false };
  }

  setStats((current) => reconcileEngagementAction(current, slug, metric, baseline, result));
  return result;
}
