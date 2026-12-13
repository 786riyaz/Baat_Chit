const express = require("express");
const PushSubscription = require("../models/PushSubscription");
const authenticateToken = require("../middleware/auth");
const { isPushEnabled, getPublicKey } = require("../services/pushService");
const router = express.Router();
router.get("/public-key", authenticateToken, (req, res) => {
res.json({ success: true, enabled: isPushEnabled(), publicKey: getPublicKey() });
});
router.post("/subscribe", authenticateToken, async (req, res) => {
try {
const { endpoint, keys } = req.body?.subscription || {};
if (!endpoint || !keys?.p256dh || !keys?.auth) {
return res.status(400).json({ success: false, message: "Invalid subscription" });
}
await PushSubscription.findOneAndUpdate(
{ endpoint },
{
user: req.user.userId,
endpoint,
keys: { p256dh: keys.p256dh, auth: keys.auth },
userAgent: String(req.headers["user-agent"] || "").slice(0, 300)
},
{ upsert: true, new: true, setDefaultsOnInsert: true }
);
res.json({ success: true });
} catch (error) {
console.error("Push subscribe error:", error);
res.status(500).json({ success: false, message: "Unable to save subscription" });
}
});
router.post("/unsubscribe", authenticateToken, async (req, res) => {
try {
const { endpoint } = req.body || {};
if (endpoint) {
await PushSubscription.deleteOne({ endpoint, user: req.user.userId });
}
res.json({ success: true });
} catch (error) {
console.error("Push unsubscribe error:", error);
res.status(500).json({ success: false, message: "Unable to remove subscription" });
}
});
module.exports = router;
