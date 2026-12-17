"use client";
// Full-page loading placeholders shown while the session is being verified.
// "chat" mirrors the real layout (list + conversation on desktop, just the
// list on phones) so the screen doesn't jump when the page appears.
function ChatShellSkeleton() {
return (
<div className="app-skeleton chat-shell-skeleton" aria-busy="true" aria-label="Loading">
<div className="app-skeleton-sidebar">
<div className="app-skeleton-sidebar-head">
<div className="skeleton skeleton-avatar" />
<div className="skeleton skeleton-line" style={{ width: "42%", height: 14 }} />
</div>
<div className="skeleton skeleton-line" style={{ height: 40, borderRadius: 12, margin: "4px 16px 12px" }} />
<div className="app-skeleton-tabs">
<div className="skeleton skeleton-line" style={{ width: "30%" }} />
<div className="skeleton skeleton-line" style={{ width: "30%" }} />
</div>
{Array.from({ length: 7 }).map((_, index) => (
<div key={index} className="skeleton-sidebar-item">
<div className="skeleton skeleton-avatar" />
<div className="skeleton-lines">
<div className="skeleton skeleton-line" style={{ width: `${48 + ((index * 13) % 30)}%` }} />
<div className="skeleton skeleton-line" style={{ width: `${70 + ((index * 7) % 25)}%` }} />
</div>
</div>
))}
</div>
<div className="app-skeleton-pane">
<div className="app-skeleton-pane-head">
<div className="skeleton skeleton-avatar" />
<div className="skeleton-lines">
<div className="skeleton skeleton-line" style={{ width: 140 }} />
<div className="skeleton skeleton-line" style={{ width: 90 }} />
</div>
</div>
<div className="app-skeleton-pane-body">
{[
[false, 200], [false, 120], [true, 170], [false, 240], [true, 110], [true, 190]
].map(([mine, width], index) => (
<div key={index} className={`skeleton-bubble-row ${mine ? "mine" : ""}`}>
<div className="skeleton skeleton-bubble" style={{ width }} />
</div>
))}
</div>
<div className="app-skeleton-composer">
<div className="skeleton skeleton-avatar" />
<div className="skeleton skeleton-line" style={{ flex: 1, height: 42, borderRadius: 21 }} />
<div className="skeleton skeleton-avatar" />
</div>
</div>
</div>
);
}
function CardSkeleton() {
return (
<div className="app-skeleton card-skeleton" aria-busy="true" aria-label="Loading">
<div className="profile-card" style={{ width: "100%" }}>
<div className="skeleton skeleton-line" style={{ width: 90, marginBottom: 18 }} />
<div className="skeleton skeleton-line" style={{ width: "55%", height: 22, marginBottom: 22 }} />
<div style={{ display: "flex", alignItems: "center", gap: 14, marginBottom: 24 }}>
<div className="skeleton skeleton-avatar" style={{ width: 72, height: 72 }} />
<div className="skeleton skeleton-line" style={{ width: 120, height: 34, borderRadius: 10 }} />
</div>
{Array.from({ length: 4 }).map((_, index) => (
<div key={index} style={{ marginBottom: 16 }}>
<div className="skeleton skeleton-line" style={{ width: 80, marginBottom: 8 }} />
<div className="skeleton skeleton-line" style={{ height: 42, borderRadius: 10 }} />
</div>
))}
</div>
</div>
);
}
export default function PageSkeleton({ variant = "card" }) {
return variant === "chat" ? <ChatShellSkeleton /> : <CardSkeleton />;
}
