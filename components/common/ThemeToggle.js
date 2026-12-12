"use client";
import { useTheme } from "../../hooks/useTheme";
import { IconMoon, IconSun } from "./Icons";
export default function ThemeToggle({ className }) {
const { theme, toggleTheme } = useTheme();
return (
<button
type="button"
className={className || "icon-btn"}
onClick={toggleTheme}
title={theme === "dark" ? "Switch to light theme" : "Switch to dark theme"}
aria-label="Toggle theme"
>
{theme === "dark" ? <IconSun size={18} /> : <IconMoon size={18} />}
</button>
);
}
