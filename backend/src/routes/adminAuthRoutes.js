const {
  createAdminToken,
  requireAdmin,
} = require("../middleware/adminAuth");
const { safeEqual, verifyPassword } = require("../utils/crypto");
const { USER_ROLES, ADMIN_ROLES } = require("../constants/roles");
const { validate } = require("../middleware/validate");
const { requirePageAccess } = require("../middleware/adminPageAccess");
const createForgotPasswordController = require("../controllers/forgotPasswordController");
const createResetPasswordController = require("../controllers/resetPasswordController");
const { rateLimit } = require("express-rate-limit");

// The sign-in and password-reset forms say when an email has no staff
// account (requested by the store owner, so staff see what to correct). The
// limiters below are what keep the forms from being used to try many emails
// or passwords.
const NOT_REGISTERED_MESSAGE = "No admin or employee account is registered with this email address.";
const WRONG_PASSWORD_MESSAGE = "The password is incorrect. Try again or use “Forgot password”.";

// Failed sign-ins per IP. Successful ones do not count, so a busy office
// behind one address is not locked out.
const loginLimit = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 10,
  skipSuccessfulRequests: true,
  standardHeaders: "draft-7",
  legacyHeaders: false,
  message: { error: "Too many sign-in attempts. Please try again in 15 minutes." },
});
const passwordResetLimit = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 5,
  standardHeaders: "draft-7",
  legacyHeaders: false,
  message: { error: "Too many password reset requests. Please try again in 15 minutes." },
});

function registerAdminAuthRoutes({
  router,
  asyncHandler,
  loginSchema,
  adminPortalPages,
  invalid,
  User,
}) {
  router.post(
    "/auth/forgot-password",
    passwordResetLimit,
    asyncHandler(createForgotPasswordController({ User })),
  );
  router.post(
    "/auth/reset-password",
    passwordResetLimit,
    asyncHandler(createResetPasswordController({ User })),
  );

  router.post(
    "/auth/login",
    loginLimit,
    validate(loginSchema, { onInvalid: invalid }),
    asyncHandler(async (req, res) => {
      const data = req.validatedBody;

      const config = require("../config");
      const email = config.adminEmail;
      const password = config.adminPassword;
      const secret = config.adminSessionSecret;
      if (secret.length < 32) {
        return res.status(503).json({
          error:
            "Set an ADMIN_SESSION_SECRET of at least 32 characters in the backend environment first.",
        });
      }

      const isConfiguredAdmin = Boolean(
        email &&
          password &&
          safeEqual(data.email.toLowerCase(), email.toLowerCase()) &&
          safeEqual(data.password, password),
      );
      if (isConfiguredAdmin) {
        const rootAdmin = await User.findOne({
          email: email.toLowerCase(),
          role: USER_ROLES.ADMIN,
        }).select("+passwordHash name email avatarUrl role isActive pageAccess authVersion");
        if (!rootAdmin || !rootAdmin.isActive) {
          return res.status(401).json({
            error: "The configured admin account is missing or disabled. Ask another administrator to restore access.",
          });
        }

        const [rootScheme, rootSalt, rootHash] = (rootAdmin.passwordHash || "").split("$");
        const hasDatabasePassword = rootScheme === "scrypt" && rootSalt && /^[a-f0-9]{128}$/i.test(rootHash || "");
        if (!hasDatabasePassword) {
          const currentRootPageAccess = rootAdmin.pageAccess || [];
          const rootPageAccess = adminPortalPages;
          if (
            currentRootPageAccess.length !== rootPageAccess.length ||
            rootPageAccess.some((page) => !currentRootPageAccess.includes(page))
          ) {
            rootAdmin.pageAccess = rootPageAccess;
            rootAdmin.authVersion = (Number(rootAdmin.authVersion) || 0) + 1;
            await rootAdmin.save();
          }

          return res.json({
            token: createAdminToken(email.toLowerCase(), secret, {
              role: rootAdmin.role,
              name: rootAdmin.name,
              pageAccess: rootPageAccess,
              userId: String(rootAdmin._id),
              authVersion: Number(rootAdmin.authVersion) || 0,
            }),
            user: {
              _id: rootAdmin._id,
              name: rootAdmin.name,
              email: rootAdmin.email,
              avatarUrl: rootAdmin.avatarUrl || "",
              role: rootAdmin.role,
              pageAccess: rootPageAccess,
            },
          });
        }
      }

      const staff = await User.findOne({
        email: data.email.toLowerCase(),
        role: { $in: ADMIN_ROLES },
      }).select("+passwordHash");
      if (!staff) {
        return res.status(404).json({ error: NOT_REGISTERED_MESSAGE, notRegistered: true });
      }
      if (!(await verifyPassword(data.password, staff.passwordHash))) {
        return res.status(401).json({ error: WRONG_PASSWORD_MESSAGE });
      }
      if (!staff.isActive) {
        return res.status(401).json({ error: "This admin account is disabled." });
      }

      const claims = {
        role: staff.role,
        pageAccess: staff.pageAccess || [],
        userId: String(staff._id),
        authVersion: Number(staff.authVersion) || 0,
        name: staff.name,
      };
      res.json({
        token: createAdminToken(staff.email, secret, claims),
        user: {
          _id: staff._id,
          name: staff.name,
          email: staff.email,
          avatarUrl: staff.avatarUrl || "",
          role: staff.role,
          pageAccess: claims.pageAccess,
        },
      });
    }),
  );

  router.get(
    "/auth/session",
    requireAdmin,
    asyncHandler(async (req, res) => {
      const staff = await User.findById(req.admin.userId)
        .select("name email avatarUrl role isActive pageAccess authVersion")
        .lean();
      if (!staff || !staff.isActive || !ADMIN_ROLES.includes(staff.role)) {
        return res.status(401).json({
          error: "This admin account is no longer active. Please sign in again.",
        });
      }

      const pageAccess = staff.pageAccess || [];
      res.json({
        user: {
          _id: staff._id,
          name: staff.name,
          email: staff.email,
          avatarUrl: staff.avatarUrl || "",
          role: staff.role,
          pageAccess,
        },
      });
    }),
  );

  router.use(requireAdmin, requirePageAccess);
}

module.exports = registerAdminAuthRoutes;
