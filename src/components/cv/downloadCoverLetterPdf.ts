import { savePdfFromResponse, shareDownload } from "@/components/cv/savePdfBlob";

export function downloadCoverLetterPdf(slug: string) {
  return shareDownload(`cover-letter:${slug}`, async () => {
    const response = await fetch(`/api/cv/cover-letter/${encodeURIComponent(slug)}/pdf`, {
      cache: "no-store",
    });
    // The saved name is the response Content-Disposition, which matches the route.
    await savePdfFromResponse(response, "cover-letter.pdf");
  });
}
