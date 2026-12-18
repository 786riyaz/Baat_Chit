const webpush = require("web-push");
const PushSubscription = require("../models/PushSubscription");
const User = require("../models/User");
const Group = require("../models/Group");
const PUBLIC_KEY = process.env.VAPID_PUBLIC_KEY;
const PRIVATE_KEY = process.env.VAPID_PRIVATE_KEY;
const enabled = Boolean(PUBLIC_KEY && PRIVATE_KEY);
if (enabled) {
try {
webpush.setVapidDetails(
process.env.VAPID_SUBJECT || `mailto:${process.env.ADMIN_EMAIL || "admin@example.com"}`,
PUBLIC_KEY,
PRIVATE_KEY
);
} catch (error) {
console.error("Push notifications disabled - invalid VAPID config:", error.message);
}
} else {
console.log("Push notifications disabled (set VAPID_PUBLIC_KEY / VAPID_PRIVATE_KEY to enable).");
}
function isPushEnabled() {
return enabled;
}
function getPublicKey() {
return enabled ? PUBLIC_KEY : null;
}
function preview(message) {
const text = String(message.text || "").replace(/\s+/g, " ").trim();
if (text) return text.length > 140 ? `${text.slice(0, 137)}...` : text;
const mime = message.media?.mimeType || "";
if (mime.startsWith("image/")) return "\uD83D\uDCF7 Photo";
if (mime.startsWith("video/")) return "\uD83C\uDFA5 Video";
if (mime.startsWith("audio/")) return "\uD83C\uDFA4 Audio";
return `\uD83D\uDCCE ${message.media?.originalName || "Attachment"}`;
}
// Fire-and-forget: call as notifyNewMessage(message).catch(() => {}).
// `message.sender` must be populated with { _id, name, email }.
const recentAlbums = new Map();
async function notifyNewMessage(message) {
if (!enabled) return;
// A photo album is many messages - notify once, not once per photo.
if (message.albumId) {
if (recentAlbums.has(message.albumId)) return;
recentAlbums.set(message.albumId, true);
setTimeout(() => recentAlbums.delete(message.albumId), 60000);
}
const senderId = String(message.sender._id || message.sender);
const senderName = message.sender.name || "New message";
let recipientIds = [];
let title = senderName;
let body = preview(message);
if (message.chatType === "group") {
const group = await Group.findOne({ roomId: message.roomId }).select("name members");
if (!group) return;
recipientIds = group.members.map(String).filter((id) => id !== senderId);
title = group.name;
body = `${senderName}: ${body}`;
} else {
const otherEmail = String(message.roomId).split("::").find((part) => part !== message.sender.email);
if (!otherEmail) return;
const other = await User.findOne({ email: otherEmail }).select("_id");
if (!other) return;
recipientIds = [String(other._id)];
}
if (recipientIds.length === 0) return;
const subscriptions = await PushSubscription.find({ user: { $in: recipientIds } });
if (subscriptions.length === 0) return;
const payload = JSON.stringify({
title,
body,
tag: message.roomId,
url: "/chat"
});
await Promise.allSettled(
subscriptions.map(async (sub) => {
try {
await webpush.sendNotification(
{ endpoint: sub.endpoint, keys: { p256dh: sub.keys.p256dh, auth: sub.keys.auth } },
payload,
{ TTL: 60 * 60 * 24, urgency: "high" }
);
} catch (error) {
// 404/410 = subscription is gone (app uninstalled / permission revoked).
if (error.statusCode === 404 || error.statusCode === 410) {
await PushSubscription.deleteOne({ _id: sub._id });
} else {
console.error("Push send error:", error.statusCode || error.message);
}
}
})
);
}
module.exports = { isPushEnabled, getPublicKey, notifyNewMessage };
