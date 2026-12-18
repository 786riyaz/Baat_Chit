const express = require("express");
const Message = require("../models/Message");
const ArchivedChat = require("../models/ArchivedChat");
const authenticateToken = require("../middleware/auth");
const requireAdmin = require("../middleware/adminMiddleware");
const storage = require("../services/mediaStorage");
module.exports = function createAdminStorageRoutes(io) {
const router = express.Router();
// Guard per route (NOT router.use): other /api/admin/* endpoints, such as the
// admin-contact lookup regular users rely on, must stay reachable.
const guard = [authenticateToken, requireAdmin];
async function usageFor(Model) {
return Model.aggregate([
{ $match: { "media.url": { $ne: null } } },
{ $group: { _id: { $ifNull: ["$media.provider", "s3"] }, files: { $sum: 1 }, bytes: { $sum: { $ifNull: ["$media.size", 0] } } } }
]);
}
// Active provider, what is configured, and usage per provider.
router.get("/storage", guard, async (req, res) => {
try {
const [active, live, archived] = await Promise.all([
storage.getActiveProvider(),
usageFor(Message),
usageFor(ArchivedChat)
]);
const usage = {};
[...live, ...archived].forEach((row) => {
const current = usage[row._id] || { files: 0, bytes: 0 };
usage[row._id] = { files: current.files + row.files, bytes: current.bytes + row.bytes };
});
res.json({ success: true, active, providers: storage.providerStatus(), usage });
} catch (error) {
console.error("Storage status error:", error);
res.status(500).json({ success: false, message: "Unable to load storage settings" });
}
});
router.put("/storage", guard, async (req, res) => {
try {
const provider = await storage.setActiveProvider(String(req.body?.provider || ""));
res.json({ success: true, active: provider });
} catch (error) {
res.status(400).json({ success: false, message: error.message });
}
});
// Newest media across live and archived chats.
router.get("/media", guard, async (req, res) => {
try {
const limit = Math.min(Math.max(Number(req.query.limit) || 30, 1), 100);
const provider = req.query.provider === "cloudinary" || req.query.provider === "s3" ? req.query.provider : null;
const filter = { "media.url": { $ne: null } };
if (provider === "s3") filter.$or = [{ "media.provider": "s3" }, { "media.provider": null }, { "media.provider": { $exists: false } }];
if (provider === "cloudinary") filter["media.provider"] = "cloudinary";
const [live, archived] = await Promise.all([
Message.find(filter).populate("sender", "name email").sort({ createdAt: -1 }).limit(limit),
ArchivedChat.find(filter).populate("sender", "name email").sort({ originalCreatedAt: -1 }).limit(limit)
]);
const items = [
...live.map((m) => ({ id: String(m._id), source: "live", createdAt: m.createdAt, sender: m.sender, roomId: m.roomId, media: m.media })),
...archived.map((m) => ({ id: String(m._id), source: "archived", createdAt: m.originalCreatedAt, sender: m.sender, roomId: m.roomId, media: m.media }))
]
.sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt))
.slice(0, limit);
res.json({ success: true, items });
} catch (error) {
console.error("Media list error:", error);
res.status(500).json({ success: false, message: "Unable to load media" });
}
});
// Removes the file from its storage provider and strips it from the message.
router.delete("/media/:source/:id", guard, async (req, res) => {
try {
const Model = req.params.source === "archived" ? ArchivedChat : Message;
const doc = await Model.findById(req.params.id);
if (!doc || !doc.media || !doc.media.url) {
return res.status(404).json({ success: false, message: "Media not found" });
}
await storage.deleteMedia(doc.media);
doc.media = { key: null, url: null, originalName: null, mimeType: null, size: null, provider: "s3", resourceType: null };
if (!doc.text) doc.text = "Media removed by admin";
await doc.save();
if (Model === Message) {
const updated = await Message.findById(doc._id)
.populate("sender", "name email")
.populate({ path: "replyTo", select: "text media.originalName media.mimeType sender", populate: { path: "sender", select: "name" } });
io.to(doc.roomId).emit("message_updated", updated);
}
res.json({ success: true });
} catch (error) {
console.error("Media delete error:", error);
res.status(500).json({ success: false, message: error.message || "Unable to delete media" });
}
});
return router;
};
