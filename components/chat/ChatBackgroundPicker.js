"use client";
import { useEffect, useRef, useState } from "react";
import { CHAT_BACKGROUNDS, useChatBackground } from "../../hooks/useChatBackground";
import { IconPalette } from "../common/Icons";
import { useTheme } from "../../hooks/useTheme";
// Palette button in the chat header: pick the chat background colour.
export default function ChatBackgroundPicker() {
const { activeId, choose } = useChatBackground();
const { theme } = useTheme();
const [open, setOpen] = useState(false);
const wrapRef = useRef(null);
useEffect(() => {
if (!open) return undefined;
function close(event) {
if (wrapRef.current && !wrapRef.current.contains(event.target)) setOpen(false);
}
function onKey(event) {
if (event.key === "Escape") setOpen(false);
}
document.addEventListener("pointerdown", close);
document.addEventListener("keydown", onKey);
return () => {
document.removeEventListener("pointerdown", close);
document.removeEventListener("keydown", onKey);
};
}, [open]);
return (
<div className="bg-picker" ref={wrapRef}>
<button
type="button"
className="header-icon-btn"
onClick={() => setOpen((value) => !value)}
aria-label="Chat background"
aria-expanded={open}
title="Chat background"
>
<IconPalette size={20} />
</button>
{open && (
<div className="bg-popover" role="dialog" aria-label="Chat background">
<div className="bg-popover-title">Chat background</div>
<div className="bg-swatches">
{CHAT_BACKGROUNDS.map((option) => (
<button
key={option.id}
type="button"
className={`bg-swatch ${activeId === option.id ? "active" : ""}`}
style={{ background: theme === "light" ? option.light : option.dark }}
onClick={() => choose(option.id)}
aria-label={option.label}
aria-pressed={activeId === option.id}
title={option.label}
/>
))}
</div>
</div>
)}
</div>
);
}
