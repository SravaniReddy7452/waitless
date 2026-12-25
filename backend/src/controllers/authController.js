const User = require("../models/User");
const ApiError = require("../utils/apiError");
const asyncHandler = require("../utils/asyncHandler");
const { signToken } = require("../middleware/auth");
const {
  isValidEmail,
  isValidPhone,
  normalizeEmail,
  sanitizeString,
} = require("../utils/validators");

/**
 * POST /api/auth/register
 * Allows registering as "customer" (default) or "owner" only.
 */
const register = asyncHandler(async (req, res) => {
  const fullName = sanitizeString(req.body.fullName);
  const email = normalizeEmail(req.body.email);
  const phone = sanitizeString(req.body.phone);
  const password = typeof req.body.password === "string" ? req.body.password : "";
  const requestedRole = sanitizeString(req.body.role || "customer").toLowerCase();

  if (fullName.length < 2) {
    throw new ApiError(400, "Full name must be at least 2 characters.");
  }
  if (!isValidEmail(email)) {
    throw new ApiError(400, "Please provide a valid email address.");
  }
  if (!isValidPhone(phone)) {
    throw new ApiError(400, "Please provide a valid phone number.");
  }
  if (password.length < 8) {
    throw new ApiError(400, "Password must be at least 8 characters long.");
  }

  // Prevent privilege escalation during public signup
  const allowedSignupRoles = ["customer", "owner"];
  const role = allowedSignupRoles.includes(requestedRole) ? requestedRole : "customer";

  const existing = await User.findOne({ $or: [{ email }, { phone }] });
  if (existing) {
    throw new ApiError(409, "An account with that email or phone number already exists.");
  }

  const user = await User.create({
    fullName,
    email,
    phone,
    password,
    role,
  });

  const token = signToken(user);

  res.status(201).json({
    success: true,
    message: "Account created successfully.",
    token,
    user: user.toJSON(),
  });
});

/**
 * POST /api/auth/login
 * Accepts email or phone number + password.
 */
const login = asyncHandler(async (req, res) => {
  const identifier = sanitizeString(req.body.identifier || req.body.email || req.body.phone);
  const password = typeof req.body.password === "string" ? req.body.password : "";

  if (!identifier) {
    throw new ApiError(400, "Please provide your email address or phone number.");
  }
  if (!password) {
    throw new ApiError(400, "Please enter your password.");
  }

  const query = identifier.includes("@")
    ? { email: normalizeEmail(identifier) }
    : { phone: identifier };

  const user = await User.findOne(query).select("+password");
  if (!user) {
    throw new ApiError(401, "Invalid credentials.");
  }
  if (!user.isActive) {
    throw new ApiError(403, "This account has been deactivated. Contact support.");
  }

  const isMatch = await user.comparePassword(password);
  if (!isMatch) {
    throw new ApiError(401, "Invalid credentials.");
  }

  user.lastLoginAt = new Date();
  await user.save();

  const token = signToken(user);

  res.status(200).json({
    success: true,
    message: "Login successful.",
    token,
    user: user.toJSON(),
  });
});

/**
 * GET /api/auth/me
 */
const getMe = asyncHandler(async (req, res) => {
  const user = await User.findById(req.user._id).populate("organization", "name category approvalStatus");
  res.status(200).json({
    success: true,
    user: user.toJSON(),
  });
});

/**
 * PATCH /api/auth/profile
 */
const updateProfile = asyncHandler(async (req, res) => {
  const fullName = req.body.fullName !== undefined ? sanitizeString(req.body.fullName) : undefined;
  const email = req.body.email !== undefined ? normalizeEmail(req.body.email) : undefined;
  const phone = req.body.phone !== undefined ? sanitizeString(req.body.phone) : undefined;

  if (fullName !== undefined) {
    if (fullName.length < 2) throw new ApiError(400, "Full name must be at least 2 characters.");
    req.user.fullName = fullName;
  }
  if (email !== undefined) {
    if (!isValidEmail(email)) throw new ApiError(400, "Please provide a valid email address.");
    req.user.email = email;
  }
  if (phone !== undefined) {
    if (!isValidPhone(phone)) throw new ApiError(400, "Please provide a valid phone number.");
    req.user.phone = phone;
  }

  await req.user.save();

  res.status(200).json({
    success: true,
    message: "Profile updated successfully.",
    user: req.user.toJSON(),
  });
});

/**
 * PATCH /api/auth/password
 */
const changePassword = asyncHandler(async (req, res) => {
  const currentPassword = typeof req.body.currentPassword === "string" ? req.body.currentPassword : "";
  const newPassword = typeof req.body.newPassword === "string" ? req.body.newPassword : "";

  if (!currentPassword) {
    throw new ApiError(400, "Current password is required.");
  }
  if (newPassword.length < 8) {
    throw new ApiError(400, "New password must be at least 8 characters long.");
  }

  const user = await User.findById(req.user._id).select("+password");
  const isMatch = await user.comparePassword(currentPassword);
  if (!isMatch) {
    throw new ApiError(401, "Current password is incorrect.");
  }

  user.password = newPassword;
  await user.save();

  res.status(200).json({
    success: true,
    message: "Password updated successfully.",
  });
});

module.exports = { register, login, getMe, updateProfile, changePassword };
