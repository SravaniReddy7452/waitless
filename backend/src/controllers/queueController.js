const QueueToken = require("../models/QueueToken");
const Appointment = require("../models/Appointment");
const Counter = require("../models/Counter");
const Department = require("../models/Department");
const Organization = require("../models/Organization");
const Notification = require("../models/Notification");
const ApiError = require("../utils/apiError");
const asyncHandler = require("../utils/asyncHandler");
const { computeQueueSnapshot } = require("../services/tokenService");
const { emitQueueUpdate, emitNotification } = require("../config/socket");
const { isValidObjectId, toDateKey, sanitizeString } = require("../utils/validators");

async function ensureStaffOrOwnerOrAdminForOrg(orgId, user) {
  if (user.role === "admin") return;
  const org = await Organization.findById(orgId).select("owner");
  if (!org) throw new ApiError(404, "Organization not found.");
  const isOwner = String(org.owner) === String(user._id);
  const isStaff = user.role === "staff" && String(user.organization) === String(orgId);
  if (!isOwner && !isStaff) {
    throw new ApiError(403, "You do not have permission to operate this queue.");
  }
}

/**
 * GET /api/queue/tokens/:tokenId
 * Returns detailed live snapshot for a specific digital token.
 */
const trackToken = asyncHandler(async (req, res) => {
  const { tokenId } = req.params;
  if (!isValidObjectId(tokenId)) {
    throw new ApiError(400, "Invalid token ID.");
  }

  const tokenDoc = await QueueToken.findById(tokenId)
    .populate("organization", "name category")
    .populate("department", "name codePrefix")
    .populate("service", "name estimatedDurationMinutes")
    .populate("counter", "name")
    .populate("appointment", "dateKey timeSlot status");

  if (!tokenDoc) {
    throw new ApiError(404, "Queue token not found.");
  }

  const isCustomer = String(tokenDoc.customer) === String(req.user._id);
  if (!isCustomer) {
    await ensureStaffOrOwnerOrAdminForOrg(tokenDoc.organization._id, req.user);
  }

  const avgMinutes = tokenDoc.service ? tokenDoc.service.estimatedDurationMinutes : 15;
  const snapshot = await computeQueueSnapshot(tokenDoc, avgMinutes);

  res.status(200).json({
    success: true,
    token: tokenDoc,
    queue: snapshot,
  });
});

/**
 * GET /api/queue/department/:departmentId
 * Staff/Owner/Admin view of a department's waiting/serving queue for a date.
 */
const getDepartmentQueue = asyncHandler(async (req, res) => {
  const { departmentId } = req.params;
  const dateKey = sanitizeString(req.query.date || toDateKey());

  if (!isValidObjectId(departmentId)) {
    throw new ApiError(400, "Invalid department ID.");
  }

  const department = await Department.findById(departmentId).select("organization name codePrefix");
  if (!department) {
    throw new ApiError(404, "Department not found.");
  }
  await ensureStaffOrOwnerOrAdminForOrg(department.organization, req.user);

  const tokens = await QueueToken.find({
    department: departmentId,
    dateKey,
    status: { $ne: "cancelled" },
  })
    .populate("customer", "fullName phone")
    .populate("service", "name estimatedDurationMinutes")
    .populate("counter", "name")
    .sort({ sequenceNumber: 1 });

  const currentServing = tokens.find((t) => t.status === "serving" || t.status === "called") || null;
  const waiting = tokens.filter((t) => t.status === "waiting");

  res.status(200).json({
    success: true,
    date: dateKey,
    currentServing,
    waitingCount: waiting.length,
    waiting,
    tokens,
  });
});

/**
 * POST /api/queue/department/:departmentId/call-next
 * Calls the next waiting token in sequence order for the given department.
 */
const callNextToken = asyncHandler(async (req, res) => {
  const { departmentId } = req.params;
  const dateKey = sanitizeString(req.body.date || toDateKey());
  const counterId = req.body.counterId;

  if (!isValidObjectId(departmentId)) {
    throw new ApiError(400, "Invalid department ID.");
  }

  let counterDoc = null;
  if (counterId) {
    if (!isValidObjectId(counterId)) throw new ApiError(400, "Invalid counter ID.");
    counterDoc = await Counter.findOne({ _id: counterId, department: departmentId });
    if (!counterDoc) throw new ApiError(404, "Counter not found for this department.");
  }

  const nextToken = await QueueToken.findOne({
    department: departmentId,
    dateKey,
    status: "waiting",
  }).sort({ sequenceNumber: 1 });

  if (!nextToken) {
    throw new ApiError(404, "No waiting tokens left in this queue.");
  }

  await ensureStaffOrOwnerOrAdminForOrg(nextToken.organization, req.user);

  nextToken.status = "called";
  nextToken.calledAt = new Date();
  if (counterDoc) nextToken.counter = counterDoc._id;
  await nextToken.save();

  await Appointment.findByIdAndUpdate(nextToken.appointment, { status: "checked_in" });

  const notification = await Notification.create({
    user: nextToken.customer,
    type: "queue",
    title: "Your Turn Is Ready",
    message: `Token ${nextToken.tokenCode} has been called${counterDoc ? ` to ${counterDoc.name}` : ""}.`,
    relatedTokenCode: nextToken.tokenCode,
  });

  emitQueueUpdate({
    organizationId: nextToken.organization,
    departmentId: nextToken.department,
    tokenId: nextToken._id,
    payload: { action: "called", tokenCode: nextToken.tokenCode, status: "called", dateKey },
  });
  emitNotification(nextToken.customer, notification);

  res.status(200).json({
    success: true,
    message: `Called token ${nextToken.tokenCode}.`,
    token: nextToken,
  });
});

/**
 * PATCH /api/queue/tokens/:tokenId/status
 * Updates a token status: start ("serving"), complete ("completed"), skip ("skipped"), no-show ("no_show").
 */
const updateTokenStatus = asyncHandler(async (req, res) => {
  const { tokenId } = req.params;
  const action = sanitizeString(req.body.status || req.body.action || "").toLowerCase();

  if (!isValidObjectId(tokenId)) {
    throw new ApiError(400, "Invalid token ID.");
  }

  const statusMap = {
    serving: { tokenStatus: "serving", apptStatus: "in_progress", field: "startedAt" },
    start: { tokenStatus: "serving", apptStatus: "in_progress", field: "startedAt" },
    completed: { tokenStatus: "completed", apptStatus: "completed", field: "completedAt" },
    complete: { tokenStatus: "completed", apptStatus: "completed", field: "completedAt" },
    skipped: { tokenStatus: "skipped", apptStatus: "scheduled", field: null },
    skip: { tokenStatus: "skipped", apptStatus: "scheduled", field: null },
    no_show: { tokenStatus: "no_show", apptStatus: "no_show", field: null },
  };

  const transition = statusMap[action];
  if (!transition) {
    throw new ApiError(
      400,
      "Invalid status/action. Use serving, completed, skipped, or no_show."
    );
  }

  const tokenDoc = await QueueToken.findById(tokenId);
  if (!tokenDoc) {
    throw new ApiError(404, "Queue token not found.");
  }

  await ensureStaffOrOwnerOrAdminForOrg(tokenDoc.organization, req.user);

  tokenDoc.status = transition.tokenStatus;
  if (transition.field) tokenDoc[transition.field] = new Date();
  await tokenDoc.save();

  await Appointment.findByIdAndUpdate(tokenDoc.appointment, {
    status: transition.apptStatus,
  });

  const notification = await Notification.create({
    user: tokenDoc.customer,
    type: "queue",
    title: `Token ${tokenDoc.tokenCode} Updated`,
    message: `Your queue token status is now "${transition.tokenStatus}".`,
    relatedTokenCode: tokenDoc.tokenCode,
  });

  emitQueueUpdate({
    organizationId: tokenDoc.organization,
    departmentId: tokenDoc.department,
    tokenId: tokenDoc._id,
    payload: {
      action: transition.tokenStatus,
      tokenCode: tokenDoc.tokenCode,
      status: transition.tokenStatus,
      dateKey: tokenDoc.dateKey,
    },
  });
  emitNotification(tokenDoc.customer, notification);

  res.status(200).json({
    success: true,
    message: `Token ${tokenDoc.tokenCode} marked as ${transition.tokenStatus}.`,
    token: tokenDoc,
  });
});

module.exports = {
  trackToken,
  getDepartmentQueue,
  callNextToken,
  updateTokenStatus,
};
