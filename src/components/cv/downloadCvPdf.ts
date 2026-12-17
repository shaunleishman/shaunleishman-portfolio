import { getCvPdfFilename } from "@/lib/cv-pdf-filename";

/** Long enough for the browser to start the save. Do not revoke in the same turn as the click. */
const BLOB_URL_LIFETIME_MS = 1000;

let inFlight: Promise<void> | null = null;

function savePdfBlob(blob: Blob) {
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = getCvPdfFilename();
  link.tabIndex = -1;
  link.setAttribute("aria-hidden", "true");
  link.style.position = "fixed";
  link.style.left = "-9999px";
  link.style.top = "0";
  document.body.appendChild(link);
  link.click();
  window.setTimeout(() => {
    link.remove();
    URL.revokeObjectURL(url);
  }, BLOB_URL_LIFETIME_MS);
}

export function downloadCvPdf(): Promise<void> {
  if (inFlight) return inFlight;

  const request = (async () => {
    const response = await fetch("/api/cv/pdf", { cache: "no-store" });
    if (!response.ok) {
      throw new Error("PDF generation failed");
    }
    const blob = await response.blob();
    savePdfBlob(blob);
  })().finally(() => {
    inFlight = null;
  });

  inFlight = request;
  return request;
}
