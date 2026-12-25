const Complaint = require("../models/Complaint");
const ApiError = require("../utils/apiError");
const asyncHandler = require("../utils/asyncHandler");
const { isValidObjectId, sanitizeString } = require("../utils/validators");

/**
 * POST /api/complaints
 */
const createComplaint = asyncHandler(async (req, res) => {
  const subject = sanitizeString(req.body.subject);
  const description = sanitizeString(req.body.description);
  const organizationId = req.body.organizationId;

  if (!subject) throw new ApiError(400, "Complaint subject is required.");
  if (!description) throw new ApiError(400, "Complaint description is required.");
  if (organizationId && !isValidObjectId(organizationId)) {
    throw new ApiError(400, "Invalid organization ID.");
  }

  const complaint = await Complaint.create({
    submittedBy: req.user._id,
    organization: organizationId || null,
    subject,
    description,
  });

  res.status(201).json({
    success: true,
    message: "Complaint submitted successfully.",
    complaint,
  });
});

/**
 * GET /api/complaints/mine
 */
const listMyComplaints = asyncHandler(async (req, res) => {
  const complaints = await Complaint.find({ submittedBy: req.user._id })
    .populate("organization", "name category")
    .sort({ createdAt: -1 });

  res.status(200).json({
    success: true,
    count: complaints.length,
    complaints,
  });
});

module.exports = { createComplaint, listMyComplaints };
