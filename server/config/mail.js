const nodemailer = require("nodemailer");
let cachedTransporter = null;
function isSmtpConfigured() {
return Boolean(
process.env.SMTP_HOST &&
process.env.SMTP_PORT &&
process.env.SMTP_USER &&
process.env.SMTP_PASS
);
}
// Render's free instances block outbound SMTP, so mail goes through Brevo's
// HTTPS API whenever BREVO_API_KEY is set. Otherwise the SMTP settings are
// used exactly as before (fine locally).
function getMailProvider() {
const forced = String(process.env.EMAIL_PROVIDER || "").toLowerCase();
if (forced === "brevo" || forced === "smtp") return forced;
return process.env.BREVO_API_KEY ? "brevo" : "smtp";
}
function isMailConfigured() {
if (getMailProvider() === "brevo") return Boolean(process.env.BREVO_API_KEY && process.env.EMAIL_FROM);
return isSmtpConfigured();
}
function getTransporter() {
if (!isSmtpConfigured()) {
throw new Error(
"SMTP is not configured. Set SMTP_HOST, SMTP_PORT, SMTP_USER and SMTP_PASS."
);
}
if (cachedTransporter) return cachedTransporter;
cachedTransporter = nodemailer.createTransport({
host: process.env.SMTP_HOST,
port: Number(process.env.SMTP_PORT),
// true for port 465 (implicit TLS), false for 587/25 (STARTTLS)
secure: String(process.env.SMTP_SECURE || "false").toLowerCase() === "true",
// Fail fast instead of hanging when the host blocks SMTP.
connectionTimeout: 10000,
greetingTimeout: 10000,
socketTimeout: 15000,
auth: {
user: process.env.SMTP_USER,
pass: process.env.SMTP_PASS
}
});
return cachedTransporter;
}
module.exports = { getTransporter, isMailConfigured, getMailProvider };
