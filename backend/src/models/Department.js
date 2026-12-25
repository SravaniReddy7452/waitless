const mongoose = require("mongoose");

const departmentSchema = new mongoose.Schema(
  {
    organization: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Organization",
      required: [true, "Organization reference is required."],
      index: true,
    },
    name: {
      type: String,
      required: [true, "Department name is required."],
      trim: true,
      maxlength: [100, "Department name cannot exceed 100 characters."],
    },
    codePrefix: {
      type: String,
      required: [true, "Token prefix is required."],
      uppercase: true,
      trim: true,
      maxlength: [4, "Token prefix cannot exceed 4 characters."],
    },
    description: {
      type: String,
      trim: true,
      maxlength: [400, "Description cannot exceed 400 characters."],
      default: "",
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

departmentSchema.index({ organization: 1, name: 1 }, { unique: true });

module.exports = mongoose.model("Department", departmentSchema);
