/**
 * WaitLess – Sidebar Drawer & Live Customer Dashboard (dashboard.js)
 */
(function (window, document) {
  "use strict";

  const esc = (v) => (window.WaitLessAPI ? window.WaitLessAPI.escapeHtml(v) : String(v || ""));

  function initSidebarDrawer() {
    const sidebar = document.getElementById("wlSidebar");
    const openBtn = document.getElementById("wlSidebarToggle");
    const closeBtn = document.getElementById("wlSidebarClose");
    const backdrop = document.getElementById("wlSidebarBackdrop");
    if (!sidebar || !openBtn) return;

    const setOpen = (isOpen) => {
      sidebar.classList.toggle("is-open", isOpen);
      if (backdrop) backdrop.classList.toggle("is-open", isOpen);
      openBtn.setAttribute("aria-expanded", String(isOpen));
    };

    openBtn.addEventListener("click", () => setOpen(true));
    if (closeBtn) closeBtn.addEventListener("click", () => setOpen(false));
    if (backdrop) backdrop.addEventListener("click", () => setOpen(false));

    document.addEventListener("keydown", (event) => {
      if (event.key === "Escape" && sidebar.classList.contains("is-open")) {
        setOpen(false);
        openBtn.focus();
      }
    });
  }

  async function initCustomerDashboard() {
    const orgListEl = document.getElementById("customerOrgList");
    if (!orgListEl || !window.WaitLessAPI) return;

    const welcomeEl = document.getElementById("customerWelcome");
    const searchInput = document.getElementById("orgSearchInput");
    const chipButtons = document.querySelectorAll("[data-org-category]");
    const orgCountEl = document.getElementById("orgCountLabel");
    const activeTokenSection = document.getElementById("activeTokenSection");
    const upcomingBody = document.getElementById("upcomingAppointmentsBody");
    const notifList = document.getElementById("customerNotificationsList");
    const recentHistoryEl = document.getElementById("recentHistoryList");

    let activeCategory = "all";
    let searchTimer = null;

    const loadOrganizations = async () => {
      const q = searchInput ? searchInput.value.trim() : "";
      const params = new URLSearchParams();
      if (activeCategory && activeCategory !== "all") params.set("category", activeCategory);
      if (q) params.set("search", q);

      orgListEl.innerHTML = '<div class="col-12 text-center py-4 text-muted-wl"><span class="wl-spinner me-2"></span>Loading organizations…</div>';
      try {
        const res = await window.WaitLessAPI.get(`/organizations?${params.toString()}`, { skipAuth: true });
        const orgs = res.organizations || [];
        if (orgCountEl) orgCountEl.textContent = `${orgs.length} organization${orgs.length === 1 ? "" : "s"}`;

        if (!orgs.length) {
          orgListEl.innerHTML = '<div class="col-12 text-center py-4 text-muted-wl">No approved organizations found. Run <code>npm run seed</code> or add an organization via the owner portal.</div>';
          return;
        }

        orgListEl.innerHTML = orgs
          .map((org) => {
            const catLabel = window.WaitLessAPI.categoryLabel(org.category);
            return `
              <div class="col-md-6">
                <article class="wl-card-subtle h-100 d-flex flex-column">
                  <div class="d-flex justify-content-between align-items-start mb-2">
                    <span class="wl-badge wl-badge-violet">${esc(catLabel)}</span>
                    <span class="small text-muted-wl">${esc((org.address && org.address.city) || "")}</span>
                  </div>
                  <h3 class="h6 mb-1">${esc(org.name)}</h3>
                  <p class="small text-muted-wl mb-3 flex-grow-1">${esc(org.description || "Book appointments and track your digital token.")}</p>
                  <div class="d-flex gap-2">
                    <a href="organization.html?id=${encodeURIComponent(org._id)}" class="btn-wl-secondary btn-wl-sm flex-grow-1">Details</a>
                    <a href="booking.html?orgId=${encodeURIComponent(org._id)}" class="btn-wl-primary btn-wl-sm flex-grow-1">Book</a>
                  </div>
                </article>
              </div>
            `;
          })
          .join("");
      } catch (err) {
        orgListEl.innerHTML = `<div class="col-12"><div class="wl-alert wl-alert-warning"><i class="bi bi-exclamation-triangle-fill"></i><div>${esc(err.message)}</div></div></div>`;
      }
    };

    if (searchInput) {
      searchInput.addEventListener("input", () => {
        window.clearTimeout(searchTimer);
        searchTimer = window.setTimeout(loadOrganizations, 250);
      });
    }

    chipButtons.forEach((chip) => {
      chip.addEventListener("click", () => {
        chipButtons.forEach((b) => {
          b.classList.remove("active");
          b.setAttribute("aria-pressed", "false");
        });
        chip.classList.add("active");
        chip.setAttribute("aria-pressed", "true");
        activeCategory = chip.getAttribute("data-org-category") || "all";
        loadOrganizations();
      });
    });

    await loadOrganizations();

    // Authenticated customer sections
    const user = window.WaitLessAPI.getUser();
    if (!user || !window.WaitLessAPI.getToken()) {
      if (welcomeEl) welcomeEl.textContent = "Welcome to WaitLess";
      if (activeTokenSection) {
        activeTokenSection.innerHTML = `
          <div class="d-flex flex-wrap justify-content-between align-items-center gap-3">
            <div>
              <h2 class="h5 mb-1">Sign in to view your live tokens &amp; appointments</h2>
              <p class="small text-secondary-wl mb-0">You can still browse approved organizations below.</p>
            </div>
            <div class="d-flex gap-2">
              <a href="login.html" class="btn-wl-primary btn-wl-sm">Login</a>
              <a href="register.html" class="btn-wl-secondary btn-wl-sm">Register</a>
            </div>
          </div>
        `;
      }
      if (upcomingBody) upcomingBody.innerHTML = '<tr><td colspan="5" class="text-center text-muted-wl py-4">Login required to load your appointments.</td></tr>';
      if (notifList) notifList.innerHTML = '<div class="small text-muted-wl">Login to view your real-time notifications.</div>';
      if (recentHistoryEl) recentHistoryEl.innerHTML = '<div class="small text-muted-wl">Login to view appointment history.</div>';
      return;
    }

    if (welcomeEl) welcomeEl.textContent = `Welcome, ${user.fullName}`;

    const loadActiveAndAppointments = async () => {
      try {
        const res = await window.WaitLessAPI.get("/appointments/mine");
        const appointments = res.appointments || [];
        const upcoming = appointments.filter((a) => ["scheduled", "checked_in", "in_progress"].includes(a.status));
        const past = appointments.filter((a) => ["completed", "cancelled", "no_show"].includes(a.status)).slice(0, 3);

        if (upcomingBody) {
          if (!upcoming.length) {
            upcomingBody.innerHTML = '<tr><td colspan="5" class="text-center text-muted-wl py-4">No upcoming appointments yet. <a href="booking.html">Book your first slot</a>.</td></tr>';
          } else {
            upcomingBody.innerHTML = upcoming
              .map((a) => `
                <tr>
                  <td class="text-white fw-semibold">${esc(a.organization && a.organization.name)}</td>
                  <td>${esc(a.service && a.service.name)}</td>
                  <td>${esc(a.dateKey)}, ${esc(a.timeSlot)}</td>
                  <td class="font-mono-wl text-info">${a.token ? `<a href="queue.html?tokenId=${encodeURIComponent(a.token._id)}">${esc(a.tokenCode)}</a>` : esc(a.tokenCode || "—")}</td>
                  <td><span class="wl-badge ${window.WaitLessAPI.statusBadgeClass(a.status)}">${esc(window.WaitLessAPI.formatStatusLabel(a.status))}</span></td>
                </tr>
              `)
              .join("");
          }
        }

        if (recentHistoryEl) {
          if (!past.length) {
            recentHistoryEl.innerHTML = '<div class="small text-muted-wl">No past appointments yet.</div>';
          } else {
            recentHistoryEl.innerHTML = past
              .map((a) => `
                <div class="wl-card-subtle py-2 px-3 d-flex justify-content-between align-items-center gap-2">
                  <div>
                    <div class="small fw-semibold text-white">${esc(a.organization && a.organization.name)}</div>
                    <div class="small text-muted-wl">${esc(a.service && a.service.name)}</div>
                  </div>
                  <span class="wl-badge ${window.WaitLessAPI.statusBadgeClass(a.status)}">${esc(window.WaitLessAPI.formatStatusLabel(a.status))}</span>
                </div>
              `)
              .join("");
          }
        }

        // Load active token snapshot
        const nextWithToken = upcoming.find((a) => a.token && a.token._id);
        if (activeTokenSection) {
          if (!nextWithToken) {
            activeTokenSection.innerHTML = `
              <div class="d-flex flex-wrap justify-content-between align-items-center gap-3">
                <div>
                  <h2 class="h5 mb-1">No Active Digital Token</h2>
                  <p class="small text-secondary-wl mb-0">Book an appointment to receive a live digital token and track your queue.</p>
                </div>
                <a href="booking.html" class="btn-wl-primary btn-wl-sm"><i class="bi bi-calendar-plus"></i> Book Appointment</a>
              </div>
            `;
          } else {
            const trackRes = await window.WaitLessAPI.get(`/queue/tokens/${encodeURIComponent(nextWithToken.token._id)}`);
            const q = trackRes.queue;
            const tok = trackRes.token;
            activeTokenSection.innerHTML = `
              <div class="row align-items-center g-4">
                <div class="col-lg-5">
                  <div class="d-flex align-items-center gap-2 mb-2">
                    <span class="wl-badge wl-badge-cyan"><span class="wl-status-dot wl-pulse-dot"></span>${esc(window.WaitLessAPI.formatStatusLabel(q.status))}</span>
                  </div>
                  <h2 class="h5 text-secondary-wl mb-1">${esc(tok.organization && tok.organization.name)} &middot; ${esc(tok.department && tok.department.name)}</h2>
                  <div class="font-mono-wl fw-bold text-white" style="font-size: clamp(2.2rem, 5vw, 3.2rem); line-height: 1.05;">${esc(q.tokenCode)}</div>
                  <p class="small text-muted-wl mb-0 mt-1">${esc(tok.appointment && tok.appointment.dateKey)} &middot; ${esc(tok.appointment && tok.appointment.timeSlot)}</p>
                </div>
                <div class="col-lg-7">
                  <div class="row g-3 mb-3">
                    <div class="col-4">
                      <div class="wl-card-subtle h-100 text-center">
                        <div class="small text-muted-wl">Serving Now</div>
                        <div class="fw-bold font-mono-wl fs-5 text-white">${esc(q.currentServingToken || "—")}</div>
                      </div>
                    </div>
                    <div class="col-4">
                      <div class="wl-card-subtle h-100 text-center">
                        <div class="small text-muted-wl">Position</div>
                        <div class="fw-bold font-mono-wl fs-5 text-info">${q.queuePosition > 0 ? `#${q.queuePosition}` : "—"}</div>
                      </div>
                    </div>
                    <div class="col-4">
                      <div class="wl-card-subtle h-100 text-center">
                        <div class="small text-muted-wl">Est. Wait</div>
                        <div class="fw-bold font-mono-wl fs-5 text-white">${q.estimatedWaitMinutes > 0 ? `~${q.estimatedWaitMinutes}m` : "—"}</div>
                      </div>
                    </div>
                  </div>
                  <div class="d-flex flex-wrap justify-content-between align-items-center gap-2">
                    <div class="flex-grow-1" style="min-width: 180px;">
                      <div class="d-flex justify-content-between small text-secondary-wl mb-1">
                        <span>Queue Progress</span>
                        <span>${q.progressPercent}%</span>
                      </div>
                      <div class="wl-progress"><div class="wl-progress-bar" style="width: ${q.progressPercent}%;"></div></div>
                    </div>
                    <a href="queue.html?tokenId=${encodeURIComponent(tok._id)}" class="btn-wl-cyan btn-wl-sm">Track Token <i class="bi bi-arrow-right"></i></a>
                  </div>
                </div>
              </div>
            `;

            if (window.WaitLessSocket) {
              window.WaitLessSocket.joinToken(tok._id);
            }
          }
        }
      } catch (err) {
        if (err.status === 401) {
          window.WaitLessAPI.logout(true);
          return;
        }
        if (upcomingBody) upcomingBody.innerHTML = `<tr><td colspan="5" class="text-center text-danger py-4">${esc(err.message)}</td></tr>`;
      }
    };

    const loadNotifications = async () => {
      if (!notifList) return;
      try {
        const res = await window.WaitLessAPI.get("/notifications");
        const items = (res.notifications || []).slice(0, 6);
        if (!items.length) {
          notifList.innerHTML = '<div class="small text-muted-wl">No notifications yet.</div>';
          return;
        }
        notifList.innerHTML = items
          .map((n) => `
            <div class="wl-notif-item ${n.isRead ? "" : "is-unread"}">
              <i class="bi ${n.isRead ? "bi-bell text-muted" : "bi-bell-fill text-info"} mt-1" aria-hidden="true"></i>
              <div class="flex-grow-1">
                <div class="small fw-semibold text-white">${esc(n.title)}</div>
                <div class="small text-muted-wl">${esc(n.message)}</div>
              </div>
            </div>
          `)
          .join("");
      } catch (_err) {
        notifList.innerHTML = '<div class="small text-muted-wl">Unable to load notifications right now.</div>';
      }
    };

    const markAllBtn = document.getElementById("markAllReadBtn");
    if (markAllBtn) {
      markAllBtn.addEventListener("click", async () => {
        try {
          await window.WaitLessAPI.patch("/notifications/read-all");
          await loadNotifications();
          window.WaitLessUI.showToast("All notifications marked as read.", "success");
        } catch (err) {
          window.WaitLessUI.showToast(err.message, "danger");
        }
      });
    }

    await Promise.all([loadActiveAndAppointments(), loadNotifications()]);

    // Real-time Socket.IO updates
    if (window.WaitLessSocket) {
      window.WaitLessSocket.connect();
      window.WaitLessSocket.on("queue:updated", () => {
        loadActiveAndAppointments();
      });
      window.WaitLessSocket.on("notification:new", (notif) => {
        loadNotifications();
        if (notif && notif.title) {
          window.WaitLessUI.showToast(`${notif.title}: ${notif.message || ""}`, "info", 5500);
        }
      });
    }
  }

  document.addEventListener("DOMContentLoaded", () => {
    initSidebarDrawer();
    initCustomerDashboard();
  });
})(window, document);
