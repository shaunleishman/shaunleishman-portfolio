import { connection } from "next/server";
import { notFound, redirect } from "next/navigation";
import { applications, getApplicationBySlug } from "@/content/applications";
import { getMetricsPath } from "@/lib/metrics-config";

type PageProps = {
  params: Promise<{ slug: string }>;
};

export function generateStaticParams() {
  return applications.map((application) => ({ slug: application.slug }));
}

/**
 * Old letter URL. Same absolute-path rule as the gallery redirect.
 * `../../applications/{slug}` drops the secret segment.
 * An unknown slug stops here. The target uses the stored slug, not the raw param.
 */
export default async function CoverLetterDetailRedirect({ params }: PageProps) {
  await connection();
  const { slug } = await params;
  const application = getApplicationBySlug(slug);

  if (!application) {
    notFound();
  }

  redirect(`${getMetricsPath()}/applications/${application.slug}`);
}
