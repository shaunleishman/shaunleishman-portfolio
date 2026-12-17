import { renderToBuffer } from "@react-pdf/renderer";
import { CvPdfDocument } from "@/components/cv/CvPdfDocument";
import { cvContent } from "@/content/cv";
import { siteConfig } from "@/content/projects";

type CachedPdf = {
  stamp: string;
  buffer: Buffer;
};

let cached: CachedPdf | null = null;
let pending: Promise<Buffer> | null = null;
let pendingStamp: string | null = null;

/**
 * The download filename's month is not part of this stamp.
 * The response still sends Cache-Control: private, no-cache, so that month can change on the next request.
 * A failed render is not stored.
 */
function cvPdfStamp() {
  return JSON.stringify({
    content: cvContent,
    name: siteConfig.name,
    quote: siteConfig.quote,
    brand: siteConfig.brand,
  });
}

export function getCvPdfBuffer(): Promise<Buffer> {
  const stamp = cvPdfStamp();
  if (cached?.stamp === stamp) return Promise.resolve(cached.buffer);
  if (pending && pendingStamp === stamp) return pending;

  pendingStamp = stamp;
  const render = renderToBuffer(<CvPdfDocument />)
    .then((buffer) => {
      const copy = Buffer.from(buffer);
      cached = { stamp, buffer: copy };
      return copy;
    })
    .finally(() => {
      if (pendingStamp === stamp) {
        pending = null;
        pendingStamp = null;
      }
    });

  pending = render;
  return render;
}
