const mongoose = require("mongoose");

const counterSchema = new mongoose.Schema(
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
      required: [true, "Counter name is required."],
      trim: true,
      maxlength: [60, "Counter name cannot exceed 60 characters."],
    },
    assignedStaff: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      default: null,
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

counterSchema.index({ organization: 1, name: 1 }, { unique: true });

module.exports = mongoose.model("Counter", counterSchema);
