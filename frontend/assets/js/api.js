/**
 * WaitLess – Live API Client & Session Helper (api.js)
 * ----------------------------------------------------------------------------
 * Central REST client wired to the Express backend (default http://localhost:5000/api).
 * Stores ONLY the JWT session token & non-sensitive user profile metadata —
 * never stores passwords.
 */
(function (window) {
  "use strict";

  const TOKEN_KEY = "waitless_auth_token";
  const USER_KEY = "waitless_auth_user";

  const DEFAULT_CONFIG = {
    serverURL: window.WAITLESS_SERVER_URL || "http://localhost:5000",
    baseURL: (window.WAITLESS_SERVER_URL || "http://localhost:5000") + "/api",
    timeoutMs: 15000,
    headers: {
      "Content-Type": "application/json",
      Accept: "application/json",
    },
  };

  class WaitLessApiError extends Error {
    constructor(message, status, data) {
      super(message);
      this.name = "WaitLessApiError";
      this.status = status || 0;
      this.data = data || null;
    }
  }

  function readStorage(key) {
    try {
      return window.localStorage.getItem(key) || window.sessionStorage.getItem(key);
    } catch (_err) {
      return null;
    }
  }

  function getToken() {
    return readStorage(TOKEN_KEY);
  }

  function getUser() {
    const raw = readStorage(USER_KEY);
    if (!raw) return null;
    try {
      return JSON.parse(raw);
    } catch (_err) {
      return null;
    }
  }

  function clearSession() {
    try {
      window.localStorage.removeItem(TOKEN_KEY);
      window.localStorage.removeItem(USER_KEY);
      window.sessionStorage.removeItem(TOKEN_KEY);
      window.sessionStorage.removeItem(USER_KEY);
    } catch (_err) {
      // Ignore storage errors
    }
  }

  function setSession(token, user, remember = true) {
    clearSession();
    const store = remember ? window.localStorage : window.sessionStorage;
    try {
      if (token) store.setItem(TOKEN_KEY, token);
      if (user) store.setItem(USER_KEY, JSON.stringify(user));
    } catch (_err) {
      // Ignore storage quota errors
    }
  }

  function getRoleHomeUrl(role) {
    const map = {
      admin: "admin-dashboard.html",
      owner: "organization-dashboard.html",
      staff: "staff-dashboard.html",
      customer: "dashboard.html",
    };
    return map[role] || "dashboard.html";
  }

  function escapeHtml(value) {
    return String(value === undefined || value === null ? "" : value)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  function statusBadgeClass(status) {
    const s = String(status || "").toLowerCase();
    if (["approved", "completed", "resolved", "active"].includes(s)) return "wl-badge-success";
    if (["waiting", "called", "serving", "in_progress", "checked_in"].includes(s)) return "wl-badge-cyan";
    if (["pending", "in_review", "skipped"].includes(s)) return "wl-badge-warning";
    if (["rejected", "no_show", "danger"].includes(s)) return "wl-badge-danger";
    if (["scheduled", "confirmed"].includes(s)) return "wl-badge-violet";
    return "wl-badge-neutral";
  }

  function formatStatusLabel(status) {
    return String(status || "unknown")
      .replace(/_/g, " ")
      .replace(/\b\w/g, (c) => c.toUpperCase());
  }

  function categoryLabel(category) {
    const map = {
      clinic: "Hospital & Clinic",
      bank: "Bank",
      gov: "Government Office",
      salon: "Salon",
      education: "Education",
      other: "Service Center",
    };
    return map[category] || category || "Organization";
  }

  const WaitLessAPI = {
    config: { ...DEFAULT_CONFIG },
    _tokenProvider: getToken,

    configure(options = {}) {
      this.config = {
        ...this.config,
        ...options,
        headers: {
          ...this.config.headers,
          ...(options.headers || {}),
        },
      };
    },

    setTokenProvider(fn) {
      this._tokenProvider = typeof fn === "function" ? fn : getToken;
    },

    getToken,
    getUser,
    setSession,
    clearSession,
    isAuthenticated: () => Boolean(getToken()),
    getRoleHomeUrl,
    escapeHtml,
    statusBadgeClass,
    formatStatusLabel,
    categoryLabel,

    /**
     * Redirects to login.html when no session exists (or checks role).
     * Returns the current user if authorized, or null if unauthorized.
     */
    requireAuth(allowedRoles = null) {
      const token = getToken();
      const user = getUser();
      if (!token || !user) {
        return null;
      }
      if (Array.isArray(allowedRoles) && allowedRoles.length && !allowedRoles.includes(user.role)) {
        return null;
      }
      return user;
    },

    logout(redirect = true) {
      clearSession();
      if (window.WaitLessSocket && typeof window.WaitLessSocket.disconnect === "function") {
        window.WaitLessSocket.disconnect();
      }
      if (redirect) window.location.href = "login.html";
    },

    async request(endpoint, options = {}) {
      if (!endpoint || typeof endpoint !== "string") {
        throw new WaitLessApiError("A valid API endpoint path is required.");
      }

      const normalizedBase = this.config.baseURL.replace(/\/+$/, "");
      const normalizedPath = endpoint.startsWith("/") ? endpoint : `/${endpoint}`;
      const url = `${normalizedBase}${normalizedPath}`;

      const headers = {
        ...this.config.headers,
        ...(options.headers || {}),
      };

      const token = this._tokenProvider ? this._tokenProvider() : null;
      if (token && !options.skipAuth) {
        headers.Authorization = `Bearer ${token}`;
      }

      const controller = new AbortController();
      const timeoutId = window.setTimeout(
        () => controller.abort(),
        options.timeoutMs || this.config.timeoutMs
      );

      const fetchOptions = {
        method: (options.method || "GET").toUpperCase(),
        headers,
        signal: controller.signal,
      };

      if (options.body !== undefined && options.body !== null) {
        fetchOptions.body =
          typeof options.body === "string"
            ? options.body
            : JSON.stringify(options.body);
      }

      try {
        const response = await window.fetch(url, fetchOptions);
        const contentType = response.headers.get("content-type") || "";
        const payload = contentType.includes("application/json")
          ? await response.json()
          : await response.text();

        if (!response.ok) {
          const message =
            (payload && typeof payload === "object" && payload.message) ||
            `Request failed with status ${response.status}`;
          throw new WaitLessApiError(message, response.status, payload);
        }

        return payload;
      } catch (error) {
        if (error instanceof WaitLessApiError) {
          throw error;
        }
        if (error.name === "AbortError") {
          throw new WaitLessApiError("Request timed out. Please try again.", 408);
        }
        throw new WaitLessApiError(
          "Cannot reach the WaitLess server. Make sure the backend is running on " +
            this.config.serverURL +
            ".",
          0
        );
      } finally {
        window.clearTimeout(timeoutId);
      }
    },

    get(endpoint, options = {}) {
      return this.request(endpoint, { ...options, method: "GET" });
    },

    post(endpoint, body, options = {}) {
      return this.request(endpoint, { ...options, method: "POST", body });
    },

    put(endpoint, body, options = {}) {
      return this.request(endpoint, { ...options, method: "PUT", body });
    },

    patch(endpoint, body, options = {}) {
      return this.request(endpoint, { ...options, method: "PATCH", body });
    },

    delete(endpoint, options = {}) {
      return this.request(endpoint, { ...options, method: "DELETE" });
    },
  };

  window.WaitLessAPI = WaitLessAPI;
  window.WaitLessApiError = WaitLessApiError;
})(window);
