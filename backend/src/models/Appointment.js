const mongoose = require("mongoose");

const APPOINTMENT_STATUSES = [
  "scheduled",
  "checked_in",
  "in_progress",
  "completed",
  "cancelled",
  "no_show",
];

const appointmentSchema = new mongoose.Schema(
  {
    customer: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: [true, "Customer reference is required."],
      index: true,
    },
    organization: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Organization",
      required: [true, "Organization reference is required."],
      index: true,
    },
    department: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Department",
      required: [true, "Department reference is required."],
      index: true,
    },
    service: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Service",
      required: [true, "Service reference is required."],
    },
    dateKey: {
      type: String,
      required: [true, "Appointment date (YYYY-MM-DD) is required."],
      match: [/^\d{4}-\d{2}-\d{2}$/, "Date must use YYYY-MM-DD format."],
      index: true,
    },
    timeSlot: {
      type: String,
      required: [true, "Time slot is required."],
      trim: true,
    },
    notes: {
      type: String,
      trim: true,
      maxlength: [400, "Notes cannot exceed 400 characters."],
      default: "",
    },
    status: {
      type: String,
      enum: APPOINTMENT_STATUSES,
      default: "scheduled",
      index: true,
    },
    token: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "QueueToken",
      default: null,
    },
    tokenCode: {
      type: String,
      trim: true,
      default: "",
    },
    cancelledAt: {
      type: Date,
      default: null,
    },
    cancellationReason: {
      type: String,
      trim: true,
      default: "",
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

appointmentSchema.index({ service: 1, dateKey: 1, timeSlot: 1, status: 1 });
appointmentSchema.index({ customer: 1, createdAt: -1 });

module.exports = mongoose.model("Appointment", appointmentSchema);
module.exports.APPOINTMENT_STATUSES = APPOINTMENT_STATUSES;
