const express = require("express");
const crypto = require("crypto");
const User = require("../models/User");
const Otp = require("../models/Otp");
const config = require("../config");
const { fetchExternal, readJsonResponse } = require("../utils/http");
const brevoService = require("../services/brevoService");
const { createUserToken } = require("../middleware/userSession");
const { USER_ROLES } = require("../constants/roles");
const storeMarket = require("../services/storeMarket");
const { safeEqual } = require("../utils/crypto");
const { AppError } = require("../utils/appError");
const { rateLimit } = require("express-rate-limit");

const router = express.Router();

/** Issuer values Google uses in ID tokens. */
const GOOGLE_ISSUERS = ["https://accounts.google.com", "accounts.google.com"];

/** One-time codes: lifetime, wrong guesses allowed, and pause between sends. */
const OTP_TTL_MINUTES = 10;
const OTP_MAX_ATTEMPTS = 5;
const OTP_RESEND_COOLDOWN_MS = 30 * 1000;

const limiter = (limit, message) =>
  rateLimit({
    windowMs: 15 * 60 * 1000,
    limit,
    standardHeaders: "draft-7",
    legacyHeaders: false,
    message: { error: message },
  });
/** Per-IP limits; the per-email limits are enforced on the OTP records. */
const otpRequestLimit = limiter(10, "Too many verification codes were requested. Please try again in a few minutes.");
const otpVerifyLimit = limiter(30, "Too many verification attempts. Please try again in a few minutes.");
const socialLoginLimit = limiter(30, "Too many sign-in attempts. Please try again in a few minutes.");

/** How this store describes an acceptable phone number in error messages. */
const PHONE_HINT = storeMarket.IS_INTERNATIONAL
  ? "a valid phone number including the country code"
  : "a valid 10-digit mobile number";

/** A trimmed string from untrusted input; anything that is not a string becomes "". */
const textInput = (value, maxLength = 254) =>
  typeof value === "string" ? value.trim().slice(0, maxLength) : "";

/** Filter matching a customer by the stored forms of a 10-digit phone number. */
const customerPhoneFilter = (cleanPhone) => ({
  role: USER_ROLES.CUSTOMER,
  $or: [
    { phone: cleanPhone },
    { phone: `+91${cleanPhone}` },
    { phone: new RegExp(`${cleanPhone}$`) },
  ],
});

/**
 * Create and email a one-time code, replacing any earlier code for the same
 * email and purpose.
 * @param {{email: string, phone?: string, name?: string, purpose: "login"|"signup"}} options
 * @returns {Promise<string>} The code (only ever returned to clients outside production).
 * @throws {AppError} 429 while the previous code is still within the resend
 *   cooldown, 503 when no email service is configured in production.
 */
async function issueOtp({ email, phone = "", name, purpose }) {
  if (config.isProduction && !brevoService.isBrevoConfigured()) {
    throw new AppError("Verification codes cannot be sent right now. Please try again later.", 503);
  }
  const recentlySent = await Otp.exists({
    email,
    purpose,
    createdAt: { $gt: new Date(Date.now() - OTP_RESEND_COOLDOWN_MS) },
  });
  if (recentlySent) {
    throw new AppError("A verification code was just sent. Please wait a moment before requesting another.", 429);
  }

  const otp = generateOtp();
  await Otp.deleteMany({ email, purpose });
  await Otp.create({
    email,
    phone,
    otp,
    purpose,
    expiresAt: new Date(Date.now() + OTP_TTL_MINUTES * 60 * 1000),
  });
  await brevoService.sendOtpEmail({ email, name, otp, purpose });
  return otp;
}

/**
 * Check a submitted one-time code. Each call uses up one attempt before the
 * code is compared, in a single atomic update, so parallel guesses cannot
 * exceed {@link OTP_MAX_ATTEMPTS}.
 * @param {{email: string, purpose: "login"|"signup", otp: string}} options
 * @returns {Promise<{record: object}|{error: string}>} The matching record
 *   (delete it once the sign-in or signup has gone through) or the message to show.
 */
async function checkOtp({ email, purpose, otp }) {
  const active = { email, purpose, expiresAt: { $gt: new Date() } };
  const record = await Otp.findOneAndUpdate(
    { ...active, attempts: { $lt: OTP_MAX_ATTEMPTS } },
    { $inc: { attempts: 1 } },
    { returnDocument: "after" },
  );
  if (!record) {
    const exhausted = await Otp.findOneAndDelete(active);
    return {
      error: exhausted
        ? "Too many incorrect attempts. Please request a new code."
        : "Verification code has expired or was not requested. Please request a new code.",
    };
  }
  if (!safeEqual(record.otp, otp)) {
    const remaining = OTP_MAX_ATTEMPTS - record.attempts;
    return {
      error: `Incorrect verification code.${remaining > 0 ? ` (${remaining} attempts remaining)` : " Please request a new code."}`,
    };
  }
  return { record };
}

/** Send an error raised while handling an auth request, without leaking internals. */
function sendAuthError(res, error, context, fallbackMessage) {
  if (error instanceof AppError) {
    return res.status(error.statusCode).json({ error: error.message });
  }
  console.error(`Error in ${context}:`, error);
  return res.status(500).json({ error: fallbackMessage });
}

function maskEmail(email) {
  if (!email || !email.includes("@")) return email || "";
  const [local, domain] = email.split("@");
  if (local.length <= 2) {
    return `${local.charAt(0)}***@${domain}`;
  }
  return `${local.charAt(0)}***${local.charAt(local.length - 1)}@${domain}`;
}

function generateOtp() {
  return crypto.randomInt(100000, 1000000).toString();
}

// -----------------------------------------------------------------------------
// 1. LOGIN: Request OTP (Sends OTP to user's verified email via Brevo)
// STRICT RULE: Do not allow login / OTP if user is not in database!
// -----------------------------------------------------------------------------
router.post("/login/request-otp", otpRequestLimit, async (req, res) => {
  try {
    const { identifier, phone, email } = req.body || {};
    const rawInput = textInput(identifier) || textInput(email) || textInput(phone);

    if (!rawInput) {
      return res.status(400).json({
        error: "Please enter your registered email address or mobile number.",
      });
    }

    let user = null;
    const isEmailInput = rawInput.includes("@");

    if (isEmailInput) {
      const cleanEmail = rawInput.toLowerCase();
      user = await User.findOne({ email: cleanEmail, role: USER_ROLES.CUSTOMER });
      if (!user) {
        return res.status(404).json({
          notRegistered: true,
          error:
            "No account found with this email address. Please create an account first.",
        });
      }
    } else {
      const cleanPhone = storeMarket.normalizeStorePhone(rawInput);
      if (!storeMarket.isValidStorePhone(cleanPhone)) {
        return res.status(400).json({
          error: `Please enter ${PHONE_HINT} or email address.`,
        });
      }

      user = await User.findOne(customerPhoneFilter(cleanPhone));

      if (!user) {
        return res.status(404).json({
          notRegistered: true,
          error:
            "No account found with this mobile number. Please create an account first.",
        });
      }
    }

    if (!user.isActive) {
      return res.status(403).json({
        error: "Your account has been deactivated. Please contact customer support.",
      });
    }

    if (!user.email) {
      return res.status(400).json({
        error: "No email address linked to this account for OTP verification.",
      });
    }

    const otpCode = await issueOtp({
      email: user.email.toLowerCase(),
      phone: user.phone || "",
      name: user.name,
      purpose: "login",
    });

    const masked = maskEmail(user.email);
    return res.json({
      success: true,
      message: `OTP sent successfully to registered email (${masked}).`,
      // Looking an account up by phone must not reveal its full email.
      maskedEmail: masked,
      // Without an email service (development only) the code is returned so
      // sign-in can still be tested.
      devOtp: !config.isProduction && !brevoService.isBrevoConfigured() ? otpCode : undefined,
    });
  } catch (error) {
    return sendAuthError(res, error, "login request-otp", "Could not send a verification code. Please try again.");
  }
});

// -----------------------------------------------------------------------------
// 2. LOGIN: Verify OTP
// -----------------------------------------------------------------------------
router.post("/login/verify-otp", otpVerifyLimit, async (req, res) => {
  try {
    const { identifier, phone, email, otp } = req.body || {};
    const rawInput = textInput(identifier) || textInput(email) || textInput(phone);
    const otpStr = textInput(typeof otp === "number" ? String(otp) : otp, 6);

    if (!rawInput) {
      return res.status(400).json({
        error: "Mobile number or email address is required.",
      });
    }

    if (!/^\d{6}$/.test(otpStr)) {
      return res.status(400).json({
        error: "Please enter a valid 6-digit verification code.",
      });
    }

    let user = null;
    if (rawInput.includes("@")) {
      user = await User.findOne({ email: rawInput.toLowerCase(), role: USER_ROLES.CUSTOMER });
    } else {
      const cleanPhone = storeMarket.normalizeStorePhone(rawInput);
      user = storeMarket.isValidStorePhone(cleanPhone) ? await User.findOne(customerPhoneFilter(cleanPhone)) : null;
    }

    if (!user) {
      return res.status(404).json({
        notRegistered: true,
        error: "No account found in database. Please sign up.",
      });
    }

    if (!user.isActive) {
      return res.status(403).json({
        error: "Your account has been deactivated. Please contact customer support.",
      });
    }

    const check = await checkOtp({ email: user.email.toLowerCase(), purpose: "login", otp: otpStr });
    if (check.error) return res.status(400).json({ error: check.error });
    await Otp.deleteOne({ _id: check.record._id });

    return res.json({
      success: true,
      token: createUserToken(user._id),
      user: {
        _id: user._id,
        name: user.name,
        email: user.email,
        phone: user.phone || "",
        role: user.role,
        isActive: user.isActive,
      },
    });
  } catch (error) {
    console.error("Error in login verify-otp:", error);
    return res.status(500).json({
      error: "Internal server error while verifying login OTP.",
    });
  }
});

// -----------------------------------------------------------------------------
// 3. SIGNUP: Request OTP (Checks uniqueness, creates OTP & sends via Brevo)
// -----------------------------------------------------------------------------
router.post("/signup/request-otp", otpRequestLimit, async (req, res) => {
  try {
    const { name, email, phone: rawPhone } = req.body || {};
    const cleanPhone = storeMarket.normalizeStorePhone(textInput(rawPhone, 20));
    const cleanEmail = textInput(email).toLowerCase();
    const cleanName = textInput(name, 100);

    if (!cleanName) {
      return res.status(400).json({ error: "Please enter your full name." });
    }

    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!cleanEmail || !emailRegex.test(cleanEmail)) {
      return res.status(400).json({
        error: "Please enter a valid email address.",
      });
    }

    if (!storeMarket.isValidStorePhone(cleanPhone)) {
      return res.status(400).json({
        error: `Please enter ${PHONE_HINT}.`,
      });
    }

    // Check if an account already exists in MongoDB with this phone or email
    const existingUser = await User.findOne({
      $or: [
        { email: cleanEmail, role: USER_ROLES.CUSTOMER },
        { phone: cleanPhone },
        { phone: `+91${cleanPhone}` },
        { phone: new RegExp(`${cleanPhone}$`) },
      ],
    });

    if (existingUser) {
      const matchField =
        existingUser.email === cleanEmail ? "email" : "mobile number";
      return res.status(409).json({
        error: `An account with this ${matchField} already exists. Please log in instead.`,
      });
    }

    const otpCode = await issueOtp({
      email: cleanEmail,
      phone: cleanPhone,
      name: cleanName,
      purpose: "signup",
    });

    const masked = maskEmail(cleanEmail);
    return res.json({
      success: true,
      message: `Verification code sent to ${masked}. Please check your inbox.`,
      email: cleanEmail,
      maskedEmail: masked,
      devOtp: !config.isProduction && !brevoService.isBrevoConfigured() ? otpCode : undefined,
    });
  } catch (error) {
    return sendAuthError(res, error, "signup request-otp", "Could not send a verification code. Please try again.");
  }
});

// -----------------------------------------------------------------------------
// 4. SIGNUP: Verify OTP and CREATE USER IN MONGODB DATABASE
// -----------------------------------------------------------------------------
router.post("/signup/verify-otp", otpVerifyLimit, async (req, res) => {
  try {
    const { name, email, phone: rawPhone, otp } = req.body || {};
    const cleanPhone = storeMarket.normalizeStorePhone(textInput(rawPhone, 20));
    const cleanEmail = textInput(email).toLowerCase();
    const cleanName = textInput(name, 100);
    const otpStr = textInput(typeof otp === "number" ? String(otp) : otp, 6);

    if (!cleanName || !cleanEmail || !storeMarket.isValidStorePhone(cleanPhone)) {
      return res.status(400).json({
        error: `Name, email, and ${PHONE_HINT} are required.`,
      });
    }

    if (!/^\d{6}$/.test(otpStr)) {
      return res.status(400).json({
        error: "Please enter a valid 6-digit verification code.",
      });
    }

    const check = await checkOtp({ email: cleanEmail, purpose: "signup", otp: otpStr });
    if (check.error) return res.status(400).json({ error: check.error });
    const otpRecord = check.record;
    // The code was issued for one phone number; it cannot register another.
    if (otpRecord.phone && otpRecord.phone !== cleanPhone) {
      return res.status(400).json({
        error: "This code was sent for a different mobile number. Please request a new code.",
      });
    }

    // Ensure email or phone was not created in the meantime
    const existingUser = await User.findOne({
      $or: [
        { email: cleanEmail, role: USER_ROLES.CUSTOMER },
        { phone: cleanPhone },
        { phone: `+91${cleanPhone}` },
        { phone: new RegExp(`${cleanPhone}$`) },
      ],
    });

    if (existingUser) {
      await Otp.deleteOne({ _id: otpRecord._id });
      return res.status(409).json({
        error:
          "An account with this email or mobile number already exists. Please log in.",
      });
    }

    // CREATE AND STORE USER IN DATABASE
    const newUser = await User.create({
      name: cleanName,
      email: cleanEmail,
      phone: cleanPhone,
      role: USER_ROLES.CUSTOMER,
      isActive: true,
      passwordHash: crypto.randomBytes(32).toString("hex"),
    });

    // Delete used OTP
    await Otp.deleteOne({ _id: otpRecord._id });

    // Send Welcome Email in background via Brevo (non-blocking)
    brevoService
      .sendWelcomeEmail({ email: cleanEmail, name: cleanName })
      .catch((err) => {
        console.error("Failed to send welcome email:", err.message);
      });

    return res.status(201).json({
      success: true,
      message: "Account created successfully in database!",
      token: createUserToken(newUser._id),
      user: {
        _id: newUser._id,
        name: newUser.name,
        email: newUser.email,
        phone: newUser.phone,
        role: newUser.role,
        isActive: newUser.isActive,
      },
    });
  } catch (error) {
    console.error("Error in signup verify-otp:", error);
    if (error.code === 11000) {
      return res.status(409).json({
        error:
          "An account with this email address already exists. Please log in.",
      });
    }
    return res.status(500).json({
      error: "Internal server error while creating user account.",
    });
  }
});

// -----------------------------------------------------------------------------
// 5. SOCIAL AUTH (Google / Apple)
// -----------------------------------------------------------------------------
router.post("/social", socialLoginLimit, async (req, res) => {
  try {
    const { provider } = req.body || {};
    const idToken = textInput(req.body?.idToken, 4096);
    if (provider !== "google" || !idToken || !config.googleClientId) {
      return res.status(400).json({ error: "Google sign-in is not configured or the credential is missing." });
    }

    const tokenResponse = await fetchExternal(
      `https://oauth2.googleapis.com/tokeninfo?id_token=${encodeURIComponent(idToken)}`,
      {},
      { serviceName: "Google token verification", timeoutMs: 10000 },
    );
    if (!tokenResponse.ok) return res.status(401).json({ error: "Google credential is invalid or expired. Please try again." });
    const claims = await readJsonResponse(tokenResponse, "Google token verification");
    // Google issues ID tokens with either issuer form, and tokeninfo reports
    // `email_verified` as the string "true".
    const issuerIsGoogle = GOOGLE_ISSUERS.includes(claims.iss);
    const emailVerified = claims.email_verified === true || claims.email_verified === "true";
    if (claims.aud !== config.googleClientId || !issuerIsGoogle || !emailVerified || !claims.email) {
      return res.status(401).json({ error: "Google account could not be verified." });
    }

    const cleanEmail = claims.email.toLowerCase();
    const cleanName = (claims.name || claims.given_name || "Google Customer").trim();

    let user = await User.findOne({ email: cleanEmail, role: USER_ROLES.CUSTOMER });

    if (user && !user.isActive) {
      return res.status(403).json({ error: "This account is unavailable. Please contact support." });
    }

    if (!user) {
      user = await User.create({
        name: cleanName,
        email: cleanEmail,
        role: USER_ROLES.CUSTOMER,
        isActive: true,
        passwordHash: crypto.randomBytes(32).toString("hex"),
      });

      // Welcome new social signups; a failed email must not fail the sign-in.
      brevoService
        .sendWelcomeEmail({ email: cleanEmail, name: cleanName })
        .catch((err) => console.error("Welcome email error:", err.message));
    }

    return res.json({
      success: true,
      token: createUserToken(user._id),
      user: {
        _id: user._id,
        name: user.name,
        email: user.email,
        phone: user.phone || "",
        role: user.role,
      },
    });
  } catch (error) {
    console.error("Error in social login:", error);
    return res.status(500).json({
      error: "Social sign-in failed. Please try again.",
    });
  }
});

module.exports = router;
