import { connection } from "next/server";
import { redirect } from "next/navigation";
import { getMetricsPath } from "@/lib/metrics-config";

/**
 * Old gallery URL. The path has to be absolute.
 * A relative `../applications` hop is resolved against `/cover-letter`
 * and drops the secret segment (`/internal/applications`).
 * `connection()` reads METRICS_PATH on the request, not at build time.
 */
export default async function CoverLetterGalleryRedirect() {
  await connection();
  redirect(`${getMetricsPath()}/applications`);
}
