export type BlogEngagementStats = {
  slug: string;
  views: number;
  likes: number;
  shares: number;
};

/** Public stats use the stored engagement counts only — no padded baselines. */
export function withEngagementSeed(
  slug: string,
  counts: Omit<BlogEngagementStats, "slug">,
): BlogEngagementStats {
  return {
    slug,
    views: counts.views,
    likes: counts.likes,
    shares: counts.shares,
  };
}

export function blogPostPath(slug: string) {
  return `/blog/${slug}`;
}

export function formatEngagementCount(count: number): string {
  if (count >= 1000) {
    return `${(count / 1000).toFixed(1).replace(/\.0$/, "")}k`;
  }
  return String(count);
}

/**
 * Keep the higher count per metric so an in-flight fetch cannot roll a like or share backwards.
 * The same slug and counts return `current`. A different slug is ignored.
 */
export function mergeBlogEngagementStats(
  current: BlogEngagementStats,
  incoming: BlogEngagementStats,
): BlogEngagementStats {
  if (incoming.slug !== current.slug) return current;

  const views = Math.max(current.views, incoming.views);
  const likes = Math.max(current.likes, incoming.likes);
  const shares = Math.max(current.shares, incoming.shares);
  if (views === current.views && likes === current.likes && shares === current.shares) {
    return current;
  }

  return { slug: current.slug, views, likes, shares };
}

export type EngagementMetric = "likes" | "shares";

export type EngagementActionResult = {
  ok: boolean;
  changed?: boolean;
  stats?: BlogEngagementStats;
};

/**
 * Drop an optimistic +1 only when this request did not count and that +1 is still
 * the latest change. A newer higher count is left alone. A counted write keeps the higher count.
 */
export function reconcileEngagementAction(
  current: BlogEngagementStats,
  slug: string,
  metric: EngagementMetric,
  baseline: number,
  result: EngagementActionResult,
): BlogEngagementStats {
  if (current.slug !== slug) return current;

  const stillLatest = current[metric] === baseline + 1;

  if (!result.ok) {
    if (!stillLatest) return current;
    return { ...current, [metric]: baseline };
  }

  if (result.changed === false && stillLatest) {
    const rolledBack = { ...current, [metric]: baseline };
    return result.stats ? mergeBlogEngagementStats(rolledBack, result.stats) : rolledBack;
  }

  if (result.stats) return mergeBlogEngagementStats(current, result.stats);
  return current;
}
