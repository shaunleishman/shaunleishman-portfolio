import { getMetricsSecret } from "@/lib/metrics-config";

/**
 * Proves a `/metrics` request was rewritten from the secret path.
 *
 * Next re-enters middleware on that rewritten path. The second request still
 * carries `x-metrics-access`, and a visitor can send the same header, so the
 * literal value `1` is not proof of a rewrite.
 *
 * With `METRICS_SECRET`, `METRICS_PASSWORD`, or `ADMIN_PASSWORD`, the proof is
 * HMAC-SHA256 of `metrics-access:${nonce}`. Both passes and the metrics layout
 * can check it without shared memory.
 *
 * Without a signing secret, the proof is a one-time id in `x-metrics-rewrite`.
 * That id is not the CSP nonce and is never set on the response. It only works
 * inside this process.
 */

const REWRITE_ID_HEADER = "x-metrics-rewrite";
const MAX_PENDING_REWRITES = 100;

const pendingRewriteIds = new Set<string>();

type HeaderList = { get(name: string): string | null };

export function issueMetricsRewriteId(): string {
  const id = crypto.randomUUID();
  pendingRewriteIds.add(id);
  while (pendingRewriteIds.size > MAX_PENDING_REWRITES) {
    const oldest = pendingRewriteIds.values().next().value;
    if (!oldest) break;
    pendingRewriteIds.delete(oldest);
  }
  return id;
}

export function consumeMetricsRewriteId(id: string | null): boolean {
  if (!id || !pendingRewriteIds.has(id)) return false;
  pendingRewriteIds.delete(id);
  return true;
}

export async function signMetricsAccess(secret: string, nonce: string): Promise<string> {
  const key = await crypto.subtle.importKey(
    "raw",
    new TextEncoder().encode(secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"],
  );
  const signature = await crypto.subtle.sign(
    "HMAC",
    key,
    new TextEncoder().encode(`metrics-access:${nonce}`),
  );
  return [...new Uint8Array(signature)].map((byte) => byte.toString(16).padStart(2, "0")).join("");
}

function signaturesMatch(actual: string, expected: string): boolean {
  if (actual.length !== expected.length) return false;
  let mismatch = 0;
  for (let index = 0; index < actual.length; index += 1) {
    mismatch |= actual.charCodeAt(index) ^ expected.charCodeAt(index);
  }
  return mismatch === 0;
}

/** Layout gate. Without a signing secret this is still the literal `1`. */
export async function hasMetricsPageAccess(headerList: HeaderList): Promise<boolean> {
  const access = headerList.get("x-metrics-access");
  const secret = getMetricsSecret();
  if (!secret) return access === "1";

  const nonce = headerList.get("x-nonce");
  if (!access || !nonce) return false;
  const expected = await signMetricsAccess(secret, nonce);
  return signaturesMatch(access, expected);
}

/**
 * Second middleware pass. A client-supplied `x-metrics-access: 1` is rejected.
 * The one-time id is consumed so it cannot be replayed.
 */
export async function isInternalMetricsRewrite(headerList: HeaderList): Promise<boolean> {
  if (getMetricsSecret()) return hasMetricsPageAccess(headerList);
  return consumeMetricsRewriteId(headerList.get(REWRITE_ID_HEADER));
}

export { REWRITE_ID_HEADER };
