"use client";
import { useEffect, useRef, useState } from "react";
import "../../hooks/useInstallPrompt"; // attaches the install-prompt listeners at app start
// Registers the service worker (production only) and shows an
// "update available" bar when a new version has been downloaded.
export default function PwaUpdater() {
const [updateReady, setUpdateReady] = useState(false);
const waitingRef = useRef(null);
const requestedRef = useRef(false);
useEffect(() => {
if (process.env.NODE_ENV !== "production" || !("serviceWorker" in navigator)) return undefined;
function onControllerChange() {
// Only reload when the user asked for the update (the first-ever
// install also changes the controller and must not reload the page).
if (requestedRef.current) window.location.reload();
}
navigator.serviceWorker.addEventListener("controllerchange", onControllerChange);
let interval = null;
let registration = null;
function announce(worker) {
// A controller means this is an UPDATE, not the first install.
if (navigator.serviceWorker.controller) {
waitingRef.current = worker;
setUpdateReady(true);
}
}
function trackInstalling(worker) {
worker.addEventListener("statechange", () => {
if (worker.state === "installed") announce(worker);
});
}
function checkForUpdate() {
if (registration) registration.update().catch(() => {});
}
function onVisible() {
if (document.visibilityState === "visible") checkForUpdate();
}
navigator.serviceWorker
.register("/sw.js")
.then((reg) => {
registration = reg;
if (reg.waiting) announce(reg.waiting);
reg.addEventListener("updatefound", () => {
if (reg.installing) trackInstalling(reg.installing);
});
interval = setInterval(checkForUpdate, 30 * 60 * 1000);
document.addEventListener("visibilitychange", onVisible);
})
.catch(() => {});
return () => {
navigator.serviceWorker.removeEventListener("controllerchange", onControllerChange);
document.removeEventListener("visibilitychange", onVisible);
if (interval) clearInterval(interval);
};
}, []);
function applyUpdate() {
requestedRef.current = true;
if (waitingRef.current) waitingRef.current.postMessage({ type: "SKIP_WAITING" });
// Safety net if the worker doesn't take over.
setTimeout(() => window.location.reload(), 3000);
}
if (!updateReady) return null;
return (
<div className="update-toast" role="status">
<span>A new version of Baat-Chit is available.</span>
<button type="button" className="btn btn-primary" onClick={applyUpdate}>Update</button>
<button type="button" className="update-toast-close" onClick={() => setUpdateReady(false)} aria-label="Later">&times;</button>
</div>
);
}
