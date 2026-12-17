// Client-side image optimisation applied before upload: photos are resized to
// at most 1920px on the long edge and re-encoded (WebP, JPEG fallback).
// Small files, GIFs and SVGs are sent untouched; if re-encoding would not
// make the file smaller, the original is kept.
const MAX_EDGE = 1920;
const QUALITY = 0.82;
const MIN_BYTES = 300 * 1024;
function toBlob(canvas, type, quality) {
return new Promise((resolve) => canvas.toBlob((blob) => resolve(blob), type, quality));
}
export async function compressImage(file) {
try {
if (!file || !file.type.startsWith("image/")) return file;
if (/gif|svg/.test(file.type) || file.size < MIN_BYTES) return file;
if (typeof createImageBitmap !== "function") return file;
const bitmap = await createImageBitmap(file);
const scale = Math.min(1, MAX_EDGE / Math.max(bitmap.width, bitmap.height));
const width = Math.max(1, Math.round(bitmap.width * scale));
const height = Math.max(1, Math.round(bitmap.height * scale));
const canvas = document.createElement("canvas");
canvas.width = width;
canvas.height = height;
const ctx = canvas.getContext("2d");
ctx.drawImage(bitmap, 0, 0, width, height);
if (bitmap.close) bitmap.close();
let blob = await toBlob(canvas, "image/webp", QUALITY);
if (!blob || blob.type !== "image/webp") {
// Browsers without WebP encoding (older Safari): JPEG on a white background.
ctx.globalCompositeOperation = "destination-over";
ctx.fillStyle = "#ffffff";
ctx.fillRect(0, 0, width, height);
blob = await toBlob(canvas, "image/jpeg", QUALITY);
}
if (!blob || blob.size >= file.size) return file;
const ext = blob.type === "image/webp" ? "webp" : "jpg";
const baseName = (file.name || "image").replace(/\.[^.]+$/, "");
return new File([blob], `${baseName}.${ext}`, { type: blob.type });
} catch {
return file;
}
}
// Cloudinary can resize/convert on delivery: smaller downloads in the chat,
// while the full-screen viewer still opens the original.
export function optimizedImageUrl(url, width = 1080) {
if (!url || !url.includes("res.cloudinary.com") || !url.includes("/image/upload/")) return url;
return url.replace("/image/upload/", `/image/upload/f_auto,q_auto,w_${width},c_limit/`);
}
