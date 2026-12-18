"use client";
import { useState } from "react";
import Link from "next/link";
import Avatar from "../common/Avatar";
import ThemeToggle from "../common/ThemeToggle";
import SidebarSkeleton from "./SidebarSkeleton";
import { formatLastSeen } from "../../utils/time";
import InstallBanner from "../common/InstallBanner";
import { IconLogout, IconMore, IconPin, IconSearch, IconSettings, IconShield } from "../common/Icons";
function lastSeenLabel(user) {
if (user.isOnline) return "Online";
if (!user.lastSeen) return "";
return formatLastSeen(user.lastSeen);
}
export default function Sidebar({
user,
personalChats,
groups,
loading,
activeChat,
onOpenPersonal,
onOpenGroup,
onSearchEmail,
onCreateGroupClick,
onGroupSettingsClick,
onLogout,
mobileHidden,
canUseGroups
}) {
const [tab, setTab] = useState("chats");
const [searchValue, setSearchValue] = useState("");
const [searchResult, setSearchResult] = useState(null);
const [searchError, setSearchError] = useState("");
const [searching, setSearching] = useState(false);
const totalChatsUnread = personalChats.reduce((sum, chat) => sum + (chat.unreadCount || 0), 0);
const totalGroupsUnread = groups.reduce((sum, group) => sum + (group.unreadCount || 0), 0);
async function handleSearch(event) {
event.preventDefault();
setSearchError("");
setSearchResult(null);
const email = searchValue.trim();
if (!email) return;
setSearching(true);
try {
const foundUser = await onSearchEmail(email);
setSearchResult(foundUser);
} catch (err) {
setSearchError(err.message || "User not found");
} finally {
setSearching(false);
}
}
function selectSearchResult() {
if (!searchResult) return;
onOpenPersonal(searchResult);
setSearchValue("");
setSearchResult(null);
}
return (
<aside className={`sidebar ${mobileHidden ? "hidden-mobile" : ""}`}>
<div className="sidebar-header">
<div className="identity">
<Avatar name={user.name} photo={user.profilePhoto} />
<span className="name">{user.name}</span>
</div>
<div className="header-actions">
{user.role === "admin" && (
<Link href="/admin" className="icon-btn" title="Admin dashboard" aria-label="Admin dashboard"><IconShield size={18} /></Link>
)}
<Link href="/profile" className="icon-btn" title="Profile" aria-label="Profile"><IconSettings size={18} /></Link>
<ThemeToggle />
<button className="icon-btn" title="Log out" aria-label="Log out" onClick={onLogout}><IconLogout size={18} /></button>
</div>
</div>
<form className="search-row" onSubmit={handleSearch}>
<div className="search-field">
<IconSearch size={16} />
<input
type="email"
placeholder="Search by email to start a chat"
value={searchValue}
onChange={(event) => setSearchValue(event.target.value)}
/>
</div>
<button type="submit" className="search-go" disabled={searching} aria-label="Search">{searching ? "..." : "Go"}</button>
</form>
{searchError && (
<div className="sidebar-error">{searchError}</div>
)}
{searchResult && (
<div className="sidebar-item" onClick={selectSearchResult}>
<Avatar name={searchResult.name} photo={searchResult.profilePhoto} online={searchResult.isOnline} />
<div className="meta">
<div className="title">{searchResult.name}</div>
<div className="subtitle">{searchResult.email}</div>
</div>
</div>
)}
<InstallBanner />
<div className="sidebar-tabs">
<button className={tab === "chats" ? "active" : ""} onClick={() => setTab("chats")}>
Chats
{totalChatsUnread > 0 && (
<span className="unread-badge tab-badge">{totalChatsUnread > 99 ? "99+" : totalChatsUnread}</span>
)}
</button>
<button className={tab === "groups" ? "active" : ""} onClick={() => setTab("groups")}>
Groups
{totalGroupsUnread > 0 && (
<span className="unread-badge tab-badge">{totalGroupsUnread > 99 ? "99+" : totalGroupsUnread}</span>
)}
</button>
</div>
{tab === "chats" && (
<div className="sidebar-list">
{loading ? (
<SidebarSkeleton />
) : (
<>
{personalChats.length === 0 && (
<div className="sidebar-empty">No conversations yet. Search an email above to start one.</div>
)}
{personalChats.map((chat) => (
<div
key={chat.roomId}
className={`sidebar-item ${activeChat?.roomId === chat.roomId ? "active" : ""} ${chat.unreadCount > 0 ? "unread" : ""}`}
onClick={() => onOpenPersonal(chat.user)}
>
<Avatar name={chat.user.name} photo={chat.user.profilePhoto} online={chat.user.isOnline} />
<div className="meta">
<div className="title">
{chat.user.name}
{chat.pinned && <span className="pinned-tag">Admin</span>}
</div>
<div className={`subtitle ${chat.user.isOnline ? "is-online" : ""}`}>{lastSeenLabel(chat.user) || chat.user.email}</div>
</div>
{chat.pinned && <span className="pin-icon" title="Always available for approval/support"><IconPin size={14} /></span>}
{chat.unreadCount > 0 && (
<span className="unread-badge">{chat.unreadCount > 99 ? "99+" : chat.unreadCount}</span>
)}
</div>
))}
</>
)}
</div>
)}
{tab === "groups" && (
<div className="sidebar-list">
<div style={{ padding: "0 16px 8px" }}>
<button
className="btn btn-secondary"
style={{ width: "100%" }}
onClick={onCreateGroupClick}
disabled={!canUseGroups}
title={canUseGroups ? "" : "Admin approval will be required to join or create a group"}
>
+ New group
</button>
{!canUseGroups && (
<div className="sidebar-hint">
Admin approval will be required to create or join a group.
</div>
)}
</div>
{loading ? (
<SidebarSkeleton rows={3} />
) : (
<>
{groups.length === 0 && <div className="sidebar-empty">No groups yet.</div>}
{groups.map((group) => (
<div
key={group._id}
className={`sidebar-item ${activeChat?.roomId === group.roomId ? "active" : ""} ${group.unreadCount > 0 ? "unread" : ""}`}
onClick={() => onOpenGroup(group)}
>
<Avatar name={group.name} photo={group.image} />
<div className="meta">
<div className="title">{group.name}</div>
<div className="subtitle">{group.members.length} members</div>
</div>
{group.unreadCount > 0 && (
<span className="unread-badge">{group.unreadCount > 99 ? "99+" : group.unreadCount}</span>
)}
<button
type="button"
className="icon-btn"
title="Group settings"
aria-label="Group settings"
onClick={(event) => {
event.stopPropagation();
onGroupSettingsClick(group);
}}
>
<IconMore size={18} />
</button>
</div>
))}
</>
)}
</div>
)}
</aside>
);
}
