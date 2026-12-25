const mongoose = require("mongoose");

const serviceSchema = new mongoose.Schema(
  {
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
    name: {
      type: String,
      required: [true, "Service name is required."],
      trim: true,
      maxlength: [120, "Service name cannot exceed 120 characters."],
    },
    description: {
      type: String,
      trim: true,
      maxlength: [400, "Description cannot exceed 400 characters."],
      default: "",
    },
    estimatedDurationMinutes: {
      type: Number,
      required: [true, "Estimated duration is required."],
      min: [5, "Estimated duration must be at least 5 minutes."],
      max: [240, "Estimated duration cannot exceed 240 minutes."],
      default: 15,
    },
    maxPerSlot: {
      type: Number,
      min: 1,
      max: 20,
      default: 2,
    },
    timeSlots: {
      type: [String],
      default: [
        "09:00 AM",
        "09:30 AM",
        "10:00 AM",
        "10:30 AM",
        "11:00 AM",
        "11:30 AM",
        "02:00 PM",
        "02:30 PM",
        "03:00 PM",
        "03:30 PM",
      ],
    },
    isActive: {
      type: Boolean,
      default: true,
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

serviceSchema.index({ department: 1, name: 1 }, { unique: true });

module.exports = mongoose.model("Service", serviceSchema);
