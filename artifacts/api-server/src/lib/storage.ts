import { randomUUID } from "node:crypto";

export const MAX_PRODUCT_IMAGE_BYTES = 5 * 1024 * 1024; // 5 MB

const ALLOWED_IMAGE_TYPES: Record<string, string> = {
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
  "image/avif": "avif",
};

export function extensionForImageMime(contentType: string): string | null {
  return ALLOWED_IMAGE_TYPES[contentType.trim().toLowerCase()] ?? null;
}

export function buildProductImagePath(sellerId: number, contentType: string): string {
  const ext = extensionForImageMime(contentType);
  if (!ext) {
    throw new Error("Unsupported image format. Use JPEG, PNG, WebP, or AVIF.");
  }
  return `sellers/${sellerId}/${randomUUID()}.${ext}`;
}

function storageConfig() {
  const url = process.env.SUPABASE_URL?.trim().replace(/\/+$/, "") || null;
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY?.trim() || null;
  const bucket = process.env.SUPABASE_STORAGE_BUCKET?.trim() || "product-images";
  return { url, serviceKey, bucket };
}

export function isSupabaseStorageConfigured(): boolean {
  const { url, serviceKey } = storageConfig();
  return url !== null && serviceKey !== null;
}

export async function createSignedProductImageUpload(input: {
  sellerId: number;
  contentType: string;
}): Promise<{ uploadUrl: string; publicUrl: string; maxBytes: number }> {
  const { url, serviceKey, bucket } = storageConfig();
  if (!url || !serviceKey) {
    throw new Error("Image uploads are not configured yet.");
  }
  const objectPath = buildProductImagePath(input.sellerId, input.contentType);
  const signEndpoint = `${url}/storage/v1/object/upload/sign/${encodeURIComponent(bucket)}/${objectPath}`;
  const response = await fetch(signEndpoint, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${serviceKey}`,
      apikey: serviceKey,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({}),
    signal: AbortSignal.timeout(10_000),
  });

  const payload = (await response.json().catch(() => null)) as
    | { url?: unknown }
    | null;
  if (!response.ok || typeof payload?.url !== "string" || !payload.url) {
    throw new Error("Could not prepare image upload with storage provider.");
  }

  const relativePath = payload.url.startsWith("/") ? payload.url : `/${payload.url}`;
  const uploadUrl = relativePath.startsWith("/storage/v1/")
    ? `${url}${relativePath}`
    : `${url}/storage/v1${relativePath}`;
  const publicUrl = `${url}/storage/v1/object/public/${encodeURIComponent(bucket)}/${objectPath}`;

  return { uploadUrl, publicUrl, maxBytes: MAX_PRODUCT_IMAGE_BYTES };
}
