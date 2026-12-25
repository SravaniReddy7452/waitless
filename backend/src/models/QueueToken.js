const mongoose = require("mongoose");

const TOKEN_STATUSES = [
  "waiting",
  "called",
  "serving",
  "completed",
  "skipped",
  "no_show",
  "cancelled",
];

const queueSequenceSchema = new mongoose.Schema(
  {
    department: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Department",
      required: true,
    },
    dateKey: {
      type: String,
      required: true,
    },
    lastNumber: {
      type: Number,
      default: 0,
    },
  },
  { versionKey: false }
);

queueSequenceSchema.index({ department: 1, dateKey: 1 }, { unique: true });

const queueTokenSchema = new mongoose.Schema(
  {
    appointment: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Appointment",
      required: [true, "Appointment reference is required."],
      unique: true,
    },
    customer: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
      index: true,
    },
    organization: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Organization",
      required: true,
      index: true,
    },
    department: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Department",
      required: true,
      index: true,
    },
    service: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Service",
      required: true,
    },
    counter: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Counter",
      default: null,
    },
    dateKey: {
      type: String,
      required: true,
      match: [/^\d{4}-\d{2}-\d{2}$/, "Date must use YYYY-MM-DD format."],
      index: true,
    },
    sequenceNumber: {
      type: Number,
      required: true,
      min: 1,
    },
    tokenCode: {
      type: String,
      required: true,
      trim: true,
      uppercase: true,
    },
    status: {
      type: String,
      enum: TOKEN_STATUSES,
      default: "waiting",
      index: true,
    },
    calledAt: { type: Date, default: null },
    startedAt: { type: Date, default: null },
    completedAt: { type: Date, default: null },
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

queueTokenSchema.index({ department: 1, dateKey: 1, sequenceNumber: 1 }, { unique: true });
queueTokenSchema.index({ department: 1, dateKey: 1, status: 1 });

const QueueSequence = mongoose.model("QueueSequence", queueSequenceSchema);
const QueueToken = mongoose.model("QueueToken", queueTokenSchema);

module.exports = QueueToken;
module.exports.QueueSequence = QueueSequence;
module.exports.TOKEN_STATUSES = TOKEN_STATUSES;
