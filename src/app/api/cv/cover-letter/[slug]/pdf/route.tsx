import { NextResponse } from "next/server";
import { renderToBuffer } from "@react-pdf/renderer";
import { CoverLetterPdfDocument } from "@/components/cv/CoverLetterPdfDocument";
import {
  coverLetterShared,
  getApplicationBySlug,
  getCoverLetterPdfFilename,
} from "@/content/applications";
import { siteConfig } from "@/content/projects";
import { getCachedPdfBuffer } from "@/lib/application-pdf-cache";

export const runtime = "nodejs";

type RouteContext = {
  params: Promise<{ slug: string }>;
};

export async function GET(_request: Request, context: RouteContext) {
  const { slug } = await context.params;
  const application = getApplicationBySlug(slug);

  if (!application?.hasCoverLetter) {
    return NextResponse.json({ error: "Cover letter not found" }, { status: 404 });
  }

  try {
    // The filename month is outside this stamp. A new month must not render again.
    const stamp = JSON.stringify({
      kind: "cover-letter",
      slug: application.slug,
      company: application.company,
      jobTitle: application.jobTitle,
      roleMeta: application.roleMeta,
      greeting: application.greeting ?? "",
      paragraphs: application.paragraphs ?? [],
      closing: application.closing ?? "",
      shared: coverLetterShared,
      name: siteConfig.name,
      brand: siteConfig.brand,
    });
    const buffer = await getCachedPdfBuffer(stamp, () =>
      renderToBuffer(<CoverLetterPdfDocument letter={application} />),
    );

    return new NextResponse(new Uint8Array(buffer), {
      headers: {
        "Content-Type": "application/pdf",
        "Content-Disposition": `attachment; filename="${getCoverLetterPdfFilename(application)}"`,
        "Cache-Control": "private, no-cache",
      },
    });
  } catch {
    return NextResponse.json({ error: "PDF generation failed" }, { status: 500 });
  }
}
