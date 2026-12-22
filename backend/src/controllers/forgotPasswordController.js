const crypto = require("node:crypto");
const config = require("../config");
const {
  sendBrevoEmail,
  buildPasswordResetEmailTemplate,
} = require("../services/brevoService");
const { ADMIN_ROLES } = require("../constants/roles");

const SENT_MESSAGE = "Password reset instructions have been sent to this email address.";
const NOT_REGISTERED_MESSAGE = "No admin or employee account is registered with this email address.";
const DISABLED_MESSAGE = "This account is disabled. Ask an administrator to enable it.";

function createForgotPasswordController({ User }) {
  return async function forgotPasswordController(req, res) {
    const email = String(req.body?.email || "").trim().toLowerCase();
    if (!email || email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) {
      return res.status(400).json({ error: "Enter a valid email address." });
    }

    try {
      const user = await User.findOne({ email, role: { $in: ADMIN_ROLES } });

      // Say so when the email has no staff account (requested by the store
      // owner); the route's rate limit bounds how many emails can be tried.
      if (!user) {
        return res.status(404).json({ error: NOT_REGISTERED_MESSAGE, notRegistered: true });
      }
      if (!user.isActive) {
        return res.status(403).json({ error: DISABLED_MESSAGE });
      }

      const rawToken = crypto.randomBytes(32).toString("hex");
      const tokenHash = crypto.createHash("sha256").update(rawToken).digest("hex");
      const expiresAt = new Date(Date.now() + 30 * 60 * 1000);

      user.passwordResetTokenHash = tokenHash;
      user.passwordResetExpiresAt = expiresAt;
      await user.save();

      const resetUrl = new URL("/reset-password", config.publicWebOrigin);
      resetUrl.searchParams.set("token", rawToken);
      resetUrl.searchParams.set("email", email);
      const subject = "Reset your Health with Herbal admin password";
      const textContent = `A password reset was requested for your admin account. Open this link within 30 minutes to continue: ${resetUrl.toString()}\n\nIf you did not request this, you can ignore this email.`;
      const htmlContent = buildPasswordResetEmailTemplate({
        resetUrl: resetUrl.toString(),
      });

      await sendBrevoEmail({
        toEmail: email,
        toName: user.name,
        subject,
        textContent,
        htmlContent,
      });

      return res.status(200).json({ success: true, message: SENT_MESSAGE });
    } catch (error) {
      console.error("Admin forgot-password request failed:", error.message);
      return res.status(500).json({ error: "Could not send password reset instructions right now. Please try again." });
    }
  };
}

module.exports = createForgotPasswordController;
