const User = require("../models/User");
const Organization = require("../models/Organization");
const Appointment = require("../models/Appointment");
const QueueToken = require("../models/QueueToken");
const Complaint = require("../models/Complaint");
const { COMPLAINT_STATUSES } = require("../models/Complaint");
const Notification = require("../models/Notification");
const ApiError = require("../utils/apiError");
const asyncHandler = require("../utils/asyncHandler");
const { emitNotification } = require("../config/socket");
const { isValidObjectId, toDateKey, sanitizeString } = require("../utils/validators");

/**
 * GET /api/admin/overview
 */
const getAdminOverview = asyncHandler(async (_req, res) => {
  const days = [];
  for (let i = 6; i >= 0; i -= 1) {
    const d = new Date();
    d.setDate(d.getDate() - i);
    days.push(toDateKey(d));
  }

  const [
    totalUsers,
    totalOrganizations,
    pendingOrganizations,
    totalAppointments,
    activeQueues,
    completedAppointments,
    openComplaints,
    byCategory,
    recentAgg,
  ] = await Promise.all([
    User.countDocuments(),
    Organization.countDocuments(),
    Organization.countDocuments({ approvalStatus: "pending" }),
    Appointment.countDocuments(),
    QueueToken.countDocuments({ status: { $in: ["waiting", "called", "serving"] } }),
    Appointment.countDocuments({ status: "completed" }),
    Complaint.countDocuments({ status: { $in: ["open", "in_review"] } }),
    Organization.aggregate([
      { $group: { _id: "$category", count: { $sum: 1 } } },
      { $sort: { count: -1 } },
    ]),
    Appointment.aggregate([
      { $match: { dateKey: { $in: days } } },
      {
        $group: {
          _id: { dateKey: "$dateKey", status: "$status" },
          count: { $sum: 1 },
        },
      },
    ]),
  ]);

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
    metrics: {
      totalUsers,
      totalOrganizations,
      pendingOrganizations,
      totalAppointments,
      activeQueues,
      completedAppointments,
      openComplaints,
    },
    organizationsByCategory: byCategory,
    dailyTrend: days.map((dateKey) => ({
      dateKey,
      booked: bookedByDay.get(dateKey) || 0,
      completed: completedByDay.get(dateKey) || 0,
    })),
  });
});

/**
 * GET /api/admin/organizations
 */
const listAllOrganizations = asyncHandler(async (req, res) => {
  const status = sanitizeString(req.query.status || "").toLowerCase();
  const filter = status && status !== "all" ? { approvalStatus: status } : {};

  const organizations = await Organization.find(filter)
    .populate("owner", "fullName email")
    .sort({ createdAt: -1 });

  res.status(200).json({
    success: true,
    count: organizations.length,
    organizations,
  });
});

/**
 * PATCH /api/admin/organizations/:id/approval
 */
const updateOrganizationApproval = asyncHandler(async (req, res) => {
  const { id } = req.params;
  const decision = sanitizeString(req.body.status || req.body.decision || "").toLowerCase();

  if (!isValidObjectId(id)) {
    throw new ApiError(400, "Invalid organization ID.");
  }
  if (!["approved", "rejected"].includes(decision)) {
    throw new ApiError(400, 'Approval status must be "approved" or "rejected".');
  }

  const org = await Organization.findById(id);
  if (!org) {
    throw new ApiError(404, "Organization not found.");
  }

  org.approvalStatus = decision;
  org.rejectionReason = decision === "rejected" ? sanitizeString(req.body.reason || "") : "";
  await org.save();

  const notification = await Notification.create({
    user: org.owner,
    type: "organization",
    title: `Organization ${decision === "approved" ? "Approved" : "Rejected"}`,
    message:
      decision === "approved"
        ? `${org.name} is now approved and visible to customers.`
        : `${org.name} was rejected.${org.rejectionReason ? ` Reason: ${org.rejectionReason}` : ""}`,
  });

  emitNotification(org.owner, notification);

  res.status(200).json({
    success: true,
    message: `Organization ${decision}.`,
    organization: org,
  });
});

/**
 * GET /api/admin/users
 */
const listUsers = asyncHandler(async (_req, res) => {
  const users = await User.find()
    .populate("organization", "name category")
    .sort({ createdAt: -1 });

  res.status(200).json({
    success: true,
    count: users.length,
    users,
  });
});

/**
 * GET /api/admin/complaints
 */
const listComplaints = asyncHandler(async (_req, res) => {
  const complaints = await Complaint.find()
    .populate("submittedBy", "fullName email")
    .populate("organization", "name category")
    .sort({ createdAt: -1 });

  res.status(200).json({
    success: true,
    count: complaints.length,
    complaints,
  });
});

/**
 * PATCH /api/admin/complaints/:id
 */
const updateComplaintStatus = asyncHandler(async (req, res) => {
  const { id } = req.params;
  const status = sanitizeString(req.body.status || "").toLowerCase();

  if (!isValidObjectId(id)) {
    throw new ApiError(400, "Invalid complaint ID.");
  }
  if (!COMPLAINT_STATUSES.includes(status)) {
    throw new ApiError(400, `Status must be one of: ${COMPLAINT_STATUSES.join(", ")}.`);
  }

  const complaint = await Complaint.findById(id);
  if (!complaint) {
    throw new ApiError(404, "Complaint not found.");
  }

  complaint.status = status;
  if (req.body.adminNote !== undefined) {
    complaint.adminNote = sanitizeString(req.body.adminNote);
  }
  if (status === "resolved") {
    complaint.resolvedAt = new Date();
  }
  await complaint.save();

  res.status(200).json({
    success: true,
    message: "Complaint updated.",
    complaint,
  });
});

module.exports = {
  getAdminOverview,
  listAllOrganizations,
  updateOrganizationApproval,
  listUsers,
  listComplaints,
  updateComplaintStatus,
};
