import type { ApplicationCvMode } from "@/content/applications";
import { savePdfFromResponse, shareDownload } from "@/components/cv/savePdfBlob";

export function downloadApplicationCvPdf(slug: string, cvMode: ApplicationCvMode | undefined) {
  if (cvMode !== "tailored") {
    return shareDownload("shared-cv", async () => {
      const response = await fetch("/api/cv/pdf", { cache: "no-store" });
      await savePdfFromResponse(response, "cv.pdf");
    });
  }

  return shareDownload(`application-cv:${slug}`, async () => {
    const response = await fetch(`/api/cv/applications/${encodeURIComponent(slug)}/pdf`, {
      cache: "no-store",
    });
    await savePdfFromResponse(response, "cv.pdf");
  });
}
