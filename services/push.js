import { api, API_BASE, getToken } from "./api";
function urlBase64ToUint8Array(base64) {
const padding = "=".repeat((4 - (base64.length % 4)) % 4);
const raw = window.atob((base64 + padding).replace(/-/g, "+").replace(/_/g, "/"));
return Uint8Array.from([...raw].map((c) => c.charCodeAt(0)));
}
export function isPushSupported() {
return (
typeof window !== "undefined" &&
"serviceWorker" in navigator &&
"PushManager" in window &&
"Notification" in window
);
}
async function subscribeAndSave() {
const { enabled, publicKey } = await api.get("/api/push/public-key");
if (!enabled || !publicKey) return false;
const registration = await navigator.serviceWorker.ready;
let subscription = await registration.pushManager.getSubscription();
if (!subscription) {
subscription = await registration.pushManager.subscribe({
userVisibleOnly: true,
applicationServerKey: urlBase64ToUint8Array(publicKey)
});
}
await api.post("/api/push/subscribe", { subscription: subscription.toJSON() });
return true;
}
// Must be called from a user gesture (button click) - iOS requires it.
export async function enablePush() {
const permission = await Notification.requestPermission();
if (permission !== "granted") return permission;
await subscribeAndSave();
return permission;
}
// Already-granted devices: keep the server's copy of the subscription fresh
// and attach it to whoever is logged in now.
export async function syncPush() {
if (Notification.permission !== "granted") return;
await subscribeAndSave();
}
// Call BEFORE clearing the session so the token is still available.
export async function unsubscribePush() {
try {
const token = getToken();
if (!isPushSupported() || !token) return;
const registration = await navigator.serviceWorker.getRegistration();
const subscription = registration && (await registration.pushManager.getSubscription());
if (!subscription) return;
await fetch(`${API_BASE}/api/push/unsubscribe`, {
method: "POST",
headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
body: JSON.stringify({ endpoint: subscription.endpoint })
});
await subscription.unsubscribe();
} catch {
// best effort
}
}
