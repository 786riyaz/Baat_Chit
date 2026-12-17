"use client";
import { Fragment, useEffect, useRef, useState } from "react";
import { IconArrowDown, IconBack, IconChat, IconClose, IconPaperclip, IconReply, IconSend, IconSmile } from "../common/Icons";
import { previewText } from "../../utils/messagePreview";
import EmojiPicker from "./EmojiPicker";
import ChatBackgroundPicker from "./ChatBackgroundPicker";
import { compressImage } from "../../utils/imageCompress";
import MessageBubble from "./MessageBubble";
import MessagesSkeleton from "./MessagesSkeleton";
import MessageReceiptModal from "./MessageReceiptModal";
import Avatar from "../common/Avatar";
import { api } from "../../services/api";
import { dayKey, formatDayLabel, formatLastSeen } from "../../utils/time";
const PREDICT_DEBOUNCE_MS = 900;
function lastSeenLabel(user) {
if (!user) return "";
if (user.isOnline) return "Online";
if (!user.lastSeen) return "";
return formatLastSeen(user.lastSeen);
}
export default function ChatWindow({
user,
activeChat,
messages,
messagesLoading,
hasMore,
loadingMore,
onSend,
onSendMedia,
onLoadMore,
onBack
}) {
const [draft, setDraft] = useState("");
const [receiptMessageId, setReceiptMessageId] = useState(null);
const [pendingFile, setPendingFile] = useState(null);
const [uploadProgress, setUploadProgress] = useState(null);
const [sending, setSending] = useState(false);
const [predictions, setPredictions] = useState([]);
const [smartReplies, setSmartReplies] = useState([]);
const [showEmoji, setShowEmoji] = useState(false);
const [replyingTo, setReplyingTo] = useState(null);
const [showScrollDown, setShowScrollDown] = useState(false);
const scrollRef = useRef(null);
const fileInputRef = useRef(null);
const textareaRef = useRef(null);
const debounceRef = useRef(null);
const predictRequestId = useRef(0);
const lastIncomingIdRef = useRef(null);
const stickToBottomRef = useRef(true);
const prevScrollHeightRef = useRef(0);
useEffect(() => {
setDraft("");
setPendingFile(null);
setPredictions([]);
setSmartReplies([]);
setReceiptMessageId(null);
setShowEmoji(false);
setReplyingTo(null);
setShowScrollDown(false);
lastIncomingIdRef.current = null;
stickToBottomRef.current = true;
}, [activeChat?.roomId]);
// Auto-scroll to bottom for new messages, but preserve scroll position
// when older messages are prepended from a "load more" (scroll-up) fetch.
useEffect(() => {
const container = scrollRef.current;
if (!container) return;
if (stickToBottomRef.current) {
container.scrollTop = container.scrollHeight;
} else {
container.scrollTop = container.scrollHeight - prevScrollHeightRef.current;
stickToBottomRef.current = true;
}
}, [messages, activeChat?.roomId]);
function scrollToBottom() {
const container = scrollRef.current;
if (container) container.scrollTo({ top: container.scrollHeight, behavior: "smooth" });
}
function handleReply(message) {
setReplyingTo(message);
setShowEmoji(false);
textareaRef.current?.focus();
}
function jumpToMessage(messageId) {
const container = scrollRef.current;
const target = container?.querySelector(`[data-msg-id="${messageId}"]`);
if (!target) return;
target.scrollIntoView({ behavior: "smooth", block: "center" });
target.classList.add("flash");
setTimeout(() => target.classList.remove("flash"), 1400);
}
function handleScroll() {
const container = scrollRef.current;
if (container) {
const away = container.scrollHeight - container.scrollTop - container.clientHeight > 320;
setShowScrollDown((prev) => (prev === away ? prev : away));
}
if (!container || !activeChat || !hasMore || loadingMore) return;
if (container.scrollTop < 80) {
stickToBottomRef.current = false;
prevScrollHeightRef.current = container.scrollHeight;
onLoadMore();
}
}
// Smart replies: fire once per new incoming (not-mine) message.
useEffect(() => {
if (!activeChat || messages.length === 0) return;
const last = messages[messages.length - 1];
const isMine = String(last.sender?._id || last.sender) === String(user.id);
if (isMine) return;
if (lastIncomingIdRef.current === last._id) return;
lastIncomingIdRef.current = last._id;
const incomingText = last.text || (last.media ? `Shared ${last.media.originalName || "a file"}` : "");
if (!incomingText) return;
api
.post("/api/ai/smart-replies", { roomId: activeChat.roomId, message: incomingText })
.then((data) => setSmartReplies(data.enabled ? data.replies || [] : []))
.catch(() => setSmartReplies([]));
// eslint-disable-next-line react-hooks/exhaustive-deps
}, [messages, activeChat?.roomId]);
function handleDraftChange(value) {
setDraft(value);
setSmartReplies([]);
if (debounceRef.current) clearTimeout(debounceRef.current);
if (!activeChat || value.trim().length < 3) {
setPredictions([]);
return;
}
debounceRef.current = setTimeout(() => {
const requestId = ++predictRequestId.current;
api
.post("/api/ai/predict", { roomId: activeChat.roomId, draft: value })
.then((data) => {
if (requestId !== predictRequestId.current) return; // stale response, ignore
setPredictions(data.enabled ? data.suggestions || [] : []);
})
.catch(() => {
if (requestId === predictRequestId.current) setPredictions([]);
});
}, PREDICT_DEBOUNCE_MS);
}
function applySuggestion(text) {
setDraft((prev) => (prev ? `${prev} ${text}` : text));
setPredictions([]);
}
function useSmartReply(text) {
setDraft(text);
setSmartReplies([]);
}
function insertEmoji(emoji) {
const el = textareaRef.current;
const start = el ? el.selectionStart : draft.length;
const end = el ? el.selectionEnd : draft.length;
const next = draft.slice(0, start) + emoji + draft.slice(end);
handleDraftChange(next);
const caret = start + emoji.length;
requestAnimationFrame(() => {
if (textareaRef.current) textareaRef.current.setSelectionRange(caret, caret);
});
}
function toggleEmoji() {
const touch = window.matchMedia && window.matchMedia("(pointer: coarse)").matches;
const opening = !showEmoji;
setShowEmoji(opening);
// Phones: swap keyboard for the picker. Desktop: keep typing focus.
if (touch && opening) textareaRef.current?.blur();
else textareaRef.current?.focus();
}
// Images pasted into the box (screenshots, copied pictures, keyboard
// stickers that arrive as a paste) become an attachment.
function handlePaste(event) {
const file = Array.from(event.clipboardData?.files || []).find((item) => item.type.startsWith("image/"));
if (file) {
event.preventDefault();
setPendingFile(file);
}
}
function handleFilePick(event) {
const file = event.target.files?.[0];
if (file) setPendingFile(file);
event.target.value = "";
}
async function handleSend(event) {
event.preventDefault();
if (sending) return;
if (!draft.trim() && !pendingFile) return;
setSending(true);
try {
if (pendingFile) {
setUploadProgress(0);
const fileToSend = await compressImage(pendingFile);
await onSendMedia(fileToSend, draft.trim(), setUploadProgress, replyingTo?._id);
} else {
await onSend(draft.trim(), replyingTo?._id);
}
setDraft("");
setPendingFile(null);
setReplyingTo(null);
setPredictions([]);
// Belt-and-suspenders: even with the pointerdown fix on the send
// button, make sure focus (and therefore the keyboard) ends up back
// on the textarea once sending completes.
textareaRef.current?.focus();
} finally {
setSending(false);
setUploadProgress(null);
}
}
if (!activeChat) {
return (
<main className="chat-main">
<div className="chat-empty-state">
<div className="empty-icon"><IconChat size={34} /></div>
<div className="headline">Pick a conversation</div>
<div>Search someone by email or open a group to start chatting.</div>
</div>
</main>
);
}
const title = activeChat.chatType === "personal" ? activeChat.otherUser.name : activeChat.group.name;
const subtitle = activeChat.chatType === "personal"
? (lastSeenLabel(activeChat.otherUser) || activeChat.otherUser.email)
: `${activeChat.group.members.length} members`;
const photo = activeChat.chatType === "personal" ? activeChat.otherUser.profilePhoto : activeChat.group.image;
const online = activeChat.chatType === "personal" && activeChat.otherUser.isOnline;
return (
<main className="chat-main">
<div className="chat-header">
<button className="back-to-list" onClick={onBack} aria-label="Back to list"><IconBack size={22} /></button>
<Avatar name={title} photo={photo} online={online} />
<div className="chat-header-meta">
<div className="title">{title}</div>
<div className={`subtitle ${online ? "is-online" : ""}`}>{subtitle}</div>
</div>
<ChatBackgroundPicker />
</div>
<div className="messages-scroll" ref={scrollRef} onScroll={handleScroll}>
{messagesLoading ? (
<MessagesSkeleton />
) : (
<>
{loadingMore && <div style={{ textAlign: "center", fontSize: "0.75rem", color: "var(--text-muted)" }}>Loading older messages...</div>}
{messages.length === 0 && (
<div className="chat-empty-state">No messages yet. Say hello.</div>
)}
{messages.map((message, index) => {
const senderId = String(message.sender?._id || message.sender);
const previous = messages[index - 1];
const previousSenderId = previous ? String(previous.sender?._id || previous.sender) : null;
const newDay = !previous || dayKey(previous.createdAt) !== dayKey(message.createdAt);
const isGrouped = Boolean(
previous &&
!newDay &&
previousSenderId === senderId &&
new Date(message.createdAt) - new Date(previous.createdAt) < 5 * 60 * 1000
);
return (
<Fragment key={message._id}>
{newDay && (
<div className="date-sep"><span>{formatDayLabel(message.createdAt)}</span></div>
)}
<MessageBubble
message={message}
isMine={senderId === String(user.id)}
showSenderName={activeChat.chatType === "group"}
grouped={isGrouped}
currentUserId={user.id}
onReply={handleReply}
onJumpTo={jumpToMessage}
onShowReceipts={activeChat.chatType === "group" ? (msg) => setReceiptMessageId(msg._id) : undefined}
/>
</Fragment>
);
})}
{showScrollDown && (
<div className="scroll-down-wrap">
<button type="button" className="scroll-down-fab" onClick={scrollToBottom} aria-label="Scroll to latest message">
<IconArrowDown size={18} />
</button>
</div>
)}
</>
)}
</div>
{replyingTo && (
<div className="reply-bar">
<IconReply size={18} />
<div className="reply-bar-text">
<div className="reply-quote-name">
Replying to {String(replyingTo.sender?._id || replyingTo.sender) === String(user.id) ? "yourself" : replyingTo.sender?.name || "message"}
</div>
<div className="reply-quote-text">{previewText(replyingTo)}</div>
</div>
<button type="button" className="reply-bar-close" onClick={() => setReplyingTo(null)} aria-label="Cancel reply">
<IconClose size={18} />
</button>
</div>
)}
{smartReplies.length > 0 && (
<div className="ai-chip-row">
{smartReplies.map((reply, index) => (
<button key={index} className="ai-chip" onClick={() => useSmartReply(reply)}>
{reply}
</button>
))}
</div>
)}
{predictions.length > 0 && (
<div className="ai-chip-row">
{predictions.map((suggestion, index) => (
<button key={index} className="ai-chip" onClick={() => applySuggestion(suggestion)}>
{suggestion}
</button>
))}
</div>
)}
{pendingFile && (
<div className="ai-chip-row" style={{ alignItems: "center" }}>
<span className="chip">
{pendingFile.name}
{uploadProgress === null && (
<button type="button" onClick={() => setPendingFile(null)}>&times;</button>
)}
</span>
{uploadProgress !== null && (
<div className="upload-progress" aria-label={`Uploading ${uploadProgress}%`}>
<div className="upload-progress-fill" style={{ width: `${uploadProgress}%` }} />
</div>
)}
</div>
)}
{showEmoji && <EmojiPicker onPick={insertEmoji} />}
<form className="message-input-row" onSubmit={handleSend}>
<input ref={fileInputRef} type="file" hidden onChange={handleFilePick} />
<button
type="button"
className="attach-btn"
onClick={() => fileInputRef.current?.click()}
title="Attach file"
aria-label="Attach file"
>
<IconPaperclip size={20} />
</button>
<button
type="button"
className={`attach-btn ${showEmoji ? "active" : ""}`}
onClick={toggleEmoji}
title="Emoji"
aria-label="Emoji"
aria-expanded={showEmoji}
>
<IconSmile size={20} />
</button>
<textarea
ref={textareaRef}
rows={1}
placeholder={pendingFile ? "Add a caption (optional)" : "Type a message"}
value={draft}
onChange={(event) => handleDraftChange(event.target.value)}
onPaste={handlePaste}
onKeyDown={(event) => {
if (event.key === "Escape") {
if (showEmoji) setShowEmoji(false);
else if (replyingTo) setReplyingTo(null);
return;
}
if (event.key === "Enter" && !event.shiftKey) {
event.preventDefault();
handleSend(event);
}
}}
/>
<button
type="submit"
className="send-btn"
disabled={sending || (!draft.trim() && !pendingFile)}
// Tapping a button naturally moves focus to it, which is what
// closes the on-screen keyboard on mobile. Preventing the
// default on pointerdown keeps focus on the textarea throughout
// the tap, so the keyboard never closes in the first place.
onPointerDown={(event) => event.preventDefault()}
aria-label="Send message"
>
<IconSend size={20} />
</button>
</form>
{receiptMessageId && activeChat.chatType === "group" && (() => {
const liveMessage = messages.find((message) => message._id === receiptMessageId);
if (!liveMessage) return null;
return (
<MessageReceiptModal
message={liveMessage}
members={activeChat.group.members}
senderId={user.id}
onClose={() => setReceiptMessageId(null)}
/>
);
})()}
</main>
);
}
