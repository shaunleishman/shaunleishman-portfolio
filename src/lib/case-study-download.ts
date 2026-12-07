export type CaseStudyDownloadKind = "report" | "deck";

/**
 * Saved name for a case study PDF.
 *
 * The report page sets this on the anchor's `download` attribute. The PDF and
 * deck routes send the same string in `Content-Disposition`. A bare `download`
 * attribute has an empty name, and the URL ends in `/pdf` or `/deck`, so the
 * browser saves the file as `pdf` or `deck`.
 */
export function caseStudyDownloadFilename(slug: string, kind: CaseStudyDownloadKind): string {
  return kind === "deck" ? `${slug}-summary-deck.pdf` : `${slug}-heuristic-evaluation.pdf`;
}

/** Response headers for a case study PDF. The saved name matches the report-page anchor. */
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
