export type CaseStudyDownloadKind = "report" | "deck";

/**
 * Saved name for a case study download.
 * The report is `{slug}-heuristic-evaluation.pdf`.
 * The deck is `{slug}-summary-deck.pdf`.
 *
 * The request URL ends in `/pdf` or `/deck`. A bare `download` attribute
 * uses that last segment, so the browser saves the file as `pdf` or `deck`.
 */
export function caseStudyDownloadFilename(
  slug: string,
  kind: CaseStudyDownloadKind,
): string {
  const suffix = kind === "deck" ? "summary-deck" : "heuristic-evaluation";
  return `${slug}-${suffix}.pdf`;
}

/** Response headers for the PDF and deck routes. The browser cache stays off. */
export function caseStudyDownloadHeaders(
  slug: string,
  kind: CaseStudyDownloadKind,
): Record<string, string> {
  return {
    "Content-Type": "application/pdf",
    "Content-Disposition": `attachment; filename="${caseStudyDownloadFilename(slug, kind)}"`,
    "Cache-Control": "private, no-cache",
  };
}
