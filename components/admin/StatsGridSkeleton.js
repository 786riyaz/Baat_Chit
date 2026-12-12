"use client";
export default function StatsGridSkeleton() {
return (
<div aria-hidden="true" className="stats-grid">
{Array.from({ length: 7 }).map((_, index) => (
<div key={index} className="stat-card">
<div className="skeleton skeleton-line" style={{ width: "40%", height: 22, marginBottom: 8 }} />
<div className="skeleton skeleton-line" style={{ width: "70%" }} />
</div>
))}
</div>
);
}
