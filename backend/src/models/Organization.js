const mongoose = require("mongoose");

const ORG_CATEGORIES = [
  "clinic",
  "bank",
  "gov",
  "salon",
  "education",
  "other",
];

const APPROVAL_STATUSES = ["pending", "approved", "rejected"];

const workingHourSchema = new mongoose.Schema(
  {
    day: {
      type: String,
      required: true,
      enum: ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"],
    },
    open: { type: String, default: "09:00" },
    close: { type: String, default: "18:00" },
    isClosed: { type: Boolean, default: false },
  },
  { _id: false }
);

const organizationSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: [true, "Organization name is required."],
      trim: true,
      maxlength: [140, "Organization name cannot exceed 140 characters."],
    },
    slug: {
      type: String,
      required: true,
      unique: true,
      lowercase: true,
      trim: true,
    },
    category: {
      type: String,
      enum: ORG_CATEGORIES,
      required: [true, "Organization category is required."],
      index: true,
    },
    description: {
      type: String,
      trim: true,
      maxlength: [600, "Description cannot exceed 600 characters."],
      default: "",
    },
    owner: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: [true, "Organization owner is required."],
      index: true,
    },
    address: {
      street: { type: String, trim: true, default: "" },
      city: { type: String, trim: true, default: "" },
      state: { type: String, trim: true, default: "" },
      postalCode: { type: String, trim: true, default: "" },
    },
    contactEmail: { type: String, trim: true, lowercase: true, default: "" },
    contactPhone: { type: String, trim: true, default: "" },
    workingHours: {
      type: [workingHourSchema],
      default: [
        { day: "Mon", open: "09:00", close: "18:00", isClosed: false },
        { day: "Tue", open: "09:00", close: "18:00", isClosed: false },
        { day: "Wed", open: "09:00", close: "18:00", isClosed: false },
        { day: "Thu", open: "09:00", close: "18:00", isClosed: false },
        { day: "Fri", open: "09:00", close: "18:00", isClosed: false },
        { day: "Sat", open: "09:00", close: "14:00", isClosed: false },
        { day: "Sun", open: "09:00", close: "14:00", isClosed: true },
      ],
    },
    approvalStatus: {
      type: String,
      enum: APPROVAL_STATUSES,
      default: "pending",
      index: true,
    },
    rejectionReason: {
      type: String,
      trim: true,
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

organizationSchema.index({ name: "text", description: "text", "address.city": "text" });

module.exports = mongoose.model("Organization", organizationSchema);
module.exports.ORG_CATEGORIES = ORG_CATEGORIES;
module.exports.APPROVAL_STATUSES = APPROVAL_STATUSES;
