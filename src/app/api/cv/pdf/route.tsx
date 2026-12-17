import { NextResponse } from "next/server";
import { getCvPdfBuffer } from "@/lib/cv-pdf-buffer";
import { getCvPdfFilename } from "@/lib/cv-pdf-filename";

export const runtime = "nodejs";

export async function GET() {
  try {
    const buffer = await getCvPdfBuffer();

    return new NextResponse(new Uint8Array(buffer), {
      headers: {
        "Content-Type": "application/pdf",
        "Content-Disposition": `attachment; filename="${getCvPdfFilename()}"`,
        "Cache-Control": "private, no-cache",
      },
    });
  } catch {
    return NextResponse.json({ error: "PDF generation failed" }, { status: 500 });
  }
}
