"use client";
import { useCallback, useEffect, useState } from "react";
import { api } from "../../services/api";
import { useToast } from "../../hooks/useToast";
import { IconFile } from "../common/Icons";
function formatBytes(bytes) {
if (!bytes) return "0 B";
const units = ["B", "KB", "MB", "GB"];
const index = Math.min(Math.floor(Math.log(bytes) / Math.log(1024)), units.length - 1);
return `${(bytes / 1024 ** index).toFixed(index === 0 ? 0 : 1)} ${units[index]}`;
}
export default function StoragePanel() {
const { showToast } = useToast();
const [info, setInfo] = useState(null);
const [items, setItems] = useState([]);
const [filter, setFilter] = useState("all");
const [loading, setLoading] = useState(true);
const [switching, setSwitching] = useState(false);
const load = useCallback(async () => {
setLoading(true);
try {
const query = filter === "all" ? "" : `&provider=${filter}`;
const [status, media] = await Promise.all([
api.get("/api/admin/storage"),
api.get(`/api/admin/media?limit=40${query}`)
]);
setInfo(status);
setItems(media.items || []);
} catch (err) {
showToast(err.message || "Unable to load storage", "error");
} finally {
setLoading(false);
}
// eslint-disable-next-line react-hooks/exhaustive-deps
}, [filter]);
useEffect(() => {
load();
}, [load]);
async function chooseProvider(provider) {
if (!info || provider === info.active || switching) return;
setSwitching(true);
try {
await api.put("/api/admin/storage", { provider });
setInfo((prev) => ({ ...prev, active: provider }));
showToast("New uploads will use " + (provider === "s3" ? "AWS S3" : "Cloudinary"), "success");
} catch (err) {
showToast(err.message || "Unable to switch storage", "error");
} finally {
setSwitching(false);
}
}
async function removeItem(item) {
if (!window.confirm("Delete this file permanently from storage? The chat message will stay, without the file.")) return;
try {
await api.delete(`/api/admin/media/${item.source}/${item.id}`);
setItems((prev) => prev.filter((entry) => entry.id !== item.id));
showToast("File deleted", "success");
load();
} catch (err) {
showToast(err.message || "Unable to delete file", "error");
}
}
if (loading && !info) {
return (
<div className="storage-panel" aria-busy="true">
<div className="storage-providers">
{[0, 1].map((index) => (
<div key={index} className="provider-card">
<div className="skeleton skeleton-line" style={{ width: "50%", height: 16, marginBottom: 10 }} />
<div className="skeleton skeleton-line" style={{ width: "70%" }} />
</div>
))}
</div>
{[0, 1, 2].map((index) => (
<div key={index} className="media-row" style={{ marginBottom: 8 }}>
<div className="skeleton media-thumb" />
<div className="user-row-info" style={{ flex: 1 }}>
<div className="skeleton skeleton-line" style={{ width: "60%", marginBottom: 8 }} />
<div className="skeleton skeleton-line" style={{ width: "40%" }} />
</div>
</div>
))}
</div>
);
}
return (
<div className="storage-panel">
<div className="storage-providers">
{(info?.providers || []).map((provider) => {
const usage = info.usage?.[provider.id] || { files: 0, bytes: 0 };
const active = info.active === provider.id;
return (
<button
key={provider.id}
type="button"
className={`provider-card ${active ? "active" : ""}`}
disabled={!provider.configured || switching}
onClick={() => chooseProvider(provider.id)}
>
<div className="provider-card-head">
<strong>{provider.label}</strong>
{active && <span className="trial-pill approved">Active</span>}
{!active && !provider.configured && <span className="trial-pill restricted">Not configured</span>}
</div>
<div className="user-row-meta">{usage.files} files - {formatBytes(usage.bytes)}</div>
</button>
);
})}
</div>
<div className="user-row-meta" style={{ marginBottom: 12 }}>
New uploads go to the active provider. Existing files stay where they were uploaded and can still be deleted below.
</div>
<div className="sidebar-tabs" style={{ padding: 0, marginBottom: 12 }}>
{["all", "s3", "cloudinary"].map((value) => (
<button
key={value}
className={filter === value ? "active" : ""}
style={{ color: filter === value ? "var(--text)" : "var(--text-muted)" }}
onClick={() => setFilter(value)}
>
{value === "all" ? "All files" : value === "s3" ? "AWS S3" : "Cloudinary"}
</button>
))}
</div>
{items.length === 0 ? (
<div className="sidebar-empty" style={{ color: "var(--text-muted)" }}>No media found.</div>
) : (
<div className="media-list">
{items.map((item) => (
<div key={`${item.source}-${item.id}`} className="media-row">
<a href={item.media.url} target="_blank" rel="noreferrer" className="media-thumb">
{item.media.mimeType?.startsWith("image/") ? (
<img src={item.media.url} alt="" loading="lazy" />
) : (
<IconFile size={22} />
)}
</a>
<div className="user-row-info" style={{ flex: 1 }}>
<div className="user-row-name" style={{ overflowWrap: "anywhere" }}>{item.media.originalName || "file"}</div>
<div className="user-row-meta">
{item.sender?.name || "Unknown"} - {formatBytes(item.media.size)} - {item.media.provider === "cloudinary" ? "Cloudinary" : "AWS S3"}
{item.source === "archived" ? " - archived" : ""}
</div>
<div className="user-row-meta">{new Date(item.createdAt).toLocaleString()}</div>
</div>
<button className="btn btn-secondary" onClick={() => removeItem(item)}>Delete</button>
</div>
))}
</div>
)}
</div>
);
}
