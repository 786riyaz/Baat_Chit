"use client";
import Avatar from "../common/Avatar";
const STATUS_COLORS = {
pending: "pending",
approved: "approved",
rejected: "restricted",
suspended: "restricted"
};
export default function UsersTable({ users, onApprove, onSuspend, onReject, onRevoke }) {
if (users.length === 0) {
return <div className="sidebar-empty" style={{ color: "var(--text-muted)" }}>No users found.</div>;
}
return (
<div className="user-list">
{users.map((targetUser) => (
<div key={targetUser._id} className="user-row">
<div className="user-row-main">
<Avatar name={targetUser.name} photo={targetUser.profilePhoto} />
<div className="user-row-info">
<div className="user-row-name">{targetUser.name}</div>
<div className="user-row-meta">
{targetUser.email} - {targetUser.phone}
</div>
<div className="user-row-meta">
Trial: {targetUser.trialMessageCount}/{targetUser.trialMessageLimit}
</div>
</div>
</div>
<div className="user-row-side">
{targetUser.role === "admin" ? (
<span className="trial-pill approved">Admin</span>
) : (
<span className={`trial-pill ${STATUS_COLORS[targetUser.approvalStatus] || "pending"}`}>
{targetUser.approvalStatus}
</span>
)}
{targetUser.role !== "admin" && (
<div className="user-row-actions">
{targetUser.approvalStatus !== "approved" && (
<button className="btn btn-secondary" onClick={() => onApprove(targetUser._id)}>Approve</button>
)}
{targetUser.approvalStatus !== "suspended" && (
<button className="btn btn-secondary" onClick={() => onSuspend(targetUser._id)}>Suspend</button>
)}
{targetUser.approvalStatus !== "rejected" && (
<button className="btn btn-secondary" onClick={() => onReject(targetUser._id)}>Reject</button>
)}
{targetUser.approvalStatus !== "pending" && (
<button className="btn btn-secondary" onClick={() => onRevoke(targetUser._id)}>Revoke</button>
)}
</div>
)}
</div>
</div>
))}
</div>
);
}
