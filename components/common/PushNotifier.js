"use client";
import { useEffect, useState } from "react";
import { useAuth } from "../../hooks/useAuth";
import { enablePush, isPushSupported, syncPush } from "../../services/push";
const DISMISS_KEY = "chatapp_push_dismissed";
export default function PushNotifier() {
const { user } = useAuth();
const [showPrompt, setShowPrompt] = useState(false);
const userId = user?._id || user?.id;
useEffect(() => {
if (!user || !isPushSupported()) return;
if (Notification.permission === "granted") {
syncPush().catch(() => {});
} else if (Notification.permission === "default") {
let dismissed = false;
try {
dismissed = window.localStorage.getItem(DISMISS_KEY) === "1";
} catch {}
setShowPrompt(!dismissed);
}
// eslint-disable-next-line react-hooks/exhaustive-deps
}, [userId]);
if (!user || !showPrompt) return null;
function dismiss() {
try {
window.localStorage.setItem(DISMISS_KEY, "1");
} catch {}
setShowPrompt(false);
}
async function handleEnable() {
try {
await enablePush();
} catch {}
setShowPrompt(false);
}
return (
<div
role="dialog"
style={{
position: "fixed",
left: 12,
right: 12,
top: "calc(12px + env(safe-area-inset-top, 0px))",
zIndex: 1000,
maxWidth: 420,
margin: "0 auto",
padding: 14,
borderRadius: "var(--radius-md)",
background: "var(--panel)",
color: "var(--text)",
border: "1px solid var(--line)",
boxShadow: "0 8px 24px rgba(0,0,0,.35)"
}}
>
<div style={{ marginBottom: 10, fontSize: ".92rem" }}>
Turn on notifications to get new messages even when the app is closed.
</div>
<div style={{ display: "flex", gap: 8, justifyContent: "flex-end" }}>
<button type="button" className="btn btn-secondary" onClick={dismiss}>Not now</button>
<button type="button" className="btn btn-primary" onClick={handleEnable}>Enable</button>
</div>
</div>
);
}
