"use client";
import { useState } from "react";
import { IconEye, IconEyeOff } from "./Icons";
// Password field with a show/hide toggle. Accepts any normal <input> props.
export default function PasswordInput(props) {
const [visible, setVisible] = useState(false);
return (
<div className="password-wrap">
<input {...props} type={visible ? "text" : "password"} />
<button
type="button"
className="password-toggle"
onClick={() => setVisible((value) => !value)}
aria-label={visible ? "Hide password" : "Show password"}
aria-pressed={visible}
title={visible ? "Hide password" : "Show password"}
>
{visible ? <IconEyeOff size={18} /> : <IconEye size={18} />}
</button>
</div>
);
}
