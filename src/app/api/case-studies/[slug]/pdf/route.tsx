import { NextResponse } from "next/server";
import { Font, renderToBuffer } from "@react-pdf/renderer";
import { CaseStudyPdfDocument } from "@/components/case-studies/CaseStudyPdfDocument";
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
    const buffer = await getCachedCaseStudyPdf("report", evaluation, Font, () =>
      renderToBuffer(<CaseStudyPdfDocument evaluation={evaluation} />),
    );

    return new NextResponse(new Uint8Array(buffer), {
      headers: caseStudyDownloadHeaders(slug, "report"),
    });
  } catch {
    return NextResponse.json({ error: "PDF generation failed" }, { status: 500 });
  }
}
