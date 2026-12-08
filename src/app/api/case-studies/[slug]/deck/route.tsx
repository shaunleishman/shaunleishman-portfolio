import { NextResponse } from "next/server";
import { Font, renderToBuffer } from "@react-pdf/renderer";
import { CaseStudyDeckDocument } from "@/components/case-studies/CaseStudyDeckDocument";
import { getEvaluationBySlug } from "@/content/heuristic-evaluations";
import { getCachedCaseStudyPdf } from "@/lib/case-study-pdf-cache";
import { caseStudyDownloadHeaders } from "@/lib/case-study-download";

export const runtime = "nodejs";

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ slug: string }> },
) {
  const { slug } = await params;
  const evaluation = getEvaluationBySlug(slug);

  if (!evaluation) {
    return NextResponse.json({ error: "Case study not found" }, { status: 404 });
  }

  try {
    const buffer = await getCachedCaseStudyPdf("deck", evaluation, Font, () =>
      renderToBuffer(<CaseStudyDeckDocument evaluation={evaluation} />),
    );

    return new NextResponse(new Uint8Array(buffer), {
      headers: caseStudyDownloadHeaders(slug, "deck"),
    });
  } catch {
    return NextResponse.json({ error: "Deck generation failed" }, { status: 500 });
  }
}
