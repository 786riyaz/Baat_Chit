const { getTransporter, getMailProvider, isMailConfigured } = require("../config/mail");
function parseFrom(from) {
const match = String(from || "").match(/^\s*(?:"?([^"<]*)"?\s*)?<([^>]+)>\s*$/);
return match ? { name: (match[1] || "").trim(), email: match[2].trim() } : { name: "", email: String(from || "").trim() };
}
async function brevoRequest(path, method, body) {
const controller = new AbortController();
const timer = setTimeout(() => controller.abort(), 15000);
try {
const response = await fetch(`https://api.brevo.com/v3${path}`, {
method,
headers: { "api-key": process.env.BREVO_API_KEY, "Content-Type": "application/json", Accept: "application/json" },
body: body ? JSON.stringify(body) : undefined,
signal: controller.signal
});
if (!response.ok) {
let detail = "";
try {
detail = (await response.json()).message || "";
} catch {}
const error = new Error(`Brevo ${response.status}${detail ? `: ${detail}` : ""}`);
error.status = response.status;
throw error;
}
return response;
} finally {
clearTimeout(timer);
}
}
async function sendViaBrevo({ from, to, subject, text, html }) {
const sender = parseFrom(from);
await brevoRequest("/smtp/email", "POST", {
sender: { name: sender.name || "Baat-Chit", email: sender.email },
to: [{ email: to }],
subject,
textContent: text,
htmlContent: html
});
}
// Used once at startup so the logs say right away whether mail can work.
async function verifyMailSetup() {
if (getMailProvider() === "brevo") {
try {
await brevoRequest("/account", "GET");
return "Brevo API key accepted";
} catch (error) {
// A key limited to sending e-mail is refused on /account (403) but sends
// fine - only 401 means the key itself is wrong.
if (error.status === 403) return "Brevo API key active (restricted to sending) - OK";
throw error;
}
}
await getTransporter().verify();
return "SMTP connection OK";
}
// Adds a plain-language hint when the SMTP connection can't even be opened.
function explainMailError(error) {
if (/ETIMEDOUT|ECONNREFUSED|ECONNECTION|timeout/i.test(`${error.code} ${error.message}`)) {
error.message += " (could not reach the SMTP server - the hosting platform may be blocking outbound SMTP ports 25/465/587)";
}
return error;
}
function escapeHtml(value) {
return String(value || "").replace(/[&<>"']/g, (char) => (
{ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[char]
));
}
async function sendPasswordResetEmail({ to, name, resetUrl, expiryMinutes }) {
const transporter = getMailProvider() === "brevo" ? null : getTransporter();
const from = process.env.EMAIL_FROM || process.env.SMTP_USER;
const safeName = escapeHtml(name || "there");
const text = [
`Hi ${name || "there"},`,
"",
"We received a request to reset your password.",
`This link is valid for ${expiryMinutes} minutes:`,
resetUrl,
"",
"If you did not request this, you can safely ignore this email - your password will not be changed."
].join("\n");
const html = `
<p>Hi ${safeName},</p>
<p>We received a request to reset your password. This link is valid for ${expiryMinutes} minutes:</p>
<p><a href="${resetUrl}">${resetUrl}</a></p>
<p>If you did not request this, you can safely ignore this email - your password will not be changed.</p>
`.trim();
try {
if (getMailProvider() === "brevo") {
return await sendViaBrevo({ from, to, subject: "Reset your password", text, html });
}
return await transporter.sendMail({
from,
to,
subject: "Reset your password",
text,
html
});
} catch (error) {
throw explainMailError(error);
}
}
module.exports = { sendPasswordResetEmail, verifyMailSetup };
