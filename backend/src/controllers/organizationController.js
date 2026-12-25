const Organization = require("../models/Organization");
const { ORG_CATEGORIES } = require("../models/Organization");
const Department = require("../models/Department");
const Service = require("../models/Service");
const Counter = require("../models/Counter");
const User = require("../models/User");
const Appointment = require("../models/Appointment");
const QueueToken = require("../models/QueueToken");
const ApiError = require("../utils/apiError");
const asyncHandler = require("../utils/asyncHandler");
const { isValidObjectId, toDateKey, sanitizeString } = require("../utils/validators");

function buildSlug(name) {
  const base = name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 60);
  const suffix = Math.random().toString(36).slice(2, 6);
  return `${base || "org"}-${suffix}`;
}

async function ensureOrgOwnerOrAdmin(orgId, user) {
  if (!isValidObjectId(orgId)) {
    throw new ApiError(400, "Invalid organization ID.");
  }
  const org = await Organization.findById(orgId);
  if (!org) {
    throw new ApiError(404, "Organization not found.");
  }
  const isOwner = String(org.owner) === String(user._id);
  const isAdmin = user.role === "admin";
  if (!isOwner && !isAdmin) {
    throw new ApiError(403, "You do not have permission to manage this organization.");
  }
  return org;
}

/**
 * GET /api/organizations
 * Public list of approved, active organizations with search and category filtering.
 */
const listOrganizations = asyncHandler(async (req, res) => {
  const category = sanitizeString(req.query.category || "").toLowerCase();
  const search = sanitizeString(req.query.search || "");

  const filter = { approvalStatus: "approved", isActive: true };
  if (category && category !== "all" && ORG_CATEGORIES.includes(category)) {
    filter.category = category;
  }
  if (search) {
    const safeRegex = new RegExp(search.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), "i");
    filter.$or = [
      { name: safeRegex },
      { description: safeRegex },
      { "address.city": safeRegex },
    ];
  }

  const organizations = await Organization.find(filter)
    .sort({ name: 1 })
    .select("-rejectionReason");

  res.status(200).json({
    success: true,
    count: organizations.length,
    organizations,
  });
});

/**
 * GET /api/organizations/mine
 * Owner/Admin endpoint returning organizations owned by the logged-in user.
 */
const getMyOrganizations = asyncHandler(async (req, res) => {
  const filter = req.user.role === "admin" ? {} : { owner: req.user._id };
  const organizations = await Organization.find(filter).sort({ createdAt: -1 });
  res.status(200).json({
    success: true,
    count: organizations.length,
    organizations,
  });
});

/**
 * GET /api/organizations/:id
 * Public organization details with active departments, services, and counters.
 */
const getOrganizationDetails = asyncHandler(async (req, res) => {
  const { id } = req.params;
  if (!isValidObjectId(id)) {
    throw new ApiError(400, "Invalid organization ID.");
  }

  const organization = await Organization.findById(id).populate("owner", "fullName email");
  if (!organization || !organization.isActive) {
    throw new ApiError(404, "Organization not found.");
  }

  const [departments, services, counters] = await Promise.all([
    Department.find({ organization: id, isActive: true }).sort({ name: 1 }),
    Service.find({ organization: id, isActive: true }).sort({ name: 1 }),
    Counter.find({ organization: id, isActive: true })
      .populate("assignedStaff", "fullName email")
      .sort({ name: 1 }),
  ]);

  res.status(200).json({
    success: true,
    organization,
    departments,
    services,
    counters,
  });
});

/**
 * POST /api/organizations
 * Creates a new organization (pending admin approval unless created by admin).
 */
const createOrganization = asyncHandler(async (req, res) => {
  const name = sanitizeString(req.body.name);
  const category = sanitizeString(req.body.category).toLowerCase();

  if (!name) throw new ApiError(400, "Organization name is required.");
  if (!ORG_CATEGORIES.includes(category)) {
    throw new ApiError(400, `Category must be one of: ${ORG_CATEGORIES.join(", ")}.`);
  }

  const organization = await Organization.create({
    name,
    slug: buildSlug(name),
    category,
    description: sanitizeString(req.body.description),
    owner: req.user._id,
    address: req.body.address || {},
    contactEmail: sanitizeString(req.body.contactEmail),
    contactPhone: sanitizeString(req.body.contactPhone),
    workingHours: Array.isArray(req.body.workingHours) && req.body.workingHours.length
      ? req.body.workingHours
      : undefined,
    approvalStatus: req.user.role === "admin" ? "approved" : "pending",
  });

  if (!req.user.organization) {
    req.user.organization = organization._id;
    await req.user.save();
  }

  res.status(201).json({
    success: true,
    message:
      organization.approvalStatus === "approved"
        ? "Organization created and approved."
        : "Organization created and submitted for admin approval.",
    organization,
  });
});

/**
 * PATCH /api/organizations/:id
 */
const updateOrganization = asyncHandler(async (req, res) => {
  const org = await ensureOrgOwnerOrAdmin(req.params.id, req.user);

  const allowed = ["name", "category", "description", "address", "contactEmail", "contactPhone", "workingHours", "isActive"];
  allowed.forEach((field) => {
    if (req.body[field] !== undefined) {
      org[field] = req.body[field];
    }
  });

  await org.save();

  res.status(200).json({
    success: true,
    message: "Organization updated.",
    organization: org,
  });
});

/**
 * POST /api/organizations/:id/departments
 */
const createDepartment = asyncHandler(async (req, res) => {
  const org = await ensureOrgOwnerOrAdmin(req.params.id, req.user);
  const name = sanitizeString(req.body.name);
  const codePrefix = sanitizeString(req.body.codePrefix || name.slice(0, 1) || "T").toUpperCase();

  if (!name) throw new ApiError(400, "Department name is required.");

  const department = await Department.create({
    organization: org._id,
    name,
    codePrefix,
    description: sanitizeString(req.body.description),
  });

  res.status(201).json({
    success: true,
    message: "Department created.",
    department,
  });
});

/**
 * POST /api/organizations/:id/services
 */
const createService = asyncHandler(async (req, res) => {
  const org = await ensureOrgOwnerOrAdmin(req.params.id, req.user);
  const { department: departmentId, estimatedDurationMinutes, maxPerSlot, timeSlots } = req.body;
  const name = sanitizeString(req.body.name);

  if (!name) throw new ApiError(400, "Service name is required.");
  if (!isValidObjectId(departmentId)) {
    throw new ApiError(400, "Valid department ID is required.");
  }

  const department = await Department.findOne({ _id: departmentId, organization: org._id });
  if (!department) {
    throw new ApiError(404, "Department not found in this organization.");
  }

  const service = await Service.create({
    organization: org._id,
    department: department._id,
    name,
    description: sanitizeString(req.body.description),
    estimatedDurationMinutes: estimatedDurationMinutes || 15,
    maxPerSlot: maxPerSlot || 2,
    timeSlots: Array.isArray(timeSlots) && timeSlots.length ? timeSlots : undefined,
  });

  res.status(201).json({
    success: true,
    message: "Service created.",
    service,
  });
});

/**
 * POST /api/organizations/:id/counters
 */
const createCounter = asyncHandler(async (req, res) => {
  const org = await ensureOrgOwnerOrAdmin(req.params.id, req.user);
  const { department: departmentId, assignedStaff } = req.body;
  const name = sanitizeString(req.body.name);

  if (!name) throw new ApiError(400, "Counter name is required.");
  if (!isValidObjectId(departmentId)) {
    throw new ApiError(400, "Valid department ID is required.");
  }

  const department = await Department.findOne({ _id: departmentId, organization: org._id });
  if (!department) {
    throw new ApiError(404, "Department not found in this organization.");
  }

  let staffId = null;
  if (assignedStaff) {
    if (!isValidObjectId(assignedStaff)) throw new ApiError(400, "Invalid staff user ID.");
    const staffUser = await User.findById(assignedStaff);
    if (!staffUser) throw new ApiError(404, "Staff user not found.");
    staffId = staffUser._id;
  }

  const counter = await Counter.create({
    organization: org._id,
    department: department._id,
    name,
    assignedStaff: staffId,
  });

  res.status(201).json({
    success: true,
    message: "Counter created.",
    counter,
  });
});

/**
 * GET /api/organizations/:id/overview
 * Owner/Admin KPI counts, queue overview, and last-7-days appointment analytics.
 */
const getOrganizationOverview = asyncHandler(async (req, res) => {
  const org = await ensureOrgOwnerOrAdmin(req.params.id, req.user);
  const todayKey = toDateKey();

  const days = [];
  for (let i = 6; i >= 0; i -= 1) {
    const d = new Date();
    d.setDate(d.getDate() - i);
    days.push(toDateKey(d));
  }

  const [
    totalAppointments,
    waitingCustomers,
    completedAppointments,
    activeCounters,
    departments,
    activeTokensToday,
    recentAgg,
  ] = await Promise.all([
    Appointment.countDocuments({ organization: org._id }),
    QueueToken.countDocuments({ organization: org._id, dateKey: todayKey, status: { $in: ["waiting", "called"] } }),
    Appointment.countDocuments({ organization: org._id, status: "completed" }),
    Counter.countDocuments({ organization: org._id, isActive: true }),
    Department.find({ organization: org._id, isActive: true }).sort({ name: 1 }),
    QueueToken.find({ organization: org._id, dateKey: todayKey, status: { $ne: "cancelled" } })
      .sort({ sequenceNumber: 1 })
      .select("department tokenCode status sequenceNumber"),
    Appointment.aggregate([
      { $match: { organization: org._id, dateKey: { $in: days } } },
      {
        $group: {
          _id: { dateKey: "$dateKey", status: "$status" },
          count: { $sum: 1 },
        },
      },
    ]),
  ]);

  const queueOverview = departments.map((dept) => {
    const deptTokens = activeTokensToday.filter((t) => String(t.department) === String(dept._id));
    const current = deptTokens.find((t) => t.status === "serving" || t.status === "called") || null;
    const waitingCount = deptTokens.filter((t) => t.status === "waiting").length;
    return {
      departmentId: dept._id,
      departmentName: dept.name,
      currentServingToken: current ? current.tokenCode : null,
      waitingCount,
    };
  });

  const bookedByDay = new Map(days.map((d) => [d, 0]));
  const completedByDay = new Map(days.map((d) => [d, 0]));
  recentAgg.forEach((row) => {
    const d = row._id.dateKey;
    if (bookedByDay.has(d)) {
      bookedByDay.set(d, bookedByDay.get(d) + row.count);
      if (row._id.status === "completed") {
        completedByDay.set(d, completedByDay.get(d) + row.count);
      }
    }
  });

  res.status(200).json({
    success: true,
    organization: org,
    metrics: {
      totalAppointments,
      waitingCustomers,
      completedAppointments,
      activeCounters,
    },
    queueOverview,
    dailyTrend: days.map((dateKey) => ({
      dateKey,
      booked: bookedByDay.get(dateKey) || 0,
      completed: completedByDay.get(dateKey) || 0,
    })),
  });
});

module.exports = {
  listOrganizations,
  getMyOrganizations,
  getOrganizationDetails,
  getOrganizationOverview,
  createOrganization,
  updateOrganization,
  createDepartment,
  createService,
  createCounter,
};
