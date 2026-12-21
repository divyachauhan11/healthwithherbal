const { hashPassword } = require("../utils/crypto");
const { USER_ROLES, ADMIN_ROLES } = require("../constants/roles");
const { validate } = require("../middleware/validate");
const { validateObjectId } = require("../middleware/validateObjectId");

/**
 * Staff accounts decide who can do what in the portal, so only the `admin`
 * role may create, change or delete them. An employee who has the Users page
 * can view the list but could otherwise grant themselves every permission.
 */
function requireAdminRole(req, res, next) {
  if (req.admin?.role !== USER_ROLES.ADMIN) {
    return res.status(403).json({ error: "Only administrators can manage staff accounts." });
  }
  return next();
}

/** Whether `user` is the only active account with the `admin` role. */
async function isLastActiveAdmin(User, user) {
  if (user.role !== USER_ROLES.ADMIN || !user.isActive) return false;
  const others = await User.countDocuments({
    _id: { $ne: user._id },
    role: USER_ROLES.ADMIN,
    isActive: true,
  });
  return others === 0;
}

function registerAdminStaffRoutes({
  router,
  asyncHandler,
  User,
  staffUserSchema,
  staffUserUpdateSchema,
  invalid,
}) {
  router.get(
    "/users",
    asyncHandler(async (_req, res) =>
      res.json({
        items: await User.find({ role: { $in: ADMIN_ROLES } })
          .sort({ createdAt: -1 })
          .limit(500)
          .lean(),
      }),
    ),
  );

  router.post(
    "/users",
    requireAdminRole,
    validate(staffUserSchema, { onInvalid: invalid }),
    asyncHandler(async (req, res) => {
      const data = req.validatedBody;
      const normalizedEmail = data.email.toLowerCase();
      const existingAccount = await User.exists({
        email: normalizedEmail,
        role: { $in: ADMIN_ROLES },
      });
      if (existingAccount) {
        return res.status(409).json({
          error: "This email address is already registered to an account. Use a different email address.",
        });
      }
      const item = await User.create({
        name: data.name,
        email: normalizedEmail,
        role: data.role,
        isActive: data.isActive,
        pageAccess: data.pageAccess,
        passwordHash: hashPassword(data.password),
      });
      const safeItem = item.toObject();
      delete safeItem.passwordHash;
      res.status(201).json({ item: safeItem });
    }),
  );

  router.put(
    "/users/:id",
    requireAdminRole,
    validateObjectId("id", { message: "Invalid user ID." }),
    validate(staffUserUpdateSchema, { onInvalid: invalid }),
    asyncHandler(async (req, res) => {
      const data = req.validatedBody;
      const item = await User.findOne({ _id: req.params.id, role: { $in: ADMIN_ROLES } }).select("+passwordHash");
      if (!item) return res.status(404).json({ error: "User not found." });
      const losesAdminAccess = data.role !== USER_ROLES.ADMIN || !data.isActive;
      if (losesAdminAccess && (await isLastActiveAdmin(User, item))) {
        return res.status(400).json({
          error: "The last active admin account cannot be disabled or changed to another role.",
        });
      }
      const currentAccess = [...(item.pageAccess || [])].sort();
      const nextAccess = [...data.pageAccess].sort();
      const pageAccessChanged = currentAccess.length !== nextAccess.length ||
        currentAccess.some((page, index) => page !== nextAccess[index]);
      const invalidatesSessions =
        item.isActive !== data.isActive ||
        item.role !== data.role ||
        item.email.toLowerCase() !== data.email.toLowerCase() ||
        pageAccessChanged ||
        Boolean(data.password);

      item.name = data.name;
      item.email = data.email.toLowerCase();
      item.role = data.role;
      item.isActive = data.isActive;
      item.pageAccess = data.pageAccess;
      if (data.password) item.passwordHash = hashPassword(data.password);
      if (invalidatesSessions) item.authVersion = (Number(item.authVersion) || 0) + 1;
      await item.save();
      const safeItem = item.toObject();
      delete safeItem.passwordHash;
      res.json({ item: safeItem });
    }),
  );

  router.delete(
    "/users/:id",
    requireAdminRole,
    validateObjectId("id", { message: "Invalid user ID." }),
    asyncHandler(async (req, res) => {
      const item = await User.findOne({ _id: req.params.id, role: { $in: ADMIN_ROLES } });
      if (!item) return res.status(404).json({ error: "User not found." });
      if (item.email.toLowerCase() === req.admin.email.toLowerCase()) {
        return res.status(400).json({ error: "You cannot delete the account you are currently signed in with." });
      }
      if (await isLastActiveAdmin(User, item)) {
        return res.status(400).json({ error: "The last active admin account cannot be deleted." });
      }
      await item.deleteOne();
      res.json({ success: true });
    }),
  );

}

module.exports = registerAdminStaffRoutes;
