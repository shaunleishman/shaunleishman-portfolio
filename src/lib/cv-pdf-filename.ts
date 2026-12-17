/**
 * Client download buttons import this file on its own.
 * Importing the helper from content/cv.ts also loads the CV copy and the project catalog.
 */
export function getCvPdfFilename(date = new Date()) {
  const month = date.toLocaleString("en-GB", { month: "long" });
  const year = date.getFullYear();
  return `Shaun-Leishman-UX-Designer-CV-${month}-${year}.pdf`;
}
