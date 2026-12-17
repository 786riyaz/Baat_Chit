"use client";
import { useEffect, useRef, useState } from "react";
import { api } from "../../services/api";
import { IconArrowDown, IconBack, IconClose } from "../common/Icons";
// In-chat search: type to find messages, step through matches (newest first).
export default function ChatSearchBar({ roomId, onClose, onJump, onQueryChange }) {
const [query, setQuery] = useState("");
const [results, setResults] = useState([]);
const [index, setIndex] = useState(0);
const [loading, setLoading] = useState(false);
const inputRef = useRef(null);
useEffect(() => {
inputRef.current?.focus();
}, []);
useEffect(() => {
onQueryChange(query.trim().length >= 2 ? query.trim() : "");
const term = query.trim();
if (term.length < 2) {
setResults([]);
setIndex(0);
return undefined;
}
let cancelled = false;
const timer = setTimeout(async () => {
setLoading(true);
try {
const data = await api.get(`/api/messages/${encodeURIComponent(roomId)}/search?q=${encodeURIComponent(term)}`);
if (cancelled) return;
setResults(data.results || []);
setIndex(0);
if (data.results && data.results[0]) onJump(data.results[0]);
} catch {
if (!cancelled) setResults([]);
} finally {
if (!cancelled) setLoading(false);
}
}, 300);
return () => {
cancelled = true;
clearTimeout(timer);
};
// eslint-disable-next-line react-hooks/exhaustive-deps
}, [query, roomId]);
function step(delta) {
if (results.length === 0) return;
const next = (index + delta + results.length) % results.length;
setIndex(next);
onJump(results[next]);
}
const term = query.trim();
let status = "";
if (term.length >= 2) status = loading ? "Searching..." : results.length ? `${index + 1} of ${results.length}` : "No results";
return (
<div className="chat-search-bar">
<button type="button" className="header-icon-btn" onClick={onClose} aria-label="Close search">
<IconBack size={22} />
</button>
<input
ref={inputRef}
type="search"
value={query}
placeholder="Search in this chat"
onChange={(event) => setQuery(event.target.value)}
onKeyDown={(event) => {
if (event.key === "Escape") onClose();
if (event.key === "Enter") {
event.preventDefault();
step(event.shiftKey ? -1 : 1);
}
}}
aria-label="Search messages"
/>
<span className="chat-search-status">{status}</span>
<button type="button" className="header-icon-btn" onClick={() => step(1)} disabled={results.length < 2} aria-label="Older match" title="Older match">
<IconArrowDown size={18} style={{ transform: "rotate(180deg)" }} />
</button>
<button type="button" className="header-icon-btn" onClick={() => step(-1)} disabled={results.length < 2} aria-label="Newer match" title="Newer match">
<IconArrowDown size={18} />
</button>
{query && (
<button type="button" className="header-icon-btn" onClick={() => setQuery("")} aria-label="Clear">
<IconClose size={18} />
</button>
)}
</div>
);
}
