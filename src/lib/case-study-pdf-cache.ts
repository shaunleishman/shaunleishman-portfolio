import type { HyphenationCallback } from "@react-pdf/types";
import { siteConfig } from "@/content/projects";
import type { HeuristicEvaluation } from "@/content/heuristic-evaluations/types";
import type { CaseStudyDownloadKind } from "@/lib/case-study-download";

/** The font store `renderToBuffer` closes over. Pass that same export. */
type CaseStudyFontStore = {
  hyphenationCallback: HyphenationCallback | null;
  registerHyphenationCallback: (callback: HyphenationCallback) => void;
  getHyphenationCallback: () => HyphenationCallback | null;
};

/** Keep a word on one line. React-pdf's default splits words with hyphens. */
const wholeWord: HyphenationCallback = (word) => [word];

/**
 * The hyphenation callback is process-wide on a font store. Set whole-word
 * wrapping only while a case study document renders, then restore the previous
 * callback, including null. Leaving it registered changes later CV and
 * cover-letter PDFs. Renders run one at a time so two case study documents
 * cannot clear each other. The store has to be the one `renderToBuffer` uses.
 */
async function withWholeWordHyphenation<T>(
  font: CaseStudyFontStore,
  render: () => Promise<T>,
): Promise<T> {
  const previous = font.getHyphenationCallback();
  font.registerHyphenationCallback(wholeWord);
  try {
    return await render();
  } finally {
    font.hyphenationCallback = previous;
  }
}

type CacheSlot = {
  /** Kind, site name, brand, domain, site URL, and the evaluation JSON. */
  stamp: string;
  buffer: Uint8Array;
};

const cache = new WeakMap<
  HeuristicEvaluation,
  Partial<Record<CaseStudyDownloadKind, CacheSlot>>
>();

let renderQueue: Promise<void> = Promise.resolve();

function enqueue<T>(task: () => Promise<T>): Promise<T> {
  const run = renderQueue.then(task, task);
  renderQueue = run.then(
    () => undefined,
    () => undefined,
  );
  return run;
}

function stampFor(kind: CaseStudyDownloadKind, evaluation: HeuristicEvaluation): string {
  return JSON.stringify({
    kind,
    name: siteConfig.name,
    brand: siteConfig.brand,
    domain: siteConfig.domain,
    siteUrl: siteConfig.siteUrl,
    evaluation,
  });
}

function readBuffer(
  evaluation: HeuristicEvaluation,
  kind: CaseStudyDownloadKind,
  stamp: string,
): Uint8Array | undefined {
  const slot = cache.get(evaluation)?.[kind];
  if (!slot || slot.stamp !== stamp) return undefined;
  return slot.buffer;
}

/**
 * Reuse one rendered buffer per evaluation object and kind.
 * The stamp is stored on that object the first time the buffer is built.
 * A failed render is not stored. Copy the returned bytes into the response;
 * do not mutate the cached buffer.
 */
export async function getCachedCaseStudyPdf(
  kind: CaseStudyDownloadKind,
  evaluation: HeuristicEvaluation,
  font: CaseStudyFontStore,
  render: () => Promise<Uint8Array | Buffer>,
): Promise<Uint8Array> {
  const stamp = stampFor(kind, evaluation);
  const hit = readBuffer(evaluation, kind, stamp);
  if (hit) return hit;

  return enqueue(async () => {
    const again = readBuffer(evaluation, kind, stamp);
    if (again) return again;

    const rendered = await withWholeWordHyphenation(font, render);
    const buffer = new Uint8Array(rendered);
    const slots = cache.get(evaluation) ?? {};
    slots[kind] = { stamp, buffer };
    cache.set(evaluation, slots);
    return buffer;
  });
}
