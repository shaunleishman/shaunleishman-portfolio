import fs from "fs";
import path from "path";

export type ServedBlogShareImage = {
  body: ArrayBuffer;
  contentType: string;
  width: number;
  height: number;
};

export type ServedBlogShareImageMeta = {
  width: number;
  height: number;
  type: string;
};

/**
 * Bytes for a blog share image.
 * The og route tries the same-extension "-og" sibling, then the card.
 * A sibling with a different extension is not a candidate. The Kano card is
 * the cream `.png` (JPEG bytes). `why-kano-model-is-about-letting-go-og.jpg`
 * is a different picture and is not served.
 * The returned body is a copy. Do not mutate it.
 */
export function readBlogShareImage(
  thumbnail: string,
  options?: { preferSameExtensionOg?: boolean },
): ServedBlogShareImage | null {
  if (!thumbnail || thumbnail.startsWith("http")) return null;

  for (const candidate of shareCandidates(thumbnail, options?.preferSameExtensionOg === true)) {
    const data = readPublicFile(candidate);
    if (!data) continue;

    const size = imageSize(data);
    return {
      body: copyBytes(data),
      contentType: imageContentType(candidate, data),
      width: size?.width ?? 0,
      height: size?.height ?? 0,
    };
  }

  return null;
}

/**
 * Type and pixel size of the file `/og/blog/[slug]` serves.
 * Null when that file cannot be read, so the caller can use the extension fallback.
 */
export function getServedBlogShareImageMeta(
  thumbnail: string | undefined,
): ServedBlogShareImageMeta | null {
  if (!thumbnail) return null;
  const image = readBlogShareImage(thumbnail, { preferSameExtensionOg: true });
  if (!image || image.width <= 0 || image.height <= 0) return null;
  return {
    width: image.width,
    height: image.height,
    type: image.contentType,
  };
}

function shareCandidates(thumbnail: string, preferSameExtensionOg: boolean): string[] {
  if (!preferSameExtensionOg) return [thumbnail];
  const ogSibling = thumbnail.replace(/(\.[a-z]+)$/i, "-og$1");
  if (ogSibling === thumbnail) return [thumbnail];
  return [ogSibling, thumbnail];
}

function copyBytes(data: Buffer): ArrayBuffer {
  const copy = new ArrayBuffer(data.byteLength);
  new Uint8Array(copy).set(data);
  return copy;
}

function readPublicFile(urlPath: string): Buffer | null {
  const publicRoot = path.resolve(process.cwd(), "public");
  const relative = urlPath.replace(/^\//, "");
  if (!relative || relative.includes("\0")) return null;

  const filePath = path.resolve(publicRoot, relative);
  if (filePath !== publicRoot && !filePath.startsWith(`${publicRoot}${path.sep}`)) return null;

  try {
    return fs.readFileSync(filePath);
  } catch {
    return null;
  }
}

function imageContentType(filePath: string, data: Buffer): string {
  if (data.length >= 3 && data[0] === 0xff && data[1] === 0xd8 && data[2] === 0xff) {
    return "image/jpeg";
  }

  if (
    data.length >= 8 &&
    data[0] === 0x89 &&
    data[1] === 0x50 &&
    data[2] === 0x4e &&
    data[3] === 0x47
  ) {
    return "image/png";
  }

  if (filePath.toLowerCase().match(/\.jpe?g$/)) return "image/jpeg";
  if (filePath.toLowerCase().endsWith(".png")) return "image/png";
  return "application/octet-stream";
}

function imageSize(data: Buffer): { width: number; height: number } | null {
  if (data.length >= 3 && data[0] === 0xff && data[1] === 0xd8 && data[2] === 0xff) {
    let offset = 2;
    while (offset + 8 < data.length) {
      if (data[offset] !== 0xff) {
        offset += 1;
        continue;
      }

      const marker = data[offset + 1];
      if (marker === 0xd8 || marker === 0xd9 || (marker >= 0xd0 && marker <= 0xd7)) {
        offset += 2;
        continue;
      }

      if (offset + 4 > data.length) return null;
      const length = data.readUInt16BE(offset + 2);
      if (length < 2 || offset + 2 + length > data.length) return null;

      if (marker >= 0xc0 && marker <= 0xc3) {
        return {
          height: data.readUInt16BE(offset + 5),
          width: data.readUInt16BE(offset + 7),
        };
      }

      offset += 2 + length;
    }
    return null;
  }

  if (
    data.length >= 24 &&
    data[0] === 0x89 &&
    data[1] === 0x50 &&
    data[2] === 0x4e &&
    data[3] === 0x47
  ) {
    return {
      width: data.readUInt32BE(16),
      height: data.readUInt32BE(20),
    };
  }

  return null;
}
