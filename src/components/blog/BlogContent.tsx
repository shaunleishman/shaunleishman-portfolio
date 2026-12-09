import type { ComponentType, ReactNode } from "react";
import Image from "next/image";
import { KanoCategoryOverview } from "./kano/KanoCategoryOverview";
import { KanoCurveExplorer } from "./kano/KanoCurveExplorer";
import { KanoExpectationShift } from "./kano/KanoExpectationShift";
import { RouteCheckCalculator } from "./route-check/RouteCheckCalculator";
import { ProximityExplorer } from "./grouping/ProximityExplorer";
import { SimilarityExplorer } from "./grouping/SimilarityExplorer";
import { CommonRegionExplorer } from "./grouping/CommonRegionExplorer";
import { ConnectednessExplorer } from "./grouping/ConnectednessExplorer";
import { Reveal } from "@/components/ui/Reveal";

const VIZ_COMPONENTS: Record<string, ComponentType> = {
  "kano-overview": KanoCategoryOverview,
  "kano-curve": KanoCurveExplorer,
  "kano-shift": KanoExpectationShift,
  "route-check": RouteCheckCalculator,
  "grouping-proximity": ProximityExplorer,
  "grouping-similarity": SimilarityExplorer,
  "grouping-common-region": CommonRegionExplorer,
  "grouping-connectedness": ConnectednessExplorer,
};

function escapeHtml(value: string) {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

function isSafeHref(href: string) {
  return (
    href.startsWith("/") ||
    href.startsWith("#") ||
    href.startsWith("https://") ||
    href.startsWith("http://") ||
    href.startsWith("mailto:")
  );
}

function renderMarkdownBlock(block: string, key: number) {
  const imageMatch = block.match(/^!\[([^\]]*)\]\(([^)]+)\)$/);
  if (imageMatch) {
    const [, alt, src] = imageMatch;
    if (!src.startsWith("/")) {
      return null;
    }
    return (
      <Reveal key={key} variant="fade">
        <figure className="my-8 overflow-hidden rounded-2xl border border-[var(--color-border)] bg-[var(--color-bg-muted)]">
          <Image
            src={src}
            alt={alt}
            width={1200}
            height={675}
            className="h-auto w-full"
            sizes="(max-width: 768px) 100vw, 768px"
          />
        </figure>
      </Reveal>
    );
  }

  if (block.startsWith("## ")) {
    return (
      <Reveal key={key} variant="up">
        <h2 className="text-h3 font-semibold text-[var(--color-text-primary)] mt-10 mb-4">
          {block.replace("## ", "")}
        </h2>
      </Reveal>
    );
  }
  if (block.startsWith("- ")) {
    const items = block.split("\n").filter((l) => l.startsWith("- "));
    return (
      <Reveal key={key} variant="up">
        <ul className="list-disc pl-5 space-y-2 my-4">
          {items.map((item, j) => (
            <li key={j}>{item.replace("- ", "")}</li>
          ))}
        </ul>
      </Reveal>
    );
  }
  const withLinks = escapeHtml(block)
    .replace(
      /\[([^\]]+)\]\(([^)]+)\)/g,
      (_match, label: string, href: string) => {
        if (!isSafeHref(href)) {
          return label;
        }
        return `<a href="${escapeHtml(href)}" class="text-[var(--color-accent)] hover:underline" rel="noopener noreferrer">${label}</a>`;
      },
    )
    .replace(/\*\*([^*]+)\*\*/g, "<strong>$1</strong>");
  return (
    <Reveal key={key} variant="fade">
      <p
        className="text-body-lg text-[var(--color-text-secondary)] my-4"
        dangerouslySetInnerHTML={{ __html: withLinks }}
      />
    </Reveal>
  );
}

/**
 * Server-rendered markdown with optional <!-- viz:id --> embed markers.
 * Widget imports stay static. A dynamic loader can leave a gap on the article.
 */
export function BlogContent({ content }: { content: string }) {
  const segments = content.split(/<!--\s*viz:([\w-]+)\s*-->/);
  const nodes: ReactNode[] = [];
  let key = 0;

  for (let i = 0; i < segments.length; i++) {
    if (i % 2 === 1) {
      const Viz = VIZ_COMPONENTS[segments[i]];
      if (Viz) {
        nodes.push(
          <Reveal key={`viz-${key++}`} variant="scale" delay={40}>
            <div>
              <Viz />
            </div>
          </Reveal>,
        );
      }
      continue;
    }

    const text = segments[i].trim();
    if (!text) continue;

    text.split("\n\n").forEach((block) => {
      const trimmed = block.trim();
      if (!trimmed) return;
      const node = renderMarkdownBlock(trimmed, key++);
      if (node) nodes.push(node);
    });
  }

  return <>{nodes}</>;
}
