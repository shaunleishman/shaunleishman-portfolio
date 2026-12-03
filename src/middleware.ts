import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { getMetricsPath, getMetricsSecret } from "@/lib/metrics-config";
import {
  issueMetricsRewriteId,
  isInternalMetricsRewrite,
  REWRITE_ID_HEADER,
  signMetricsAccess,
} from "@/lib/metrics-rewrite-access";
import {
  applyFixedSecurityHeaders,
  buildContentSecurityPolicy,
} from "@/lib/security-headers";

/**
 * Stays on the Edge runtime as middleware.ts.
 * proxy.ts runs on Node, later in the request, which is too late for the
 * apex → www redirect: it has to run before Vercel's own redirect. Do not
 * rename this file. Having both files fails the build. The dev timing log
 * says proxy.ts even when this file is middleware.
 */

const APEX_HOST = "shaunleishmanportfolio.com";
const WWW_HOST = "www.shaunleishmanportfolio.com";

/**
 * Raster images, fonts, audio, video, and JSON. They cannot run script as a
 * document, so they skip the per-request nonce and the request-header clone.
 * SVG is not in this list: a top-level SVG can run a script, so it keeps CSP.
 */
const PASSIVE_ASSET =
  /\.(?:avif|bmp|gif|ico|jpe?g|png|webp|woff2?|ttf|otf|eot|mp3|m4a|wav|ogg|mp4|webm|json)$/i;

function requestHost(request: NextRequest) {
  return request.headers.get("host")?.split(":")[0]?.toLowerCase() ?? "";
}

/**
 * Apex → www. A fresh URL drops the incoming port. NextURL keeps that port
 * when only the host is changed, so :80 or the dev server port would survive
 * onto https.
 */
function redirectApexToWww(request: NextRequest) {
  const { pathname, search } = request.nextUrl;
  const target = new URL(`${pathname}${search}`, `https://${WWW_HOST}`);
  const response = NextResponse.redirect(target, 308);
  applyFixedSecurityHeaders(response.headers);
  return response;
}

function isPassiveAsset(pathname: string) {
  return PASSIVE_ASSET.test(pathname);
}

function isBlockedDirectPath(pathname: string) {
  const isLegacyAdmin = pathname === "/admin" || pathname.startsWith("/admin/");
  const isDirectMetrics = pathname === "/metrics" || pathname.startsWith("/metrics/");
  // Case study screenshots live in public/metrics and are shown on the public case study pages.
  const isCaseStudyAsset =
    pathname.startsWith("/metrics/case-studies/") && /\.(png|jpe?g|webp|gif|svg)$/i.test(pathname);
  return isLegacyAdmin || (isDirectMetrics && !isCaseStudyAsset);
}

function denyNotFound(csp: string) {
  const response = new NextResponse("Not Found", { status: 404 });
  applyFixedSecurityHeaders(response.headers);
  response.headers.set("Content-Security-Policy", csp);
  response.headers.set("Cache-Control", "private, no-store");
  return response;
}

function withFixedHeaders(response: NextResponse) {
  applyFixedSecurityHeaders(response.headers);
  return response;
}

function withDocumentPolicy(
  request: NextRequest,
  nonce: string,
  csp: string,
  rewritePath?: string,
  extraRequestHeaders?: Record<string, string>,
) {
  const requestHeaders = new Headers(request.headers);
  requestHeaders.set("x-nonce", nonce);
  requestHeaders.set("Content-Security-Policy", csp);
  if (extraRequestHeaders) {
    for (const [key, value] of Object.entries(extraRequestHeaders)) {
      requestHeaders.set(key, value);
    }
  }

  const response = rewritePath
    ? NextResponse.rewrite(rewriteUrl(request, rewritePath), {
        request: { headers: requestHeaders },
      })
    : NextResponse.next({ request: { headers: requestHeaders } });

  applyFixedSecurityHeaders(response.headers);
  response.headers.set("Content-Security-Policy", csp);
  return response;
}

function rewriteUrl(request: NextRequest, pathname: string) {
  const url = request.nextUrl.clone();
  url.pathname = pathname;
  return url;
}

function continueVerifiedRewrite(request: NextRequest) {
  const incoming = request.headers.get("x-nonce");
  const nonce =
    incoming && /^[A-Za-z0-9+/=]+$/.test(incoming)
      ? incoming
      : Buffer.from(crypto.randomUUID()).toString("base64");
  const csp = buildContentSecurityPolicy(nonce);
  const requestHeaders = new Headers(request.headers);
  requestHeaders.set("x-nonce", nonce);
  requestHeaders.set("Content-Security-Policy", csp);
  // The one-time id is request-only. Do not forward it, and do not set it on the response.
  requestHeaders.delete(REWRITE_ID_HEADER);

  const response = NextResponse.next({ request: { headers: requestHeaders } });
  applyFixedSecurityHeaders(response.headers);
  response.headers.set("Content-Security-Policy", csp);
  return response;
}

export async function middleware(request: NextRequest) {
  // Must run before Vercel’s incomplete apex redirect. In the Vercel dashboard,
  // set the apex domain to “No Redirect” so this middleware handles it.
  if (requestHost(request) === APEX_HOST) {
    return redirectApexToWww(request);
  }

  const { pathname } = request.nextUrl;
  const metricsPath = getMetricsPath();
  const isSecretMetrics = pathname === metricsPath || pathname.startsWith(`${metricsPath}/`);

  if (isBlockedDirectPath(pathname)) {
    if (await isInternalMetricsRewrite(request.headers)) {
      return continueVerifiedRewrite(request);
    }
    const nonce = Buffer.from(crypto.randomUUID()).toString("base64");
    return denyNotFound(buildContentSecurityPolicy(nonce));
  }

  // Secret-path files still have to rewrite onto /metrics. A passive extension
  // on that URL is not a public file.
  if (isPassiveAsset(pathname) && !isSecretMetrics) {
    return withFixedHeaders(NextResponse.next());
  }

  const nonce = Buffer.from(crypto.randomUUID()).toString("base64");
  const csp = buildContentSecurityPolicy(nonce);

  if (isSecretMetrics) {
    const suffix = pathname.slice(metricsPath.length);
    const extra: Record<string, string> = {};
    const secret = getMetricsSecret();
    if (secret) {
      extra["x-metrics-access"] = await signMetricsAccess(secret, nonce);
    } else {
      extra["x-metrics-access"] = "1";
      extra[REWRITE_ID_HEADER] = issueMetricsRewriteId();
    }
    return withDocumentPolicy(request, nonce, csp, `/metrics${suffix}`, extra);
  }

  return withDocumentPolicy(request, nonce, csp);
}

export const config = {
  matcher: [
    {
      source: "/((?!_next/static|_next/image).*)",
      missing: [
        { type: "header", key: "next-router-prefetch" },
        { type: "header", key: "purpose", value: "prefetch" },
      ],
    },
    // Prefetches skip the matcher above. Direct /metrics and /admin still 404,
    // including those prefetches. The secret path is not listed here.
    "/metrics",
    "/metrics/:path*",
    "/admin",
    "/admin/:path*",
  ],
};
