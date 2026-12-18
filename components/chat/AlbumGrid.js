"use client";
import { useState } from "react";
import { IconAlert } from "../common/Icons";
import { optimizedImageUrl } from "../../utils/imageCompress";
const MAX_CELLS = 4;
function Cell({ item, percent, extra, onOpen }) {
const [loaded, setLoaded] = useState(false);
return (
<button
type="button"
className={`album-cell ${loaded ? "" : "skeleton"}`}
onClick={onOpen}
aria-label={item.media.originalName || "photo"}
>
<img
src={optimizedImageUrl(item.media.url, 480)}
alt=""
loading="lazy"
onLoad={() => setLoaded(true)}
onError={() => setLoaded(true)}
/>
{item.pending && (
<span className="album-cell-overlay">
{typeof percent === "number" ? `${percent}%` : "..."}
</span>
)}
{item.failed && (
<span className="album-cell-overlay failed"><IconAlert size={20} /></span>
)}
{extra > 0 && <span className="album-cell-overlay more">+{extra}</span>}
</button>
);
}
// Photos sent together, shown as one tile grid (2 columns, up to 4 cells).
export default function AlbumGrid({ items, uploadPercents, onOpen }) {
const shown = items.slice(0, MAX_CELLS);
const extra = items.length - MAX_CELLS;
return (
<div className={`album-grid count-${Math.min(items.length, MAX_CELLS)}`}>
{shown.map((item, index) => (
<Cell
key={item._id}
item={item}
percent={uploadPercents ? uploadPercents[item._id] : undefined}
extra={index === MAX_CELLS - 1 ? extra : 0}
onOpen={() => onOpen(index)}
/>
))}
</div>
);
}
