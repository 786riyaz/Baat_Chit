// One-line preview of a message for reply quotes and the reply bar.
export function previewText(message) {
if (!message) return "";
const text = String(message.text || "").replace(/\s+/g, " ").trim();
if (text) return text;
const mime = message.media?.mimeType || "";
if (mime.startsWith("image/")) return "Photo";
if (mime.startsWith("video/")) return "Video";
if (mime.startsWith("audio/")) return "Audio";
if (message.media?.originalName) return message.media.originalName;
return "Message";
}
