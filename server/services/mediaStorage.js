const Setting = require("../models/Setting");
const s3Service = require("./s3");
const cloudinaryService = require("./cloudinaryService");
const PROVIDERS = {
s3: { label: "AWS S3 bucket", isConfigured: s3Service.isS3Configured },
cloudinary: { label: "Cloudinary", isConfigured: cloudinaryService.isCloudinaryConfigured }
};
const SETTING_KEY = "mediaStorageProvider";
let cached = { value: null, at: 0 };
const CACHE_MS = 15000;
function defaultProvider() {
const fromEnv = String(process.env.STORAGE_PROVIDER || "").toLowerCase();
if (PROVIDERS[fromEnv]) return fromEnv;
if (PROVIDERS.s3.isConfigured()) return "s3";
if (PROVIDERS.cloudinary.isConfigured()) return "cloudinary";
return "s3";
}
// Admin's choice (saved in the DB) wins over the environment default.
async function getActiveProvider() {
if (cached.value && Date.now() - cached.at < CACHE_MS) return cached.value;
let provider = defaultProvider();
try {
const setting = await Setting.findOne({ key: SETTING_KEY }).lean();
if (setting && PROVIDERS[setting.value]) provider = setting.value;
} catch (error) {
console.error("Storage setting read failed:", error.message);
}
cached = { value: provider, at: Date.now() };
return provider;
}
async function setActiveProvider(provider) {
if (!PROVIDERS[provider]) throw new Error("Unknown storage provider");
if (!PROVIDERS[provider].isConfigured()) {
throw new Error(`${PROVIDERS[provider].label} is not configured on the server`);
}
await Setting.findOneAndUpdate({ key: SETTING_KEY }, { value: provider }, { upsert: true, new: true });
cached = { value: provider, at: Date.now() };
return provider;
}
// Same signature the app already used: uploadMedia(file, folder).
async function uploadMedia(file, folder) {
const provider = await getActiveProvider();
return provider === "cloudinary"
? cloudinaryService.uploadMedia(file, folder)
: s3Service.uploadMedia(file, folder);
}
// Deletes by the provider recorded on the media itself, so files uploaded
// before a switch are still removed from the right place.
async function deleteMedia(media) {
if (!media || !media.key) return;
if (media.provider === "cloudinary") {
await cloudinaryService.deleteMedia(media.key, media.resourceType);
} else {
await s3Service.deleteMedia(media.key);
}
}
function providerStatus() {
return Object.entries(PROVIDERS).map(([id, info]) => ({
id,
label: info.label,
configured: Boolean(info.isConfigured())
}));
}
module.exports = { uploadMedia, deleteMedia, getActiveProvider, setActiveProvider, providerStatus };
