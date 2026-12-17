const mongoose = require("mongoose");
// Tiny key/value store for admin-controlled runtime settings
// (currently: which media storage provider is active).
const settingSchema = new mongoose.Schema(
{
key: { type: String, required: true, unique: true },
value: { type: mongoose.Schema.Types.Mixed }
},
{ timestamps: true }
);
module.exports = mongoose.model("Setting", settingSchema);
