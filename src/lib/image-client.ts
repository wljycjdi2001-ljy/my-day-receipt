/**
 * Client-side image compression & MIME validation.
 * Resizes uploaded everyday photos to max 1024px JPEG (~120-250KB) before sending
 * to keep Vision latency low and prevent bandwidth spikes on mobile networks.
 */
const ALLOWED_TYPES = new Set([
  "image/jpeg",
  "image/jpg",
  "image/png",
  "image/webp",
  "image/heic",
]);

const MAX_RAW_BYTES = 12 * 1024 * 1024; // 12MB raw phone photo cap

export async function compressImageForUpload(file: File): Promise<{
  base64: string;
  mimeType: string;
  width: number;
  height: number;
  bytes: number;
}> {
  if (!ALLOWED_TYPES.has(file.type.toLowerCase()) && !file.type.startsWith("image/")) {
    throw new Error("UNSUPPORTED_IMAGE_TYPE");
  }
  if (file.size > MAX_RAW_BYTES) {
    throw new Error("IMAGE_TOO_LARGE");
  }

  const dataUrl = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(new Error("FILE_READ_ERROR"));
    reader.readAsDataURL(file);
  });

  const img = await new Promise<HTMLImageElement>((resolve, reject) => {
    const el = new Image();
    el.onload = () => resolve(el);
    el.onerror = () => reject(new Error("IMAGE_DECODE_ERROR"));
    el.src = dataUrl;
  });

  const maxDim = 1024;
  let width = img.naturalWidth || img.width;
  let height = img.naturalHeight || img.height;

  if (width > maxDim || height > maxDim) {
    const ratio = Math.min(maxDim / width, maxDim / height);
    width = Math.round(width * ratio);
    height = Math.round(height * ratio);
  }

  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("CANVAS_UNAVAILABLE");

  ctx.drawImage(img, 0, 0, width, height);
  const compressedDataUrl = canvas.toDataURL("image/jpeg", 0.82);
  const base64 = compressedDataUrl.split(",")[1] || "";

  return {
    base64,
    mimeType: "image/jpeg",
    width,
    height,
    bytes: Math.round((base64.length * 3) / 4),
  };
}
