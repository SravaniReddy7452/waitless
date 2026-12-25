const mongoose = require("mongoose");

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const PHONE_REGEX = /^\+?[0-9\s\-()]{7,18}$/;
const DATE_KEY_REGEX = /^\d{4}-\d{2}-\d{2}$/;

function isValidEmail(value) {
  return typeof value === "string" && EMAIL_REGEX.test(value.trim());
}

function isValidPhone(value) {
  return typeof value === "string" && PHONE_REGEX.test(value.trim());
}

function isValidObjectId(value) {
  return typeof value === "string" && mongoose.Types.ObjectId.isValid(value);
}

function isValidDateKey(value) {
  return typeof value === "string" && DATE_KEY_REGEX.test(value.trim());
}

function toDateKey(date = new Date()) {
  const d = date instanceof Date ? date : new Date(date);
  return d.toISOString().split("T")[0];
}

function normalizeEmail(value) {
  return typeof value === "string" ? value.trim().toLowerCase() : "";
}

function sanitizeString(value) {
  return typeof value === "string" ? value.trim() : "";
}

module.exports = {
  isValidEmail,
  isValidPhone,
  isValidObjectId,
  isValidDateKey,
  toDateKey,
  normalizeEmail,
  sanitizeString,
};
