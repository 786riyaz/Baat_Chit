const mongoose = require("mongoose");
const Message = require("../models/Message");
// Fields needed to render the quoted preview above a reply.
const REPLY_POPULATE = {
path: "replyTo",
select: "text media.originalName media.mimeType sender",
populate: { path: "sender", select: "name" }
};
// Only allow replying to a message in the SAME room; anything else is
// silently dropped so a client can't reference messages from other chats.
async function resolveReplyTo(roomId, replyToId) {
if (!replyToId || !mongoose.Types.ObjectId.isValid(String(replyToId))) return null;
const target = await Message.findOne({ _id: replyToId, roomId }).select("_id");
return target ? target._id : null;
}
module.exports = { REPLY_POPULATE, resolveReplyTo };
