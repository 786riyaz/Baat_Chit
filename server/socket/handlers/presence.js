const User = require("../../models/User");
const { getAllRoomIdsForUser, getContactUserIds, presenceSummary } = require("../../services/presenceService");
const { markBacklogDelivered } = require("./receipts");
// A phone that briefly loses signal reconnects within seconds; going
// "offline" for that blip (and stamping a wrong last-seen) looked broken.
const OFFLINE_GRACE_MS = 5000;
const offlineTimers = new Map();
async function broadcastPresence(io, user, userId, email) {
const contactIds = await getContactUserIds(userId, email);
const payload = { userId, email, ...presenceSummary(user) };
contactIds.forEach((contactId) => io.to(`user:${contactId}`).emit("user_presence", payload));
}
async function registerPresenceHandlers(io, socket) {
const { userId, email } = socket.data.user;
const key = String(userId);
// Reconnected inside the grace window: cancel the pending "offline".
if (offlineTimers.has(key)) {
clearTimeout(offlineTimers.get(key));
offlineTimers.delete(key);
}
// Join every room this user already belongs to (not just whichever one
// the UI currently has open) so messages/receipts for background
// conversations still reach this connection in real time.
let roomIds = [];
try {
roomIds = await getAllRoomIdsForUser(userId, email);
roomIds.forEach((roomId) => socket.join(roomId));
} catch (error) {
console.error("Unable to join existing rooms on connect:", error.message);
}
try {
const user = await User.findByIdAndUpdate(userId, { isOnline: true }, { new: true });
if (user) await broadcastPresence(io, user, userId, email);
} catch (error) {
console.error("Unable to set online presence:", error.message);
}
// Messages that arrived while this user was offline are now delivered.
markBacklogDelivered(io, userId, roomIds);
socket.on("disconnect", () => {
const disconnectedAt = new Date();
if (offlineTimers.has(key)) clearTimeout(offlineTimers.get(key));
const timer = setTimeout(async () => {
offlineTimers.delete(key);
try {
// Another tab/device (or a quick reconnect) may still be connected:
// only the LAST connection going away makes the user offline.
const remaining = await io.in(`user:${key}`).fetchSockets();
if (remaining.length > 0) return;
const user = await User.findByIdAndUpdate(
userId,
{ isOnline: false, lastSeen: disconnectedAt },
{ new: true }
);
if (user) await broadcastPresence(io, user, userId, email);
} catch (error) {
console.error("Unable to update presence on disconnect:", error.message);
}
}, OFFLINE_GRACE_MS);
offlineTimers.set(key, timer);
});
}
module.exports = registerPresenceHandlers;
