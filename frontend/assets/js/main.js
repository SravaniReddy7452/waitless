/**
 * WaitLess – Shared UI, Auth-Aware Navbar & Public Stats Loader (main.js)
 */
(function (window, document) {
  "use strict";

  document.documentElement.classList.add("js-ready");

  function showToast(message, type = "info", durationMs = 4500) {
    let container = document.getElementById("wlToastContainer");
    if (!container) {
      container = document.createElement("div");
      container.id = "wlToastContainer";
      container.className = "wl-toast-container";
      container.setAttribute("aria-live", "polite");
      container.setAttribute("aria-atomic", "true");
      document.body.appendChild(container);
    }

    const iconMap = {
      info: "bi-info-circle-fill text-info",
      success: "bi-check-circle-fill text-success",
      warning: "bi-exclamation-triangle-fill text-warning",
      danger: "bi-x-circle-fill text-danger",
    };

    const toast = document.createElement("div");
    toast.className = `wl-toast wl-alert-${type}`;
    toast.setAttribute("role", type === "danger" ? "alert" : "status");

    const icon = document.createElement("i");
    icon.className = `bi ${iconMap[type] || iconMap.info}`;
    icon.setAttribute("aria-hidden", "true");

    const text = document.createElement("span");
    text.textContent = message;

    const closeBtn = document.createElement("button");
    closeBtn.type = "button";
    closeBtn.className = "wl-toast-close";
    closeBtn.setAttribute("aria-label", "Dismiss notification");
    closeBtn.innerHTML = "&times;";
    closeBtn.addEventListener("click", () => toast.remove());

    toast.appendChild(icon);
    toast.appendChild(text);
    toast.appendChild(closeBtn);
    container.appendChild(toast);

    if (durationMs > 0) {
      window.setTimeout(() => {
        if (toast.parentNode) toast.remove();
      }, durationMs);
    }
  }

  function setButtonLoading(button, isLoading, loadingLabel = "Please wait...") {
    if (!button) return;
    if (isLoading) {
      button.dataset.originalHtml = button.innerHTML;
      button.disabled = true;
      button.innerHTML = `<span class="wl-spinner" aria-hidden="true"></span><span>${loadingLabel}</span>`;
    } else if (button.dataset.originalHtml) {
      button.disabled = false;
      button.innerHTML = button.dataset.originalHtml;
      delete button.dataset.originalHtml;
    }
  }

  function showInlineAlert(element, message, type = "info") {
    if (!element) return;
    const iconMap = {
      info: "bi-info-circle-fill",
      success: "bi-check-circle-fill",
      warning: "bi-exclamation-triangle-fill",
      danger: "bi-x-circle-fill",
    };
    element.className = `wl-alert wl-alert-${type}`;
    element.setAttribute("role", type === "danger" ? "alert" : "status");
    element.innerHTML = "";

    const icon = document.createElement("i");
    icon.className = `bi ${iconMap[type] || iconMap.info}`;
    icon.setAttribute("aria-hidden", "true");

    const text = document.createElement("div");
    text.textContent = message;

    element.appendChild(icon);
    element.appendChild(text);
    element.hidden = false;
  }

  function initStickyNavbar() {
    const navbar = document.querySelector(".wl-navbar");
    if (!navbar) return;
    const handleScroll = () => navbar.classList.toggle("is-scrolled", window.scrollY > 24);
    handleScroll();
    window.addEventListener("scroll", handleScroll, { passive: true });
  }

  function initMobileNavAutoClose() {
    const navCollapse = document.getElementById("mainNavbar");
    if (!navCollapse) return;
    navCollapse.querySelectorAll("a.nav-link, a[href^='#']").forEach((link) => {
      link.addEventListener("click", () => {
        if (navCollapse.classList.contains("show") && window.bootstrap) {
          const instance = window.bootstrap.Collapse.getInstance(navCollapse);
          if (instance) instance.hide();
        }
      });
    });
  }

  function initSmoothScroll() {
    const prefersReduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    document.querySelectorAll('a[href^="#"]').forEach((anchor) => {
      const targetId = anchor.getAttribute("href");
      if (!targetId || targetId === "#") return;
      anchor.addEventListener("click", (event) => {
        const target = document.querySelector(targetId);
        if (!target) return;
        event.preventDefault();
        target.scrollIntoView({ behavior: prefersReduced ? "auto" : "smooth", block: "start" });
      });
    });
  }

  function initScrollReveal() {
    const items = document.querySelectorAll("[data-reveal]");
    if (!items.length) return;
    const prefersReduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (prefersReduced || !("IntersectionObserver" in window)) {
      items.forEach((el) => el.classList.add("is-visible"));
      return;
    }
    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            entry.target.classList.add("is-visible");
            observer.unobserve(entry.target);
          }
        });
      },
      { threshold: 0.12, rootMargin: "0px 0px -40px 0px" }
    );
    items.forEach((el) => observer.observe(el));
  }

  function initPasswordToggles() {
    document.querySelectorAll("[data-toggle-password]").forEach((button) => {
      button.addEventListener("click", () => {
        const input = document.getElementById(button.getAttribute("data-toggle-password"));
        if (!input) return;
        const isHidden = input.type === "password";
        input.type = isHidden ? "text" : "password";
        button.setAttribute("aria-label", isHidden ? "Hide password" : "Show password");
        button.setAttribute("aria-pressed", String(isHidden));
        const icon = button.querySelector("i");
        if (icon) {
          icon.classList.toggle("bi-eye", !isHidden);
          icon.classList.toggle("bi-eye-slash", isHidden);
        }
      });
    });
  }

  function initLogoutButtons() {
    document.querySelectorAll("[data-logout]").forEach((btn) => {
      btn.addEventListener("click", (event) => {
        event.preventDefault();
        if (window.WaitLessAPI) window.WaitLessAPI.logout(true);
      });
    });
  }

  function initAuthAwareNavbar() {
    const slot = document.getElementById("navAuthActions");
    if (!slot || !window.WaitLessAPI) return;
    const user = window.WaitLessAPI.getUser();
    if (!user || !window.WaitLessAPI.getToken()) return;

    const dashUrl = window.WaitLessAPI.getRoleHomeUrl(user.role);
    const esc = window.WaitLessAPI.escapeHtml;
    slot.innerHTML = `
      <a href="${esc(dashUrl)}" class="btn-wl-primary btn-wl-sm">
        <i class="bi bi-grid" aria-hidden="true"></i> Dashboard
      </a>
      <button type="button" class="btn-wl-ghost btn-wl-sm" data-logout>
        <i class="bi bi-box-arrow-right" aria-hidden="true"></i> Logout
      </button>
    `;
    slot.querySelector("[data-logout]").addEventListener("click", () => window.WaitLessAPI.logout(true));
  }

  async function initPublicStats() {
    const statsContainer = document.querySelector("[data-live-public-stats]");
    if (!statsContainer || !window.WaitLessAPI) return;

    const noteEl = document.getElementById("publicStatsStatus");
    const fields = {
      approvedOrganizations: document.getElementById("statOrgs"),
      activeServices: document.getElementById("statServices"),
      totalAppointments: document.getElementById("statAppointments"),
      activeQueues: document.getElementById("statActiveQueues"),
    };

    try {
      const res = await window.WaitLessAPI.get("/public/stats", { skipAuth: true, timeoutMs: 5000 });
      if (res && res.stats) {
        Object.entries(fields).forEach(([key, el]) => {
          if (el) el.textContent = String(res.stats[key] ?? 0);
        });
        if (noteEl) noteEl.textContent = "Live counts loaded directly from MongoDB.";
      }
    } catch (_err) {
      if (noteEl) {
        noteEl.textContent = "Start the backend server and MongoDB to display live platform statistics.";
      }
    }
  }

  function initCurrentYear() {
    const year = String(new Date().getFullYear());
    document.querySelectorAll("[data-current-year]").forEach((el) => {
      el.textContent = year;
    });
  }

  function showAuthRequiredBanner(containerId, requiredText = "Please sign in to view live data.") {
    const container = document.getElementById(containerId);
    if (!container) return;
    container.innerHTML = `
      <div class="wl-card text-center py-5">
        <i class="bi bi-shield-lock text-info fs-1 d-block mb-3" aria-hidden="true"></i>
        <h2 class="h4 mb-2">Authentication Required</h2>
        <p class="text-muted-wl mb-4">${window.WaitLessAPI.escapeHtml(requiredText)}</p>
        <div class="d-flex justify-content-center gap-2 flex-wrap">
          <a href="login.html" class="btn-wl-primary">Login</a>
          <a href="register.html" class="btn-wl-secondary">Create Account</a>
        </div>
      </div>
    `;
  }

  function initInfoToasts() {
    document.querySelectorAll("[data-info-toast]").forEach((el) => {
      el.addEventListener("click", (event) => {
        event.preventDefault();
        showToast(el.getAttribute("data-info-toast") || "Placeholder link.", "info", 4500);
      });
    });
  }

  window.WaitLessUI = {
    showToast,
    showInlineAlert,
    setButtonLoading,
    showAuthRequiredBanner,
  };

  document.addEventListener("DOMContentLoaded", () => {
    initStickyNavbar();
    initMobileNavAutoClose();
    initSmoothScroll();
    initScrollReveal();
    initPasswordToggles();
    initLogoutButtons();
    initAuthAwareNavbar();
    initPublicStats();
    initInfoToasts();
    initCurrentYear();
  });
})(window, document);
