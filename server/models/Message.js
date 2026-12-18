const mongoose = require("mongoose");
const messageSchema = new mongoose.Schema(
{
chatType: {
type: String,
enum: ["personal", "group"],
required: true
},
roomId: {
type: String,
required: true,
index: true
},
groupId: {
type: mongoose.Schema.Types.ObjectId,
ref: "Group",
default: null
},
sender: {
type: mongoose.Schema.Types.ObjectId,
ref: "User",
required: true
},
text: {
type: String,
default: "",
trim: true,
maxlength: 2000
},
// Photos sent together share an albumId and render as one gallery.
albumId: { type: String, default: null, index: true },
// Message this one is replying to (same room). Populated on read.
replyTo: {
type: mongoose.Schema.Types.ObjectId,
ref: "Message",
default: null
},
media: {
key: { type: String, default: null },
url: { type: String, default: null },
originalName: { type: String, default: null },
mimeType: { type: String, default: null },
size: { type: Number, default: null },
provider: { type: String, enum: ["s3", "cloudinary"], default: "s3" },
resourceType: { type: String, default: null }
},
// ---- Exercise 22: delivery / read receipts ----
// Kept as simple membership arrays rather than per-user timestamped
// records - this scales fine at group sizes a chat app like this expects,
// and lets personal and group chats share one schema/status model.
deliveredTo: [
{
type: mongoose.Schema.Types.ObjectId,
ref: "User"
}
],
readBy: [
{
type: mongoose.Schema.Types.ObjectId,
ref: "User"
}
]
},
{
timestamps: true,
toJSON: { virtuals: true },
toObject: { virtuals: true }
}
);
messageSchema.index({ roomId: 1, createdAt: 1 });
// sent -> delivered -> read, derived from the arrays above so there is a
// single source of truth instead of a separately-maintained status field.
messageSchema.virtual("status").get(function status() {
if (this.readBy && this.readBy.length > 0) return "read";
if (this.deliveredTo && this.deliveredTo.length > 0) return "delivered";
return "sent";
});
module.exports = mongoose.model("Message", messageSchema);
