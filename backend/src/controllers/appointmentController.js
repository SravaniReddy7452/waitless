const Appointment = require("../models/Appointment");
const Organization = require("../models/Organization");
const Department = require("../models/Department");
const Service = require("../models/Service");
const QueueToken = require("../models/QueueToken");
const Notification = require("../models/Notification");
const ApiError = require("../utils/apiError");
const asyncHandler = require("../utils/asyncHandler");
const { generateNextToken } = require("../services/tokenService");
const { emitQueueUpdate, emitNotification } = require("../config/socket");
const { isValidObjectId, isValidDateKey, toDateKey, sanitizeString } = require("../utils/validators");

/**
 * GET /api/appointments/slots?serviceId=...&date=YYYY-MM-DD
 * Returns each configured time slot with live remaining capacity.
 */
const getAvailableSlots = asyncHandler(async (req, res) => {
  const serviceId = sanitizeString(req.query.serviceId || "");
  const dateKey = sanitizeString(req.query.date || toDateKey());

  if (!isValidObjectId(serviceId)) {
    throw new ApiError(400, "Valid serviceId query parameter is required.");
  }
  if (!isValidDateKey(dateKey)) {
    throw new ApiError(400, "Date must be in YYYY-MM-DD format.");
  }

  const service = await Service.findById(serviceId);
  if (!service || !service.isActive) {
    throw new ApiError(404, "Service not found.");
  }

  const bookings = await Appointment.aggregate([
    {
      $match: {
        service: service._id,
        dateKey,
        status: { $nin: ["cancelled", "no_show"] },
      },
    },
    { $group: { _id: "$timeSlot", count: { $sum: 1 } } },
  ]);

  const countMap = new Map(bookings.map((row) => [row._id, row.count]));
  const slots = service.timeSlots.map((slot) => {
    const bookedCount = countMap.get(slot) || 0;
    const remaining = Math.max(0, service.maxPerSlot - bookedCount);
    return {
      timeSlot: slot,
      bookedCount,
      maxPerSlot: service.maxPerSlot,
      remaining,
      available: remaining > 0,
    };
  });

  res.status(200).json({
    success: true,
    serviceId: service._id,
    date: dateKey,
    slots,
  });
});

/**
 * POST /api/appointments
 * Books an appointment, validates slot capacity, generates a digital token, and creates a notification.
 */
const createAppointment = asyncHandler(async (req, res) => {
  const { organizationId, departmentId, serviceId, date, timeSlot, notes } = req.body;
  const dateKey = sanitizeString(date || "");
  const slot = sanitizeString(timeSlot || "");

  if (!isValidObjectId(organizationId) || !isValidObjectId(departmentId) || !isValidObjectId(serviceId)) {
    throw new ApiError(400, "Valid organizationId, departmentId, and serviceId are required.");
  }
  if (!isValidDateKey(dateKey)) {
    throw new ApiError(400, "Appointment date must use YYYY-MM-DD format.");
  }
  if (!slot) {
    throw new ApiError(400, "Time slot is required.");
  }

  const today = toDateKey();
  if (dateKey < today) {
    throw new ApiError(400, "Cannot book an appointment for a past date.");
  }

  const [org, dept, service] = await Promise.all([
    Organization.findById(organizationId),
    Department.findOne({ _id: departmentId, organization: organizationId, isActive: true }),
    Service.findOne({ _id: serviceId, department: departmentId, organization: organizationId, isActive: true }),
  ]);

  if (!org || !org.isActive || org.approvalStatus !== "approved") {
    throw new ApiError(404, "Approved organization not found.");
  }
  if (!dept) {
    throw new ApiError(404, "Department not found in this organization.");
  }
  if (!service) {
    throw new ApiError(404, "Service not found in this department.");
  }
  if (!service.timeSlots.includes(slot)) {
    throw new ApiError(400, "Selected time slot is not offered for this service.");
  }

  const bookedCount = await Appointment.countDocuments({
    service: service._id,
    dateKey,
    timeSlot: slot,
    status: { $nin: ["cancelled", "no_show"] },
  });

  if (bookedCount >= service.maxPerSlot) {
    throw new ApiError(409, "That time slot is already full. Please choose another slot.");
  }

  const appointment = await Appointment.create({
    customer: req.user._id,
    organization: org._id,
    department: dept._id,
    service: service._id,
    dateKey,
    timeSlot: slot,
    notes: sanitizeString(notes),
    status: "scheduled",
  });

  const { sequenceNumber, tokenCode } = await generateNextToken(dept, dateKey);

  const token = await QueueToken.create({
    appointment: appointment._id,
    customer: req.user._id,
    organization: org._id,
    department: dept._id,
    service: service._id,
    dateKey,
    sequenceNumber,
    tokenCode,
    status: "waiting",
  });

  appointment.token = token._id;
  appointment.tokenCode = tokenCode;
  await appointment.save();

  const notification = await Notification.create({
    user: req.user._id,
    type: "appointment",
    title: "Appointment Confirmed",
    message: `Your booking at ${org.name} (${service.name}) on ${dateKey} at ${slot} is confirmed. Token: ${tokenCode}.`,
    relatedTokenCode: tokenCode,
  });

  emitQueueUpdate({
    organizationId: org._id,
    departmentId: dept._id,
    tokenId: token._id,
    payload: { action: "created", tokenCode, status: token.status, dateKey },
  });
  emitNotification(req.user._id, notification);

  res.status(201).json({
    success: true,
    message: "Appointment booked and digital token generated.",
    appointment,
    token,
  });
});

/**
 * GET /api/appointments/mine
 * Returns appointments for the logged-in customer with optional status & search filters.
 */
const getMyAppointments = asyncHandler(async (req, res) => {
  const status = sanitizeString(req.query.status || "").toLowerCase();
  const filter = { customer: req.user._id };
  if (status && status !== "all") {
    filter.status = status;
  }

  const appointments = await Appointment.find(filter)
    .populate("organization", "name category")
    .populate("department", "name codePrefix")
    .populate("service", "name estimatedDurationMinutes")
    .populate("token", "tokenCode status sequenceNumber")
    .sort({ createdAt: -1 });

  res.status(200).json({
    success: true,
    count: appointments.length,
    appointments,
  });
});

/**
 * GET /api/appointments/organization/:orgId
 * Staff/Owner/Admin view of appointments for an organization (defaults to today).
 */
const getOrganizationAppointments = asyncHandler(async (req, res) => {
  const { orgId } = req.params;
  const dateKey = sanitizeString(req.query.date || toDateKey());

  if (!isValidObjectId(orgId)) {
    throw new ApiError(400, "Invalid organization ID.");
  }

  if (req.user.role !== "admin") {
    const org = await Organization.findById(orgId).select("owner");
    if (!org) throw new ApiError(404, "Organization not found.");
    const isOwner = String(org.owner) === String(req.user._id);
    const isStaffInOrg = req.user.role === "staff" && String(req.user.organization) === String(orgId);
    if (!isOwner && !isStaffInOrg) {
      throw new ApiError(403, "You do not have access to this organization's appointments.");
    }
  }

  const appointments = await Appointment.find({ organization: orgId, dateKey })
    .populate("customer", "fullName email phone")
    .populate("department", "name codePrefix")
    .populate("service", "name estimatedDurationMinutes")
    .populate("token", "tokenCode status sequenceNumber counter")
    .sort({ createdAt: 1 });

  res.status(200).json({
    success: true,
    date: dateKey,
    count: appointments.length,
    appointments,
  });
});

/**
 * PATCH /api/appointments/:id/cancel
 */
const cancelAppointment = asyncHandler(async (req, res) => {
  const { id } = req.params;
  if (!isValidObjectId(id)) {
    throw new ApiError(400, "Invalid appointment ID.");
  }

  const appointment = await Appointment.findById(id);
  if (!appointment) {
    throw new ApiError(404, "Appointment not found.");
  }

  const isOwnerCustomer = String(appointment.customer) === String(req.user._id);
  if (!isOwnerCustomer && req.user.role !== "admin") {
    throw new ApiError(403, "You can only cancel your own appointments.");
  }

  if (["completed", "cancelled", "no_show"].includes(appointment.status)) {
    throw new ApiError(400, `Cannot cancel an appointment with status "${appointment.status}".`);
  }

  appointment.status = "cancelled";
  appointment.cancelledAt = new Date();
  appointment.cancellationReason = sanitizeString(req.body.reason || "Cancelled by user");
  await appointment.save();

  if (appointment.token) {
    await QueueToken.findByIdAndUpdate(appointment.token, { status: "cancelled" });
  }

  const notification = await Notification.create({
    user: appointment.customer,
    type: "appointment",
    title: "Appointment Cancelled",
    message: `Your appointment (Token ${appointment.tokenCode}) on ${appointment.dateKey} has been cancelled.`,
    relatedTokenCode: appointment.tokenCode,
  });

  emitQueueUpdate({
    organizationId: appointment.organization,
    departmentId: appointment.department,
    tokenId: appointment.token,
    payload: { action: "cancelled", tokenCode: appointment.tokenCode, status: "cancelled" },
  });
  emitNotification(appointment.customer, notification);

  res.status(200).json({
    success: true,
    message: "Appointment cancelled successfully.",
    appointment,
  });
});

module.exports = {
  getAvailableSlots,
  createAppointment,
  getMyAppointments,
  getOrganizationAppointments,
  cancelAppointment,
};
