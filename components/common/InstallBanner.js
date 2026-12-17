"use client";
import { useEffect, useState } from "react";
import { useInstallPrompt } from "../../hooks/useInstallPrompt";
import { IconClose } from "./Icons";
const DISMISS_KEY = "chatapp_install_dismissed";
const SNOOZE_MS = 7 * 24 * 60 * 60 * 1000;
// "Install app" card shown in the chat list until installed or dismissed
// (dismissal lasts a week).
export default function InstallBanner() {
const { canPrompt, showIosSteps, install } = useInstallPrompt();
const [dismissed, setDismissed] = useState(true);
const [showSteps, setShowSteps] = useState(false);
useEffect(() => {
try {
const at = Number(window.localStorage.getItem(DISMISS_KEY) || 0);
setDismissed(Boolean(at) && Date.now() - at < SNOOZE_MS);
} catch {
setDismissed(false);
}
}, []);
if (dismissed || (!canPrompt && !showIosSteps)) return null;
function dismiss() {
try {
window.localStorage.setItem(DISMISS_KEY, String(Date.now()));
} catch {}
setDismissed(true);
}
return (
<div className="install-banner" role="region" aria-label="Install app">
<img src="/icons/icon-192.png" alt="" width="40" height="40" />
<div className="install-banner-text">
<strong>Install Baat-Chit</strong>
<span>
{showSteps
? "Tap the Share button, then \"Add to Home Screen\"."
: "Faster, full-screen, with notifications."}
</span>
</div>
<button
type="button"
className="btn btn-primary install-banner-btn"
onClick={() => (canPrompt ? install() : setShowSteps((value) => !value))}
>
{canPrompt ? "Install" : "How?"}
</button>
<button type="button" className="install-banner-close" onClick={dismiss} aria-label="Dismiss">
<IconClose size={16} />
</button>
</div>
);
}
