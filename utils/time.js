// Explicit hour12: true so times always show as 12-hour with AM/PM,
// regardless of the device's locale/region settings (some locales default
// toLocaleTimeString to 24-hour, which is why times were inconsistent
// across devices before this was explicit).
export function formatTime(date) {
return new Date(date).toLocaleTimeString([], {
hour: "numeric",
minute: "2-digit",
hour12: true
});
}
// "Today" / "Yesterday" / "Mon, 8 Nov" labels for chat day separators.
export function dayKey(date) {
const d = new Date(date);
return `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`;
}
export function formatDayLabel(date) {
const d = new Date(date);
const now = new Date();
const yesterday = new Date();
yesterday.setDate(now.getDate() - 1);
if (dayKey(d) === dayKey(now)) return "Today";
if (dayKey(d) === dayKey(yesterday)) return "Yesterday";
return d.toLocaleDateString([], {
weekday: "short",
day: "numeric",
month: "short",
year: d.getFullYear() === now.getFullYear() ? undefined : "numeric"
});
}
export function formatLastSeen(date) {
const parsed = new Date(date);
const day = parsed.toLocaleDateString([], { month: "short", day: "numeric" });
return `Last seen ${day} ${formatTime(parsed)}`;
}
