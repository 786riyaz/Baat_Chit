"use client";
import { useEffect } from "react";
import { createPortal } from "react-dom";
import { IconClose } from "../common/Icons";
// Full-screen image preview. Rendered in a portal because the bubble can be
// transformed (swipe-to-reply), which would otherwise trap position: fixed.
export default function ImageViewer({ src, name, onClose }) {
useEffect(() => {
function onKey(event) {
if (event.key === "Escape") onClose();
}
window.addEventListener("keydown", onKey);
return () => window.removeEventListener("keydown", onKey);
}, [onClose]);
return createPortal(
<div className="image-viewer" onClick={onClose} role="dialog" aria-label="Image preview">
<button type="button" className="image-viewer-close" onClick={onClose} aria-label="Close preview">
<IconClose size={22} />
</button>
<img src={src} alt={name || "image"} onClick={(event) => event.stopPropagation()} />
<a
className="image-viewer-download"
href={src}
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
