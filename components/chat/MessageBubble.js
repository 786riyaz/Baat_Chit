"use client";
import { useRef, useState } from "react";
import { formatTime } from "../../utils/time";
import { previewText } from "../../utils/messagePreview";
import { IconAlert, IconCheck, IconCheckDouble, IconClock, IconFile, IconReply } from "../common/Icons";
import ImageViewer from "./ImageViewer";
import AlbumGrid from "./AlbumGrid";
import { optimizedImageUrl } from "../../utils/imageCompress";
const SWIPE_TRIGGER = 56;
const SWIPE_MAX = 80;
const STATUS_RANK = { sent: 0, delivered: 1, read: 2 };
// Wraps search matches in <mark> so they stand out inside the bubble.
function HighlightedText({ text, query }) {
if (!query) return text;
const lower = text.toLowerCase();
const needle = query.toLowerCase();
const parts = [];
let cursor = 0;
let at = lower.indexOf(needle);
while (at !== -1) {
if (at > cursor) parts.push(text.slice(cursor, at));
parts.push(<mark key={at}>{text.slice(at, at + needle.length)}</mark>);
cursor = at + needle.length;
at = lower.indexOf(needle, cursor);
}
if (cursor < text.length) parts.push(text.slice(cursor));
return parts;
}
function MediaContent({ media }) {
const [viewing, setViewing] = useState(false);
const [loaded, setLoaded] = useState(false);
if (!media || !media.url) return null;
if (media.mimeType?.startsWith("image/")) {
return (
<>
<img
src={optimizedImageUrl(media.url)}
alt={media.originalName || "image"}
className={`media-preview zoomable ${loaded ? "" : "media-loading skeleton"}`}
loading="lazy"
onLoad={() => setLoaded(true)}
onError={() => setLoaded(true)}
onClick={() => setViewing(true)}
/>
{viewing && <ImageViewer src={media.url} name={media.originalName} onClose={() => setViewing(false)} />}
</>
);
}
if (media.mimeType?.startsWith("video/")) {
return <video src={media.url} controls className="media-preview" />;
}
return (
<a href={media.url} target="_blank" rel="noreferrer" className="media-file">
<IconFile size={16} /> {media.originalName || "Download file"}
</a>
);
}
function StatusTicks({ status, onClick }) {
if (status === "pending") {
return <span className="message-ticks pending" title="Sending..."><IconClock size={13} /></span>;
}
if (status === "failed") {
return <span className="message-ticks failed" title="Not sent"><IconAlert size={14} /></span>;
}
const marks = !status || status === "sent" ? <IconCheck size={14} /> : <IconCheckDouble size={16} />;
const className = `message-ticks ${status === "read" ? "read" : ""}`;
if (onClick) {
return (
<button type="button" className={`${className} message-ticks-btn`} onClick={onClick} title="View message info">
{marks}
</button>
);
}
return <span className={className}>{marks}</span>;
}
export default function MessageBubble({
message,
isMine,
showSenderName,
grouped,
currentUserId,
onShowReceipts,
onReply,
onJumpTo,
onRetry,
onDiscard,
uploadPercents,
albumMessages,
highlight
}) {
// An album is several photo messages shown as one bubble; `message` is the
// first one and `items` all of them (a normal message is a list of one).
const items = albumMessages && albumMessages.length > 1 ? albumMessages : [message];
const isAlbum = items.length > 1;
const lastItem = items[items.length - 1];
const failedItems = items.filter((item) => item.failed);
const anyPending = items.some((item) => item.pending);
const unsent = anyPending || failedItems.length > 0;
const uploadPercent = uploadPercents ? uploadPercents[message._id] : undefined;
const [albumViewer, setAlbumViewer] = useState(null);
let displayStatus = lastItem.status;
if (failedItems.length) displayStatus = "failed";
else if (anyPending) displayStatus = "pending";
else if (isAlbum) {
displayStatus = items.reduce(
(lowest, item) => (STATUS_RANK[item.status] < STATUS_RANK[lowest] ? item.status : lowest),
lastItem.status || "sent"
);
}
const captionText = isAlbum ? [...items].reverse().find((item) => item.text)?.text || "" : message.text;
const replyHandler = unsent || message.archived ? undefined : onReply;
const canShowReceipts = isMine && showSenderName && !message.archived && Boolean(onShowReceipts);
const rowRef = useRef(null);
const touchRef = useRef(null);
// Swipe right to reply. Style is written straight to the DOM during the
// gesture so dragging never triggers React re-renders.
function setPull(value, animate) {
const row = rowRef.current;
if (!row) return;
row.style.transition = animate ? "transform 0.2s ease" : "none";
row.style.transform = value ? `translateX(${value}px)` : "";
row.style.setProperty("--pull", String(value));
}
function handleTouchStart(event) {
if (!replyHandler || event.touches.length !== 1) return;
const touch = event.touches[0];
touchRef.current = { x: touch.clientX, y: touch.clientY, active: false, fired: false };
}
function handleTouchMove(event) {
const state = touchRef.current;
if (!state) return;
const touch = event.touches[0];
const dx = touch.clientX - state.x;
const dy = touch.clientY - state.y;
if (!state.active) {
if (Math.abs(dy) > 10 && Math.abs(dy) > Math.abs(dx)) {
touchRef.current = null;
return;
}
if (dx > 12 && dx > Math.abs(dy) * 1.5) state.active = true;
else return;
}
const pull = Math.max(0, Math.min(dx * 0.65, SWIPE_MAX));
setPull(pull, false);
if (pull >= SWIPE_TRIGGER && !state.fired) {
state.fired = true;
if (navigator.vibrate) navigator.vibrate(12);
} else if (pull < SWIPE_TRIGGER) {
state.fired = false;
}
}
function handleTouchEnd() {
const state = touchRef.current;
touchRef.current = null;
if (!state || !state.active) return;
setPull(0, true);
if (state.fired) replyHandler(message);
}
const quoted = message.replyTo;
const quotedIsMine = quoted && String(quoted.sender?._id || quoted.sender) === String(currentUserId);
return (
<div
ref={rowRef}
data-msg-ids={items.map((item) => item._id).join(" ")}
className={`message-row ${isMine ? "mine" : "theirs"} ${grouped ? "grouped" : ""} ${anyPending ? "pending" : ""} ${failedItems.length ? "failed" : ""}`}
onTouchStart={handleTouchStart}
onTouchMove={handleTouchMove}
onTouchEnd={handleTouchEnd}
onTouchCancel={handleTouchEnd}
>
{replyHandler && (
<span className="swipe-reply-icon" aria-hidden="true"><IconReply size={18} /></span>
)}
<div className="bubble">
{showSenderName && !isMine && !grouped && message.sender?.name && (
<div className="sender-name">{message.sender.name}</div>
)}
{quoted && (
<button
type="button"
className="reply-quote"
onClick={() => onJumpTo && onJumpTo(quoted._id)}
>
<span className="reply-quote-name">{quotedIsMine ? "You" : quoted.sender?.name || "Message"}</span>
<span className="reply-quote-text">{previewText(quoted)}</span>
</button>
)}
{isAlbum ? (
<>
<AlbumGrid items={items} uploadPercents={uploadPercents} onOpen={(index) => setAlbumViewer(index)} />
{albumViewer !== null && (
<ImageViewer
images={items.map((item) => ({ src: item.media.url, name: item.media.originalName }))}
startIndex={albumViewer}
onClose={() => setAlbumViewer(null)}
/>
)}
</>
) : (
<MediaContent media={message.media} />
)}
{!isAlbum && message.pending && message.media && typeof uploadPercent === "number" && (
<div className="upload-bar" role="progressbar" aria-valuenow={uploadPercent} aria-valuemin={0} aria-valuemax={100}>
<div className="upload-bar-fill" style={{ width: `${uploadPercent}%` }} />
</div>
)}
{captionText && <div><HighlightedText text={captionText} query={highlight} /></div>}
<div className="timestamp">
{formatTime(lastItem.createdAt)}
{isMine && (
<StatusTicks
status={displayStatus}
onClick={canShowReceipts ? () => onShowReceipts(message) : undefined}
/>
)}
</div>
{failedItems.length > 0 && (
<div className="send-failed">
<span>{isAlbum ? `${failedItems.length} not sent` : "Not sent"}</span>
<button type="button" onClick={() => failedItems.forEach((item) => onRetry && onRetry(item._id))}>Retry</button>
<button type="button" onClick={() => failedItems.forEach((item) => onDiscard && onDiscard(item._id))}>Delete</button>
</div>
)}
</div>
{replyHandler && (
<button type="button" className="reply-btn" onClick={() => replyHandler(message)} aria-label="Reply" title="Reply">
<IconReply size={16} />
</button>
)}
</div>
);
}
