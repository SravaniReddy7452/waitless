const ApiError = require("../utils/apiError");
const { env } = require("../config/env");

/**
 * Catch-all 404 handler (Express 5 compatible: no '*' wildcard path).
 */
function notFound(req, _res, next) {
  next(new ApiError(404, `Route not found: ${req.method} ${req.originalUrl}`));
}

/**
 * Global error-handling middleware translating Mongoose/JWT/ApiError into clean JSON.
 */
function errorHandler(err, _req, res, _next) {
  let statusCode = err.statusCode || 500;
  let message = err.message || "Internal server error";
  let details = err.details || null;

  // Mongoose invalid ObjectId
  if (err.name === "CastError") {
    statusCode = 400;
    message = `Invalid identifier format for field "${err.path}".`;
  }

  // Mongoose schema validation error
  if (err.name === "ValidationError") {
    statusCode = 400;
    message = "Validation failed. Please check your input fields.";
    details = Object.values(err.errors).map((e) => ({
      field: e.path,
      message: e.message,
    }));
  }

  // MongoDB duplicate key error
  if (err.code === 11000) {
    statusCode = 409;
    const duplicateField = Object.keys(err.keyPattern || {})[0] || "field";
    message = `A record with that ${duplicateField} already exists.`;
  }

  // Invalid JSON body
  if (err.type === "entity.parse.failed") {
    statusCode = 400;
    message = "Malformed JSON in request body.";
  }

  if (statusCode >= 500 && !env.isProduction) {
    console.error("[ERROR]", err);
  }

  const payload = {
    success: false,
    message,
  };

  if (details) payload.details = details;
  if (!env.isProduction && statusCode >= 500) {
    payload.stack = err.stack;
  }

  res.status(statusCode).json(payload);
}

module.exports = { notFound, errorHandler };
