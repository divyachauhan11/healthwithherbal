/**
 * Create the first admin account on a new database (or reset a lost one).
 *
 *   npm run admin:create
 *
 * Reads ADMIN_EMAIL and ADMIN_PASSWORD from the environment / backend/.env.
 * - No admin with that email: creates one with access to every portal page.
 * - Admin exists: leaves it alone, unless run with `--reset-password`, which
 *   sets its password to ADMIN_PASSWORD, re-enables it and signs out its
 *   existing sessions.
 * The password is stored hashed; ADMIN_PASSWORD can be removed from the
 * environment afterwards.
 */
const path = require("node:path");
require("dotenv").config({ path: path.resolve(__dirname, "../.env") });
const mongoose = require("mongoose");
const User = require("../src/models/User");
const { hashPassword } = require("../src/utils/crypto");
const { USER_ROLES } = require("../src/constants/roles");
const { ADMIN_PORTAL_PAGES } = require("../src/constants/pages");

async function createAdmin() {
  const email = (process.env.ADMIN_EMAIL || "").trim().toLowerCase();
  const password = process.env.ADMIN_PASSWORD || "";
  const resetPassword = process.argv.includes("--reset-password");

  if (!process.env.MONGODB_URI) throw new Error("MONGODB_URI is required in backend/.env");
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) throw new Error("ADMIN_EMAIL must be a valid email address.");
  if (password.length < 12) throw new Error("ADMIN_PASSWORD must be at least 12 characters.");

  await mongoose.connect(process.env.MONGODB_URI, { serverSelectionTimeoutMS: 10000 });
  const existing = await User.findOne({ email, role: USER_ROLES.ADMIN }).select("+passwordHash");

  if (!existing) {
    await User.create({
      name: "Administrator",
      email,
      role: USER_ROLES.ADMIN,
      isActive: true,
      pageAccess: [...ADMIN_PORTAL_PAGES],
      passwordHash: hashPassword(password),
    });
    console.log(`Created admin account ${email}. Sign in at /admin.`);
  } else if (resetPassword) {
    existing.passwordHash = hashPassword(password);
    existing.isActive = true;
    existing.pageAccess = [...ADMIN_PORTAL_PAGES];
    existing.authVersion = (Number(existing.authVersion) || 0) + 1;
    await existing.save();
    console.log(`Reset the password of admin account ${email}.`);
  } else {
    console.log(`Admin account ${email} already exists; nothing changed. Use --reset-password to set a new password.`);
  }
  await mongoose.disconnect();
}

createAdmin().catch(async (error) => {
  console.error("Could not create the admin account:", error.message);
  await mongoose.disconnect().catch(() => {});
  process.exit(1);
});
