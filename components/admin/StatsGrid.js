"use client";
const LABELS = {
totalUsers: "Total users",
pendingUsers: "Pending approval",
approvedUsers: "Approved",
trialExhaustedUsers: "Trial exhausted",
totalGroups: "Groups",
totalMessages: "Active messages",
archivedMessages: "Archived messages"
};
export default function StatsGrid({ stats }) {
return (
<div className="stats-grid">
{Object.entries(LABELS).map(([key, label]) => (
<div key={key} className="stat-card">
<div className="stat-value">{stats[key] ?? "-"}</div>
<div className="stat-label">{label}</div>
</div>
))}
</div>
);
}
