const QueueToken = require("../models/QueueToken");
const { QueueSequence } = require("../models/QueueToken");
const Counter = require("../models/Counter");

/**
 * Formats a sequence number with a department prefix (e.g. A-001, GM-042).
 */
function formatTokenCode(prefix, sequenceNumber) {
  const cleanPrefix = String(prefix || "T").toUpperCase().replace(/[^A-Z0-9]/g, "") || "T";
  return `${cleanPrefix}-${String(sequenceNumber).padStart(3, "0")}`;
}

/**
 * Atomically increments and returns the next daily token sequence for a department.
 */
async function generateNextToken(departmentDoc, dateKey) {
  const seq = await QueueSequence.findOneAndUpdate(
    { department: departmentDoc._id, dateKey },
    { $inc: { lastNumber: 1 } },
    { upsert: true, returnDocument: "after", setDefaultsOnInsert: true }
  );

  return {
    sequenceNumber: seq.lastNumber,
    tokenCode: formatTokenCode(departmentDoc.codePrefix, seq.lastNumber),
  };
}

/**
 * Computes queue position, current serving token, progress %, and wait estimate.
 */
async function computeQueueSnapshot(tokenDoc, avgServiceMinutes = 15) {
  const [aheadCount, currentServing, totalToday, activeCounters] = await Promise.all([
    QueueToken.countDocuments({
      department: tokenDoc.department,
      dateKey: tokenDoc.dateKey,
      status: { $in: ["waiting", "called"] },
      sequenceNumber: { $lt: tokenDoc.sequenceNumber },
    }),
    QueueToken.findOne({
      department: tokenDoc.department,
      dateKey: tokenDoc.dateKey,
      status: { $in: ["serving", "called"] },
    })
      .sort({ sequenceNumber: -1 })
      .select("tokenCode sequenceNumber status counter"),
    QueueToken.countDocuments({
      department: tokenDoc.department,
      dateKey: tokenDoc.dateKey,
      status: { $ne: "cancelled" },
    }),
    Counter.countDocuments({
      department: tokenDoc.department,
      isActive: true,
    }),
  ]);

  const position =
    tokenDoc.status === "waiting" || tokenDoc.status === "called" ? aheadCount + 1 : 0;
  const parallelDesks = Math.max(1, activeCounters);
  const estimatedWaitMinutes =
    tokenDoc.status === "waiting"
      ? Math.round(((aheadCount + 1) * avgServiceMinutes) / parallelDesks)
      : 0;

  let progressPercent = 0;
  if (tokenDoc.status === "completed") {
    progressPercent = 100;
  } else if (tokenDoc.status === "serving") {
    progressPercent = 92;
  } else if (tokenDoc.status === "called") {
    progressPercent = 85;
  } else if (tokenDoc.status === "waiting" && totalToday > 0) {
    progressPercent = Math.max(
      10,
      Math.min(82, Math.round(((totalToday - aheadCount) / totalToday) * 82))
    );
  }

  return {
    tokenCode: tokenDoc.tokenCode,
    status: tokenDoc.status,
    currentServingToken: currentServing ? currentServing.tokenCode : null,
    queuePosition: position,
    peopleAhead: tokenDoc.status === "waiting" ? aheadCount : 0,
    estimatedWaitMinutes,
    progressPercent,
    activeCounters: parallelDesks,
  };
}

module.exports = {
  formatTokenCode,
  generateNextToken,
  computeQueueSnapshot,
};
