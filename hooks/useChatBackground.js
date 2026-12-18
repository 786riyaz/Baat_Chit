"use client";
import { useCallback, useEffect, useState } from "react";
const KEY = "chatapp_chat_bg";
// Each option has a dark-theme and light-theme colour. "whatsapp" is the default.
export const CHAT_BACKGROUNDS = [
{ id: "whatsapp", label: "Default", dark: "#0b141a", light: "#efeae2" },
{ id: "forest", label: "Forest", dark: "#0d2b24", light: "#dcefe6" },
{ id: "ocean", label: "Ocean", dark: "#0b1f33", light: "#dbe9f7" },
{ id: "slate", label: "Slate", dark: "#1b2530", light: "#dfe5ec" },
{ id: "charcoal", label: "Charcoal", dark: "#151515", light: "#e4e4e4" },
{ id: "plum", label: "Plum", dark: "#231530", light: "#eadcf3" },
{ id: "sand", label: "Sand", dark: "#2b2418", light: "#f3e6cf" },
{ id: "rose", label: "Rose", dark: "#2d1620", light: "#f7dde3" }
];
function apply(option) {
const root = document.documentElement;
if (!option || option.id === "whatsapp") {
root.style.removeProperty("--chat-bg-dark");
root.style.removeProperty("--chat-bg-light");
} else {
root.style.setProperty("--chat-bg-dark", option.dark);
root.style.setProperty("--chat-bg-light", option.light);
}
}
export function useChatBackground() {
const [activeId, setActiveId] = useState("whatsapp");
useEffect(() => {
try {
const saved = JSON.parse(window.localStorage.getItem(KEY) || "null");
if (saved && CHAT_BACKGROUNDS.some((item) => item.id === saved.id)) setActiveId(saved.id);
} catch {}
}, []);
const choose = useCallback((id) => {
const option = CHAT_BACKGROUNDS.find((item) => item.id === id) || CHAT_BACKGROUNDS[0];
setActiveId(option.id);
apply(option);
try {
window.localStorage.setItem(KEY, JSON.stringify(option));
} catch {}
}, []);
return { activeId, choose };
}
