const { Server } = require("socket.io");
const jwt = require("jsonwebtoken");
const { env } = require("./env");
const User = require("../models/User");
const Organization = require("../models/Organization");
const QueueToken = require("../models/QueueToken");
const { isValidObjectId } = require("../utils/validators");

let io = null;

function initSocket(httpServer) {
  io = new Server(httpServer, {
    cors: {
      origin: env.clientOrigins,
      methods: ["GET", "POST", "PATCH"],
      credentials: true,
    },
  });

  // Optional JWT authentication middleware for sockets
  io.use(async (socket, next) => {
    try {
      const token =
        (socket.handshake.auth && socket.handshake.auth.token) ||
        (socket.handshake.headers.authorization || "").replace(/^Bearer\s+/i, "");

      if (!token) {
        socket.user = null;
        return next();
      }

      const decoded = jwt.verify(token, env.jwtSecret);
      const user = await User.findById(decoded.sub).select("_id fullName role organization isActive");
      if (user && user.isActive) {
        socket.user = user;
        socket.join(`user:${user._id}`);
      } else {
        socket.user = null;
      }
      return next();
    } catch (_err) {
      socket.user = null;
      return next();
    }
  });

  io.on("connection", (socket) => {
    socket.on("join:token", async (tokenId) => {
      if (!socket.user || !isValidObjectId(tokenId)) return;
      try {
        const tokenDoc = await QueueToken.findById(tokenId).select("customer organization");
        if (!tokenDoc) return;
        const isCustomer = String(tokenDoc.customer) === String(socket.user._id);
        const isAdmin = socket.user.role === "admin";
        const isStaffInOrg =
          socket.user.role === "staff" &&
          String(socket.user.organization) === String(tokenDoc.organization);
        let isOwner = false;
        if (socket.user.role === "owner") {
          const org = await Organization.findById(tokenDoc.organization).select("owner");
          isOwner = org && String(org.owner) === String(socket.user._id);
        }
        if (isCustomer || isAdmin || isStaffInOrg || isOwner) {
          socket.join(`token:${tokenId}`);
        }
      } catch (_err) {
        // Ignore invalid join requests safely
      }
    });

    socket.on("join:department", async (departmentId) => {
      if (!socket.user || !isValidObjectId(departmentId)) return;
      if (["admin", "owner", "staff"].includes(socket.user.role)) {
        socket.join(`department:${departmentId}`);
      }
    });

    socket.on("join:organization", async (organizationId) => {
      if (!socket.user || !isValidObjectId(organizationId)) return;
      try {
        if (socket.user.role === "admin") {
          socket.join(`organization:${organizationId}`);
          return;
        }
        if (
          socket.user.role === "staff" &&
          String(socket.user.organization) === String(organizationId)
        ) {
          socket.join(`organization:${organizationId}`);
          return;
        }
        if (socket.user.role === "owner") {
          const org = await Organization.findById(organizationId).select("owner");
          if (org && String(org.owner) === String(socket.user._id)) {
            socket.join(`organization:${organizationId}`);
          }
        }
      } catch (_err) {
        // Ignore safely
      }
    });

    socket.on("leave:room", (room) => {
      if (typeof room === "string" && /^(token|department|organization):/.test(room)) {
        socket.leave(room);
      }
    });
  });

  console.log("[SOCKET] Socket.IO initialized for real-time queue updates.");
  return io;
}

function getIO() {
  return io;
}

function emitQueueUpdate({ organizationId, departmentId, tokenId, payload }) {
  if (!io) return;
  const eventPayload = {
    ...payload,
    organizationId: organizationId ? String(organizationId) : undefined,
    departmentId: departmentId ? String(departmentId) : undefined,
    tokenId: tokenId ? String(tokenId) : undefined,
    updatedAt: new Date().toISOString(),
  };

  if (tokenId) io.to(`token:${tokenId}`).emit("queue:updated", eventPayload);
  if (departmentId) io.to(`department:${departmentId}`).emit("queue:updated", eventPayload);
  if (organizationId) io.to(`organization:${organizationId}`).emit("queue:updated", eventPayload);
}

function emitNotification(userId, notification) {
  if (!io || !userId) return;
  io.to(`user:${userId}`).emit("notification:new", notification);
}

module.exports = {
  initSocket,
  getIO,
  emitQueueUpdate,
  emitNotification,
};
