const mongoose = require("mongoose");

const COMPLAINT_STATUSES = ["open", "in_review", "resolved", "dismissed"];

const complaintSchema = new mongoose.Schema(
  {
    submittedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
      index: true,
    },
    organization: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Organization",
      default: null,
    },
    subject: {
      type: String,
      required: [true, "Complaint subject is required."],
      trim: true,
      maxlength: 140,
    },
    description: {
      type: String,
      required: [true, "Complaint description is required."],
      trim: true,
      maxlength: 1000,
    },
    status: {
      type: String,
      enum: COMPLAINT_STATUSES,
      default: "open",
      index: true,
    },
    adminNote: {
      type: String,
      trim: true,
      default: "",
    },
    resolvedAt: {
      type: Date,
      default: null,
    },
  },
  {
    timestamps: true,
    toJSON: {
      transform(_doc, ret) {
        delete ret.__v;
        return ret;
      },
    },
  }
);

module.exports = mongoose.model("Complaint", complaintSchema);
module.exports.COMPLAINT_STATUSES = COMPLAINT_STATUSES;
