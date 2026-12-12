"use client";
import { useState } from "react";
// Built-in emoji picker: plain Unicode emoji, so it works in every browser and
// on every phone without depending on the on-screen keyboard.
const CATEGORIES = [
{ id: "smileys", icon: "😀", label: "Smileys", emojis: "😀 😃 😄 😁 😆 😅 😂 🤣 🙂 🙃 😉 😊 😇 🥰 😍 🤩 😘 😗 😚 😙 😋 😛 😜 🤪 😝 🤗 🤭 🤔 🤐 😐 😑 😶 😏 😒 🙄 😬 😌 😔 😪 😴 😷 🤒 🤕 🤢 🥵 🥶 😵 🤯 😎 🤓 🧐 😕 😟 🙁 😮 😲 😳 🥺 😦 😨 😰 😢 😭 😱 😖 😞 😓 😩 😫 🥱 😤 😡 😠 🤬 😈 💀 💩 🤡 👻 👽 🤖".split(" ") },
{ id: "people", icon: "👍", label: "People", emojis: "👍 👎 👌 ✌️ 🤞 🤟 🤘 🤙 👈 👉 👆 👇 ☝️ ✋ 🤚 🖐️ 🖖 👋 🤝 🙏 👏 🙌 👐 🤲 💪 🙋 🙆 🙅 🤷 🤦 🙇 💁 🤳 💅 👀 👅 👄 🧠".split(" ") },
{ id: "hearts", icon: "❤️", label: "Hearts", emojis: "❤️ 🧡 💛 💚 💙 💜 🖤 🤍 🤎 💔 ❣️ 💕 💞 💓 💗 💖 💘 💝 💟 ✨ ⭐ 🌟 💫 🔥 💥 💯 ✅ ❌ ❓ ❗ 💤 🎉 🎊 🎁 🏆 🎈".split(" ") },
{ id: "nature", icon: "🐶", label: "Animals", emojis: "🐶 🐱 🐭 🐹 🐰 🦊 🐻 🐼 🐨 🐯 🦁 🐮 🐷 🐸 🐵 🙈 🙉 🙊 🐔 🐧 🐦 🦅 🦉 🐝 🦋 🐢 🐍 🐙 🐬 🐳 🌸 🌹 🌻 🌴 🌈 ☀️ 🌙 ⛅ 🌧️ ⚡ ❄️".split(" ") },
{ id: "food", icon: "🍕", label: "Food", emojis: "🍎 🍌 🍇 🍉 🍓 🍒 🍑 🥭 🍍 🥥 🥑 🍅 🥕 🌽 🍞 🧀 🍗 🍖 🍔 🍟 🍕 🌭 🌮 🌯 🍜 🍝 🍣 🍦 🍩 🍪 🎂 🍫 🍿 ☕ 🍵 🥤 🍺 🍷".split(" ") },
{ id: "objects", icon: "🚗", label: "Travel & objects", emojis: "🚗 🚕 🚌 🏍️ 🚲 ✈️ 🚀 🏠 🏢 🌍 📱 💻 📷 🎧 🎮 ⚽ 🏏 🏀 🎵 🎶 📚 ✏️ 💡 🔑 💰 🕌 🛕 ⛪ 🕋 📌 📎 🔔".split(" ") }
];
export default function EmojiPicker({ onPick }) {
const [active, setActive] = useState(CATEGORIES[0].id);
const category = CATEGORIES.find((item) => item.id === active) || CATEGORIES[0];
return (
<div className="emoji-panel" role="dialog" aria-label="Emoji picker">
<div className="emoji-tabs" role="tablist">
{CATEGORIES.map((item) => (
<button
key={item.id}
type="button"
role="tab"
aria-selected={item.id === active}
aria-label={item.label}
title={item.label}
className={item.id === active ? "active" : ""}
onClick={() => setActive(item.id)}
>
{item.icon}
</button>
))}
</div>
<div className="emoji-grid">
{category.emojis.map((emoji) => (
<button key={emoji} type="button" className="emoji-btn" onClick={() => onPick(emoji)}>
{emoji}
</button>
))}
</div>
</div>
);
}
