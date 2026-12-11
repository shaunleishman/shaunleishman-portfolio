import { BlobNotFoundError, get, put } from "@vercel/blob";

export function hasBlobStorage(): boolean {
  return Boolean(process.env.BLOB_READ_WRITE_TOKEN || process.env.BLOB_STORE_ID);
}

export async function readJsonFromBlob(pathname: string): Promise<unknown | null> {
  try {
    return await readJsonFromBlobOrThrow(pathname);
  } catch {
    return null;
  }
}

/**
 * Like `readJsonFromBlob`, but a failed read throws.
 * Null still means the blob is not configured or the file is missing.
 * Callers that write the blob back must use this, so an error is not saved as an empty store.
 */
export async function readJsonFromBlobOrThrow(pathname: string): Promise<unknown | null> {
  if (!hasBlobStorage()) return null;

  try {
    const result = await get(pathname, { access: "private" });
    if (!result) return null;
    if (result.statusCode !== 200 || !result.stream) {
      throw new Error(`[blob] Unreadable ${pathname} (status ${result.statusCode})`);
    }

    const text = await new Response(result.stream).text();
    return JSON.parse(text) as unknown;
  } catch (error) {
    if (error instanceof BlobNotFoundError) return null;
    console.error(`[blob] Failed to read ${pathname}`, error);
    throw error;
  }
}

export async function writeJsonToBlob(pathname: string, data: unknown): Promise<boolean> {
  if (!hasBlobStorage()) return false;

  try {
    await put(pathname, JSON.stringify(data), {
      access: "private",
      addRandomSuffix: false,
      allowOverwrite: true,
      contentType: "application/json",
    });
    return true;
  } catch (error) {
    console.error(`[blob] Failed to write ${pathname}`, error);
    return false;
  }
}
