const crypto = require("crypto");
const { v2: cloudinary } = require("cloudinary");
function isCloudinaryConfigured() {
return Boolean(
process.env.CLOUDINARY_URL ||
(process.env.CLOUDINARY_CLOUD_NAME && process.env.CLOUDINARY_API_KEY && process.env.CLOUDINARY_API_SECRET)
);
}
let configured = false;
function ensureConfigured() {
if (!isCloudinaryConfigured()) {
throw new Error("Missing Cloudinary configuration (CLOUDINARY_CLOUD_NAME, CLOUDINARY_API_KEY, CLOUDINARY_API_SECRET)");
}
if (!configured) {
if (!process.env.CLOUDINARY_URL) {
cloudinary.config({
cloud_name: process.env.CLOUDINARY_CLOUD_NAME,
api_key: process.env.CLOUDINARY_API_KEY,
api_secret: process.env.CLOUDINARY_API_SECRET,
secure: true
});
} else {
cloudinary.config({ secure: true });
}
configured = true;
}
}
function sanitizeFileName(fileName) {
return String(fileName || "file").replace(/[^a-zA-Z0-9._-]/g, "_").slice(-100);
}
function isMediaMime(mime) {
return /^(image|video|audio)\//.test(mime || "");
}
async function uploadMedia(file, folder = "chat-media") {
ensureConfigured();
const day = new Date().toISOString().slice(0, 10);
const id = crypto.randomUUID();
// Images/video/audio get a clean id. Documents (PDF, Office, zip, text) are
// uploaded as "raw" files and keep their original name, so the extension
// survives in the URL and PDFs are not treated as images (which broke
// opening them and is blocked on free accounts).
const publicId = isMediaMime(file.mimetype) ? id : `${id}-${sanitizeFileName(file.originalname)}`;
const result = await new Promise((resolve, reject) => {
const stream = cloudinary.uploader.upload_stream(
{ folder: `${folder}/${day}`, public_id: publicId, resource_type: isMediaMime(file.mimetype) ? "auto" : "raw" },
(error, uploaded) => (error ? reject(error) : resolve(uploaded))
);
stream.end(file.buffer);
});
return {
key: result.public_id,
url: result.secure_url,
originalName: file.originalname,
mimeType: file.mimetype,
size: file.size,
provider: "cloudinary",
resourceType: result.resource_type
};
}
async function deleteMedia(publicId, resourceType = "image") {
ensureConfigured();
await cloudinary.uploader.destroy(publicId, { resource_type: resourceType || "image", invalidate: true });
}
module.exports = { uploadMedia, deleteMedia, isCloudinaryConfigured };
