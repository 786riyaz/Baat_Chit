const mongoose = require("mongoose");
// One document per browser/device subscription. A user can have many
// (phone + laptop). `endpoint` is unique, so a device that logs in as a
// different user is simply reassigned to that user.
const pushSubscriptionSchema = new mongoose.Schema(
{
user: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true, index: true },
endpoint: { type: String, required: true, unique: true },
keys: {
p256dh: { type: String, required: true },
auth: { type: String, required: true }
},
userAgent: { type: String, default: "" }
},
{ timestamps: true }
);
module.exports = mongoose.model("PushSubscription", pushSubscriptionSchema);
