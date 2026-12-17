"use client";
import { useCallback, useEffect, useState } from "react";
// The browser fires `beforeinstallprompt` once, early - often before any
// component mounts - so it is captured here at module load and shared.
let deferredPrompt = null;
let installed = false;
const listeners = new Set();
function notify() {
listeners.forEach((listener) => listener());
}
if (typeof window !== "undefined") {
window.addEventListener("beforeinstallprompt", (event) => {
event.preventDefault();
deferredPrompt = event;
notify();
});
window.addEventListener("appinstalled", () => {
deferredPrompt = null;
installed = true;
notify();
});
}
function isStandalone() {
if (typeof window === "undefined") return false;
return (
installed ||
window.matchMedia("(display-mode: standalone)").matches ||
window.navigator.standalone === true
);
}
function isIos() {
if (typeof navigator === "undefined") return false;
const ua = navigator.userAgent || "";
const iPadOs = ua.includes("Macintosh") && navigator.maxTouchPoints > 1;
return /iphone|ipad|ipod/i.test(ua) || iPadOs;
}
export function useInstallPrompt() {
const [, force] = useState(0);
useEffect(() => {
const listener = () => force((value) => value + 1);
listeners.add(listener);
return () => listeners.delete(listener);
}, []);
const install = useCallback(async () => {
if (!deferredPrompt) return null;
deferredPrompt.prompt();
const choice = await deferredPrompt.userChoice;
deferredPrompt = null;
notify();
return choice.outcome;
}, []);
const standalone = isStandalone();
return {
canPrompt: !standalone && Boolean(deferredPrompt),
// iOS Safari has no install prompt API - show manual steps instead.
showIosSteps: !standalone && !deferredPrompt && isIos(),
standalone,
install
};
}
