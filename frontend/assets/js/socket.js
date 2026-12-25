/**
 * WaitLess – Real-Time Socket.IO Client Wrapper (socket.js)
 * ----------------------------------------------------------------------------
 * Connects to the backend Socket.IO server for live queue & notification events.
 * Gracefully degrades if the backend/socket client script is unavailable.
 */
(function (window, document) {
  "use strict";

  let socket = null;
  let joinedRooms = new Set();

  function updateStatusBadge(state) {
    document.querySelectorAll("[data-socket-status]").forEach((el) => {
      if (state === "connected") {
        el.className = "wl-badge wl-badge-success";
        el.innerHTML = '<span class="wl-status-dot wl-pulse-dot" aria-hidden="true"></span> Live';
      } else if (state === "connecting") {
        el.className = "wl-badge wl-badge-warning";
        el.innerHTML = '<span class="wl-status-dot" aria-hidden="true"></span> Connecting…';
      } else {
        el.className = "wl-badge wl-badge-neutral";
        el.innerHTML = '<i class="bi bi-wifi-off" aria-hidden="true"></i> Offline';
      }
    });
  }

  function connect() {
    if (socket && socket.connected) return socket;
    if (typeof window.io !== "function") {
      updateStatusBadge("offline");
      return null;
    }

    const serverURL =
      (window.WaitLessAPI && window.WaitLessAPI.config.serverURL) ||
      "http://localhost:5000";
    const token = window.WaitLessAPI ? window.WaitLessAPI.getToken() : null;

    updateStatusBadge("connecting");

    socket = window.io(serverURL, {
      auth: { token: token || undefined },
      transports: ["websocket", "polling"],
      reconnectionAttempts: 5,
      timeout: 6000,
    });

    socket.on("connect", () => {
      updateStatusBadge("connected");
      // Re-join any subscribed rooms after reconnection
      joinedRooms.forEach((entry) => {
        const [event, id] = entry.split("::");
        socket.emit(event, id);
      });
    });

    socket.on("disconnect", () => {
      updateStatusBadge("offline");
    });

    socket.on("connect_error", () => {
      updateStatusBadge("offline");
    });

    return socket;
  }

  function joinRoom(eventName, id) {
    if (!id) return;
    const key = `${eventName}::${id}`;
    joinedRooms.add(key);
    if (!socket) connect();
    if (socket && socket.connected) {
      socket.emit(eventName, id);
    }
  }

  function on(eventName, handler) {
    if (!socket) connect();
    if (socket && typeof handler === "function") {
      socket.on(eventName, handler);
    }
  }

  function disconnect() {
    joinedRooms.clear();
    if (socket) {
      socket.disconnect();
      socket = null;
    }
    updateStatusBadge("offline");
  }

  window.WaitLessSocket = {
    connect,
    joinToken: (tokenId) => joinRoom("join:token", tokenId),
    joinDepartment: (departmentId) => joinRoom("join:department", departmentId),
    joinOrganization: (organizationId) => joinRoom("join:organization", organizationId),
    on,
    disconnect,
    updateStatusBadge,
  };
})(window, document);
