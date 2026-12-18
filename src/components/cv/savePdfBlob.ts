/** Keep the object URL long enough for the browser to start the save. */
export const BLOB_URL_LIFETIME_MS = 1000;

const inflight = new Map<string, Promise<void>>();

export function filenameFromContentDisposition(header: string | null): string | null {
  if (!header) return null;
  const quoted = /filename="([^"]+)"/i.exec(header);
  if (quoted?.[1]) return quoted[1];
  const bare = /filename=([^;\s]+)/i.exec(header);
  return bare?.[1] ?? null;
}

/**
 * One download per key. A second click joins the request already running
 * instead of starting another save.
 */
export function shareDownload(key: string, task: () => Promise<void>): Promise<void> {
  const existing = inflight.get(key);
  if (existing) return existing;

  const job = task().finally(() => {
    if (inflight.get(key) === job) inflight.delete(key);
  });
  inflight.set(key, job);
  return job;
}

/**
 * Save a PDF without revoking the blob in the same turn.
 * Some browsers cancel the download when the URL is revoked immediately.
 * The anchor stays off-screen. `display: none` can also cancel the save.
 * Do not await the timer. The button should return to idle once the click has fired.
 */
export function savePdfBlob(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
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

export async function savePdfFromResponse(response: Response, fallbackName: string) {
  if (!response.ok) {
    throw new Error("PDF generation failed");
  }

  const filename =
    filenameFromContentDisposition(response.headers.get("Content-Disposition")) ?? fallbackName;
  const blob = await response.blob();
  savePdfBlob(blob, filename);
}
