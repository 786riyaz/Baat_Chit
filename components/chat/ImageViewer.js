"use client";
import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { IconBack, IconClose } from "../common/Icons";
// Full-screen image preview with gallery navigation (arrows, keyboard, swipe).
// Rendered in a portal because the bubble can be transformed (swipe-to-reply),
// which would otherwise trap position: fixed.
export default function ImageViewer({ src, name, images, startIndex = 0, onClose }) {
const list = images && images.length ? images : [{ src, name }];
const [index, setIndex] = useState(Math.min(startIndex, list.length - 1));
const touchStartX = useRef(null);
const many = list.length > 1;
function go(delta) {
setIndex((current) => Math.min(list.length - 1, Math.max(0, current + delta)));
}
useEffect(() => {
function onKey(event) {
if (event.key === "Escape") onClose();
if (event.key === "ArrowLeft") go(-1);
if (event.key === "ArrowRight") go(1);
}
window.addEventListener("keydown", onKey);
return () => window.removeEventListener("keydown", onKey);
// eslint-disable-next-line react-hooks/exhaustive-deps
}, [onClose, list.length]);
const current = list[index];
return createPortal(
<div
className="image-viewer"
onClick={onClose}
role="dialog"
aria-label="Image preview"
onTouchStart={(event) => { touchStartX.current = event.touches[0].clientX; }}
onTouchEnd={(event) => {
if (touchStartX.current === null || !many) return;
const dx = event.changedTouches[0].clientX - touchStartX.current;
touchStartX.current = null;
if (Math.abs(dx) > 60) go(dx < 0 ? 1 : -1);
}}
>
<button type="button" className="image-viewer-close" onClick={onClose} aria-label="Close preview">
<IconClose size={22} />
</button>
{many && <div className="image-viewer-count">{index + 1} / {list.length}</div>}
{many && index > 0 && (
<button type="button" className="image-viewer-nav prev" onClick={(event) => { event.stopPropagation(); go(-1); }} aria-label="Previous">
<IconBack size={24} />
</button>
)}
<img src={current.src} alt={current.name || "image"} onClick={(event) => event.stopPropagation()} />
{many && index < list.length - 1 && (
<button type="button" className="image-viewer-nav next" onClick={(event) => { event.stopPropagation(); go(1); }} aria-label="Next">
<IconBack size={24} style={{ transform: "rotate(180deg)" }} />
</button>
)}
<a
className="image-viewer-download"
href={current.src}
target="_blank"
rel="noreferrer"
download
onClick={(event) => event.stopPropagation()}
>
Open original
</a>
</div>,
document.body
);
}
