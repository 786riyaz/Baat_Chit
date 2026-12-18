"use client";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import ProtectedRoute from "../../components/common/ProtectedRoute";
import Sidebar from "../../components/chat/Sidebar";
import ChatWindow from "../../components/chat/ChatWindow";
import TrialBanner from "../../components/chat/TrialBanner";
import CreateGroupModal from "../../components/groups/CreateGroupModal";
import GroupSettingsModal from "../../components/groups/GroupSettingsModal";
import { useAuth } from "../../hooks/useAuth";
import { useToast } from "../../hooks/useToast";
import { api, uploadWithProgress } from "../../services/api";
import { getSocket, connectSocket } from "../../services/socket";
import { createGroup as createGroupRequest } from "../../services/groups";
import { getAdminContact } from "../../services/admin";
import { createPersonalRoomId, normalizeEmail } from "../../utils/room";
import { compressImage } from "../../utils/imageCompress";
function mergePresenceIntoUser(target, presence) {
if (!target) return target;
if (String(target.id) !== String(presence.userId)) return target;
return { ...target, isOnline: presence.isOnline, lastSeen: presence.lastSeen };
}
function mergePresenceIntoMembers(members, presence) {
if (!members) return members;
return members.map((member) =>
String(member._id) === String(presence.userId)
? { ...member, isOnline: presence.isOnline, lastSeen: presence.lastSeen }
: member
);
}
function ChatContent() {
const { user, logout } = useAuth();
const { showToast } = useToast();
const [personalChats, setPersonalChats] = useState([]);
const [groups, setGroups] = useState([]);
const [sidebarLoading, setSidebarLoading] = useState(true);
const [adminContact, setAdminContact] = useState(null);
const [activeChat, setActiveChat] = useState(null);
const [messages, setMessages] = useState([]);
const [messagesLoading, setMessagesLoading] = useState(false);
const [nextCursor, setNextCursor] = useState(null);
const [hasMore, setHasMore] = useState(false);
const [loadingMore, setLoadingMore] = useState(false);
const [showGroupModal, setShowGroupModal] = useState(false);
const [settingsGroup, setSettingsGroup] = useState(null);
const [mobileSidebarHidden, setMobileSidebarHidden] = useState(false);
const activeChatRef = useRef(null);
const historyPushedRef = useRef(false);
const messageCacheRef = useRef(new Map());
const pendingSendsRef = useRef(new Map());
const [uploadProgress, setUploadProgress] = useState({});
const [unreadInfo, setUnreadInfo] = useState(null);
const messagesRef = useRef([]);
const pagingRef = useRef({ cursor: null, hasMore: false });
const uploadChainRef = useRef(Promise.resolve());
activeChatRef.current = activeChat;
messagesRef.current = messages;
pagingRef.current = { cursor: nextCursor, hasMore };
const canUseGroups = user.role === "admin" || user.approvalStatus === "approved";
// The admin's chat is always pinned at the top so a brand-new user (who
// has no message history and doesn't know the admin's email) can still
// reach them for approval without searching. If there's already a real
// conversation with the admin, that entry is promoted to the top and
// marked pinned rather than duplicated.
const displayPersonalChats = useMemo(() => {
if (!adminContact || user.role === "admin") return personalChats;
const existing = personalChats.find((chat) => String(chat.user.id) === String(adminContact.id));
const others = personalChats.filter((chat) => String(chat.user.id) !== String(adminContact.id));
const pinnedEntry = existing
? { ...existing, pinned: true, user: { ...existing.user, ...adminContact } }
: {
roomId: createPersonalRoomId(user.email, adminContact.email),
lastMessageAt: null,
unreadCount: 0,
pinned: true,
user: adminContact
};
return [pinnedEntry, ...others];
}, [personalChats, adminContact, user.role, user.email]);
const loadSidebarData = useCallback(async () => {
try {
const [chatsData, groupsData] = await Promise.all([
api.get("/api/personal-chats/recent"),
api.get("/api/groups")
]);
setPersonalChats(chatsData.recentChats || []);
setGroups(groupsData.groups || []);
} catch (err) {
showToast(err.message || "Unable to load chats", "error");
} finally {
setSidebarLoading(false);
}
// eslint-disable-next-line react-hooks/exhaustive-deps
}, []);
useEffect(() => {
if (user.role === "admin") return;
getAdminContact()
.then(setAdminContact)
.catch(() => setAdminContact(null));
// eslint-disable-next-line react-hooks/exhaustive-deps
}, [user.role]);
useEffect(() => {
loadSidebarData();
}, [loadSidebarData]);
function releasePending(clientId) {
const entry = pendingSendsRef.current.get(clientId);
if (entry?.previewUrl) URL.revokeObjectURL(entry.previewUrl);
pendingSendsRef.current.delete(clientId);
setUploadProgress((prev) => {
if (!(clientId in prev)) return prev;
const { [clientId]: _removed, ...rest } = prev;
return rest;
});
}
// Keep the open chat's header (online / last seen) in step with the freshly
// loaded lists - they are re-fetched on reconnect and when the app comes back
// to the foreground, so presence missed while offline is corrected.
useEffect(() => {
setActiveChat((current) => {
if (!current) return current;
if (current.chatType === "personal") {
const fresh = personalChats.find((chat) => chat.roomId === current.roomId);
if (!fresh) return current;
const { isOnline, lastSeen } = fresh.user;
if (isOnline === current.otherUser.isOnline && lastSeen === current.otherUser.lastSeen) return current;
return { ...current, otherUser: { ...current.otherUser, isOnline, lastSeen } };
}
return current;
});
}, [personalChats]);
useEffect(() => {
setActiveChat((current) => {
if (!current || current.chatType !== "group") return current;
const fresh = groups.find((group) => group.roomId === current.roomId);
if (!fresh) return current;
const signature = (group) => JSON.stringify((group.members || []).map((m) => [m._id, m.isOnline, m.lastSeen]));
if (signature(fresh) === signature(current.group)) return current;
return { ...current, group: fresh };
});
}, [groups]);
// Remember the latest messages per room so re-opening a chat is instant.
useEffect(() => {
if (!activeChat || messagesLoading) return;
messageCacheRef.current.set(
activeChat.roomId,
messages.filter((message) => !message.pending && !message.failed).slice(-50)
);
}, [messages, activeChat, messagesLoading]);
// Socket listeners live for the lifetime of the page - not scoped to
// whichever room is currently open, since the backend now delivers events
// for every room this user belongs to.
useEffect(() => {
const socket = connectSocket();
function handleNewMessage(message) {
const current = activeChatRef.current;
if (current && current.roomId === message.roomId) {
setMessages((prev) => {
if (prev.some((item) => item._id === message._id)) return prev;
// Our own optimistic "pending" bubble: swap it in place for the real one.
if (message.clientId) {
const index = prev.findIndex((item) => item._id === message.clientId);
if (index >= 0) {
releasePending(message.clientId);
const next = [...prev];
next[index] = message;
return next;
}
}
return [...prev, message];
});
// The room is actively open - mark it read immediately.
if (String(message.sender?._id || message.sender) !== String(user.id)) {
socket.emit("mark_read", { roomId: message.roomId });
}
}
loadSidebarData();
}
function handleMessageUpdated(updated) {
setMessages((prev) => prev.map((item) => (String(item._id) === String(updated._id) ? updated : item)));
}
function handleStatusUpdate({ messageId, status, deliveredTo, readBy }) {
setMessages((prev) =>
prev.map((message) =>
String(message._id) === String(messageId)
? { ...message, status, deliveredTo: deliveredTo || message.deliveredTo, readBy: readBy || message.readBy }
: message
)
);
}
function handleMessagesRead({ roomId, messageIds }) {
const current = activeChatRef.current;
if (!current || current.roomId !== roomId) return;
const idSet = new Set((messageIds || []).map(String));
setMessages((prev) =>
prev.map((message) => (idSet.has(String(message._id)) ? { ...message, status: "read" } : message))
);
}
function handlePresence(presence) {
setPersonalChats((prev) => prev.map((chat) => ({ ...chat, user: mergePresenceIntoUser(chat.user, presence) })));
setAdminContact((current) => mergePresenceIntoUser(current, presence));
setActiveChat((current) => {
if (current?.chatType === "personal" && String(current.otherUser.id) === String(presence.userId)) {
return { ...current, otherUser: mergePresenceIntoUser(current.otherUser, presence) };
}
if (current?.chatType === "group") {
return { ...current, group: { ...current.group, members: mergePresenceIntoMembers(current.group.members, presence) } };
}
return current;
});
setGroups((prev) =>
prev.map((group) => ({ ...group, members: mergePresenceIntoMembers(group.members, presence) }))
);
setSettingsGroup((current) =>
current ? { ...current, members: mergePresenceIntoMembers(current.members, presence) } : current
);
}
function handleGroupUpdated({ groupId, group }) {
setGroups((prev) => prev.map((existing) => (String(existing._id) === String(groupId) ? group : existing)));
setActiveChat((current) =>
current?.chatType === "group" && String(current.group._id) === String(groupId)
? { ...current, group }
: current
);
setSettingsGroup((current) => (current && String(current._id) === String(groupId) ? group : current));
}
// Mobile browsers aggressively suspend background tabs - if the socket
// drops while backgrounded, events (like the ones that update unread
// badges) are silently missed until it reconnects. This resyncs
// everything whenever that happens, and also restores the server-side
// "which room is this socket currently in" state (a fresh connection
// means the server no longer remembers it, so without this a reconnect
// while viewing a chat would leave sending broken until you reopened it).
function handleReconnect() {
loadSidebarData();
const current = activeChatRef.current;
if (!current) return;
const payload =
current.chatType === "personal"
? { roomId: current.roomId, chatType: "personal", otherEmail: normalizeEmail(current.otherUser.email) }
: { roomId: current.roomId, chatType: "group", groupId: current.group._id };
// Re-joining also returns the latest messages, so anything (and any
// delivery/read tick) missed while the socket was down is restored.
socket.emit("join_room", payload, (result) => {
if (!result?.success || activeChatRef.current?.roomId !== result.roomId) return;
setMessages((prev) => [...(result.messages || []), ...prev.filter((item) => item.pending || item.failed)]);
setNextCursor(result.nextCursor || null);
setHasMore(Boolean(result.hasMore));
});
}
socket.on("new_message", handleNewMessage);
socket.on("message_status_update", handleStatusUpdate);
socket.on("message_updated", handleMessageUpdated);
socket.on("messages_read", handleMessagesRead);
socket.on("user_presence", handlePresence);
socket.on("group_updated", handleGroupUpdated);
socket.on("connect", handleReconnect);
// Extra safety net: some mobile browsers suspend timers/sockets without
// ever firing a "disconnect" event the socket client would notice - the
// tab just silently goes quiet. Explicitly re-checking on visibility
// regain catches that case too.
function handleVisibilityChange() {
if (document.visibilityState === "visible") {
connectSocket();
loadSidebarData();
}
}
document.addEventListener("visibilitychange", handleVisibilityChange);
return () => {
socket.off("new_message", handleNewMessage);
socket.off("message_status_update", handleStatusUpdate);
socket.off("message_updated", handleMessageUpdated);
socket.off("messages_read", handleMessagesRead);
socket.off("user_presence", handlePresence);
socket.off("group_updated", handleGroupUpdated);
socket.off("connect", handleReconnect);
document.removeEventListener("visibilitychange", handleVisibilityChange);
};
// eslint-disable-next-line react-hooks/exhaustive-deps
}, [loadSidebarData, user.id]);
// Phone Back button / swipe-back: opening a chat adds one history entry, so
// Back returns to the chat list instead of leaving the app (or landing on
// the login page).
useEffect(() => {
function handlePopState() {
if (historyPushedRef.current) {
historyPushedRef.current = false;
setMobileSidebarHidden(false);
}
}
window.addEventListener("popstate", handlePopState);
return () => window.removeEventListener("popstate", handlePopState);
}, []);
function showChatPane() {
setMobileSidebarHidden(true);
const mobile = window.matchMedia && window.matchMedia("(max-width: 820px)").matches;
if (mobile && !historyPushedRef.current) {
window.history.pushState({ baatChatOpen: true }, "");
historyPushedRef.current = true;
}
}
function handleBack() {
if (historyPushedRef.current) {
window.history.back();
} else {
setMobileSidebarHidden(false);
}
}
// Opens the chat pane IMMEDIATELY (header + skeleton, or cached messages) and
// fills in fresh history when the server answers - no waiting on the network
// before the screen changes.
function openRoom(nextActive, joinPayload, clearBadge) {
const socket = getSocket();
const { roomId } = nextActive;
const cached = messageCacheRef.current.get(roomId);
setActiveChat(nextActive);
setUnreadInfo(null);
setMessages(cached || []);
setMessagesLoading(!cached);
setNextCursor(null);
setHasMore(false);
showChatPane();
clearBadge();
socket.emit("join_room", joinPayload, (result) => {
if (activeChatRef.current?.roomId !== roomId) return; // user already moved on
setMessagesLoading(false);
if (!result.success) {
showToast(result.message, "error");
setActiveChat(null);
setMessages([]);
if (historyPushedRef.current) window.history.back();
else setMobileSidebarHidden(false);
return;
}
setMessages((prev) => [...(result.messages || []), ...prev.filter((item) => item.pending || item.failed)]);
setNextCursor(result.nextCursor || null);
setHasMore(Boolean(result.hasMore));
// Where the "N unread messages" line goes: the first message from someone
// else that this user had not read before opening the chat.
const me = String(user.id);
const list = result.messages || [];
const firstUnread = list.findIndex(
(item) =>
!item.archived &&
String(item.sender?._id || item.sender) !== me &&
!(item.readBy || []).map(String).includes(me)
);
if (firstUnread >= 0) {
const count = list.slice(firstUnread).filter((item) => String(item.sender?._id || item.sender) !== me).length;
setUnreadInfo({ id: list[firstUnread]._id, count });
}
});
}
async function openPersonalChat(otherUser) {
const roomId = createPersonalRoomId(user.email, otherUser.email);
openRoom(
{ chatType: "personal", roomId, otherUser },
{ roomId, chatType: "personal", otherEmail: normalizeEmail(otherUser.email) },
() => setPersonalChats((prev) => prev.map((chat) => (chat.roomId === roomId ? { ...chat, unreadCount: 0 } : chat)))
);
}
async function openGroupChat(group) {
openRoom(
{ chatType: "group", roomId: group.roomId, group },
{ roomId: group.roomId, chatType: "group", groupId: group._id },
() => setGroups((prev) => prev.map((existing) => (existing.roomId === group.roomId ? { ...existing, unreadCount: 0 } : existing)))
);
}
async function loadMoreMessages() {
const current = activeChatRef.current;
if (!current || !nextCursor || loadingMore) return;
setLoadingMore(true);
try {
const data = await api.get(
`/api/messages/${encodeURIComponent(current.roomId)}?limit=50&cursor=${encodeURIComponent(nextCursor)}`
);
setMessages((prev) => [...(data.messages || []), ...prev]);
setNextCursor(data.nextCursor || null);
setHasMore(Boolean(data.hasMore));
} catch (err) {
showToast(err.message || "Unable to load older messages", "error");
} finally {
setLoadingMore(false);
}
}
// ---- Optimistic sending -------------------------------------------------
// The bubble appears instantly with a "pending" clock; the server's message
// then replaces it in place and the ticks take over. If the send fails the
// bubble turns into "Not sent" with Retry / Delete.
function makeOptimistic(current, extra) {
const clientId = `tmp-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
return {
_id: clientId,
clientId,
roomId: current.roomId,
chatType: current.chatType,
sender: { _id: user.id, name: user.name, email: user.email },
createdAt: new Date().toISOString(),
status: "pending",
pending: true,
...extra
};
}
function patchMessage(clientId, patch) {
setMessages((prev) => prev.map((item) => (item._id === clientId ? { ...item, ...patch } : item)));
}
function markFailed(clientId, reason) {
patchMessage(clientId, { status: "failed", pending: false, failed: true });
setUploadProgress((prev) => {
if (!(clientId in prev)) return prev;
const { [clientId]: _removed, ...rest } = prev;
return rest;
});
showToast(reason || "Message not sent", "error");
}
function settleSent(clientId, realMessage) {
releasePending(clientId);
setMessages((prev) => {
// The broadcast usually arrives first and has already replaced the temp.
if (prev.some((item) => String(item._id) === String(realMessage._id))) {
return prev.filter((item) => item._id !== clientId);
}
return prev.map((item) => (item._id === clientId ? realMessage : item));
});
}
function realId(message) {
return message && !String(message._id).startsWith("tmp-") ? message._id : undefined;
}
function transmitText(clientId) {
const entry = pendingSendsRef.current.get(clientId);
if (!entry) return;
patchMessage(clientId, { status: "pending", pending: true, failed: false });
getSocket()
.timeout(20000)
.emit("send_message", { text: entry.text, replyTo: realId(entry.replyTo), clientId }, (err, result) => {
if (err) return markFailed(clientId, "Message not sent - check your connection");
if (!result?.success) return markFailed(clientId, result?.message);
settleSent(clientId, result.message);
});
}
function sendMessage(text, replyToMessage) {
const current = activeChatRef.current;
if (!current) return;
setUnreadInfo(null);
const optimistic = makeOptimistic(current, { text, replyTo: replyToMessage || null });
pendingSendsRef.current.set(optimistic._id, {
kind: "text",
text,
replyTo: replyToMessage || null,
roomId: current.roomId
});
setMessages((prev) => [...prev, optimistic]);
transmitText(optimistic._id);
}
async function transmitMedia(clientId) {
const entry = pendingSendsRef.current.get(clientId);
if (!entry) return;
patchMessage(clientId, { status: "pending", pending: true, failed: false });
setUploadProgress((prev) => ({ ...prev, [clientId]: 0 }));
try {
const file = await compressImage(entry.file);
const formData = new FormData();
formData.append("media", file);
formData.append("roomId", entry.roomId);
formData.append("chatType", entry.chatType);
if (entry.chatType === "group") formData.append("groupId", entry.groupId);
if (entry.caption) formData.append("caption", entry.caption);
if (realId(entry.replyTo)) formData.append("replyTo", realId(entry.replyTo));
if (entry.albumId) formData.append("albumId", entry.albumId);
formData.append("clientId", clientId);
const data = await uploadWithProgress("/api/media/upload", formData, (percent) =>
setUploadProgress((prev) => ({ ...prev, [clientId]: percent }))
);
if (!data.success) throw new Error(data.message || "Unable to send media");
settleSent(clientId, data.message);
} catch (err) {
markFailed(clientId, err.message || "Unable to send media");
}
}
function queueMedia(file, caption, replyToMessage, albumId) {
const current = activeChatRef.current;
if (!current) return;
const previewUrl = URL.createObjectURL(file);
const optimistic = makeOptimistic(current, {
text: caption || "",
albumId: albumId || null,
replyTo: replyToMessage || null,
media: { url: previewUrl, mimeType: file.type, originalName: file.name, size: file.size }
});
pendingSendsRef.current.set(optimistic._id, {
kind: "media",
file,
caption,
albumId: albumId || null,
replyTo: replyToMessage || null,
roomId: current.roomId,
chatType: current.chatType,
groupId: current.chatType === "group" ? current.group._id : null,
previewUrl
});
setMessages((prev) => [...prev, optimistic]);
// One at a time, in order, so an album's photos keep their sequence.
uploadChainRef.current = uploadChainRef.current.then(() => transmitMedia(optimistic._id));
}
// Accepts one file or several. Two or more photos become one album; the
// caption goes on the last item and a reply quote on the first.
function sendMedia(files, caption, replyToMessage) {
const list = Array.isArray(files) ? files : [files];
if (list.length === 0) return;
setUnreadInfo(null);
const images = list.filter((file) => file.type.startsWith("image/"));
const others = list.filter((file) => !file.type.startsWith("image/"));
const albumId = images.length > 1 ? `alb-${Date.now()}-${Math.random().toString(36).slice(2, 8)}` : null;
const ordered = [...images, ...others];
ordered.forEach((file, index) => {
queueMedia(
file,
index === ordered.length - 1 ? caption : "",
index === 0 ? replyToMessage : null,
albumId && file.type.startsWith("image/") ? albumId : null
);
});
}
function retryMessage(clientId) {
const entry = pendingSendsRef.current.get(clientId);
if (!entry) return;
// The server sends into the room this socket has open, so only retry there.
if (activeChatRef.current?.roomId !== entry.roomId) {
showToast("Open that chat to retry sending", "error");
return;
}
if (entry.kind === "media") transmitMedia(clientId);
else transmitText(clientId);
}
function discardMessage(clientId) {
releasePending(clientId);
setMessages((prev) => prev.filter((item) => item._id !== clientId));
}
// Search jump: keep loading older pages until the target message exists.
async function ensureMessageLoaded(result) {
const current = activeChatRef.current;
if (!current) return;
const targetTime = new Date(result.createdAt).getTime();
let { cursor, hasMore: more } = pagingRef.current;
let oldest = messagesRef.current[0] ? new Date(messagesRef.current[0].createdAt).getTime() : Infinity;
let guard = 0;
while (more && cursor && oldest > targetTime && guard < 40) {
guard += 1;
try {
const data = await api.get(`/api/messages/${encodeURIComponent(current.roomId)}?limit=100&cursor=${encodeURIComponent(cursor)}`);
const older = data.messages || [];
if (older.length === 0) break;
setMessages((prev) => {
const known = new Set(prev.map((item) => String(item._id)));
return [...older.filter((item) => !known.has(String(item._id))), ...prev];
});
cursor = data.nextCursor || null;
more = Boolean(data.hasMore);
oldest = new Date(older[0].createdAt).getTime();
setNextCursor(cursor);
setHasMore(more);
} catch {
break;
}
}
}
async function searchByEmail(email) {
const data = await api.get(`/api/users/exists?email=${encodeURIComponent(email)}`);
return data.user;
}
async function createGroup({ name, description, memberEmails }) {
const group = await createGroupRequest({ name, description, memberEmails });
showToast("Group created", "success");
setShowGroupModal(false);
await loadSidebarData();
openGroupChat(group);
}
function handleGroupSettingsUpdated(updatedGroup) {
setGroups((prev) => prev.map((existing) => (String(existing._id) === String(updatedGroup._id) ? updatedGroup : existing)));
setActiveChat((current) =>
current?.chatType === "group" && String(current.group._id) === String(updatedGroup._id)
? { ...current, group: updatedGroup }
: current
);
setSettingsGroup(updatedGroup);
}
function handleGroupLeft() {
const leftGroupId = settingsGroup?._id;
setSettingsGroup(null);
setActiveChat((current) => (current?.chatType === "group" && String(current.group._id) === String(leftGroupId) ? null : current));
loadSidebarData();
}
return (
<div className="chat-shell">
<Sidebar
user={user}
personalChats={displayPersonalChats}
groups={groups}
loading={sidebarLoading}
activeChat={activeChat}
onOpenPersonal={openPersonalChat}
onOpenGroup={openGroupChat}
onSearchEmail={searchByEmail}
onCreateGroupClick={() => setShowGroupModal(true)}
onGroupSettingsClick={(group) => setSettingsGroup(group)}
onLogout={logout}
mobileHidden={mobileSidebarHidden}
canUseGroups={canUseGroups}
/>
<div style={{ display: "flex", flexDirection: "column", flex: 1, minWidth: 0, minHeight: 0 }}>
<TrialBanner user={user} />
<ChatWindow
user={user}
activeChat={activeChat}
messages={messages}
messagesLoading={messagesLoading}
hasMore={hasMore}
loadingMore={loadingMore}
onSend={sendMessage}
onSendMedia={sendMedia}
onRetry={retryMessage}
onDiscard={discardMessage}
uploadPercents={uploadProgress}
unreadInfo={unreadInfo}
onEnsureLoaded={ensureMessageLoaded}
onLoadMore={loadMoreMessages}
onBack={handleBack}
/>
</div>
{showGroupModal && (
<CreateGroupModal onClose={() => setShowGroupModal(false)} onCreate={createGroup} />
)}
{settingsGroup && (
<GroupSettingsModal
group={settingsGroup}
currentUserId={user.id}
onClose={() => setSettingsGroup(null)}
onUpdated={handleGroupSettingsUpdated}
onLeft={handleGroupLeft}
/>
)}
</div>
);
}
export default function ChatPage() {
return (
<ProtectedRoute variant="chat">
<ChatContent />
</ProtectedRoute>
);
}
