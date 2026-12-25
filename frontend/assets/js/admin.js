/**
 * WaitLess – Live Admin Console (admin.js)
 */
(function (window, document) {
  "use strict";

  const esc = (v) => window.WaitLessAPI.escapeHtml(v);
  let trendChart = null;
  let categoryChart = null;

  function renderCharts(dailyTrend, byCategory) {
    if (typeof window.Chart !== "function") return;

    const trendCanvas = document.getElementById("adminTrendChart");
    if (trendCanvas) {
      if (trendChart) trendChart.destroy();
      trendChart = new window.Chart(trendCanvas, {
        type: "line",
        data: {
          labels: (dailyTrend || []).map((d) => d.dateKey.slice(5)),
          datasets: [
            {
              label: "Appointments",
              data: (dailyTrend || []).map((d) => d.booked),
              borderColor: "#67e8f9",
              backgroundColor: "rgba(6, 182, 212, 0.16)",
              fill: true,
              tension: 0.35,
            },
            {
              label: "Completed",
              data: (dailyTrend || []).map((d) => d.completed),
              borderColor: "#a78bfa",
              backgroundColor: "rgba(124, 58, 237, 0.12)",
              fill: true,
              tension: 0.35,
            },
          ],
        },
        options: {
          responsive: true,
          maintainAspectRatio: false,
          plugins: {
            legend: { labels: { color: "#cbd5e1" } },
            tooltip: { backgroundColor: "#0f172a", titleColor: "#f8fafc", bodyColor: "#cbd5e1" },
          },
          scales: {
            x: { ticks: { color: "#94a3b8" }, grid: { color: "rgba(148,163,184,0.08)" } },
            y: { ticks: { color: "#94a3b8", precision: 0 }, grid: { color: "rgba(148,163,184,0.08)" }, beginAtZero: true },
          },
        },
      });
    }

    const catCanvas = document.getElementById("adminCategoryChart");
    if (catCanvas) {
      if (categoryChart) categoryChart.destroy();
      const rows = byCategory && byCategory.length ? byCategory : [];
      categoryChart = new window.Chart(catCanvas, {
        type: "doughnut",
        data: {
          labels: rows.length
            ? rows.map((r) => window.WaitLessAPI.categoryLabel(r._id))
            : ["No organizations"],
          datasets: [
            {
              data: rows.length ? rows.map((r) => r.count) : [1],
              backgroundColor: rows.length
                ? ["#7c3aed", "#06b6d4", "#6366f1", "#10b981", "#f59e0b", "#f43f5e"]
                : ["rgba(148,163,184,0.2)"],
              borderColor: "#0b1124",
              borderWidth: 2,
            },
          ],
        },
        options: {
          responsive: true,
          maintainAspectRatio: false,
          plugins: {
            legend: { position: "bottom", labels: { color: "#cbd5e1", padding: 14 } },
          },
        },
      });
    }
  }

  async function initAdminDashboard() {
    const root = document.getElementById("adminMainContent");
    if (!root || !window.WaitLessAPI) return;

    const user = window.WaitLessAPI.requireAuth(["admin"]);
    if (!user) {
      window.WaitLessUI.showAuthRequiredBanner("adminMainContent", "Sign in with an Admin account to access platform management.");
      return;
    }

    const setText = (id, v) => {
      const el = document.getElementById(id);
      if (el) el.textContent = String(v);
    };

    const loadAll = async () => {
      try {
        const [ovRes, orgsRes, usersRes, compRes] = await Promise.all([
          window.WaitLessAPI.get("/admin/overview"),
          window.WaitLessAPI.get("/admin/organizations"),
          window.WaitLessAPI.get("/admin/users"),
          window.WaitLessAPI.get("/admin/complaints"),
        ]);

        const m = ovRes.metrics;
        setText("adminKpiUsers", m.totalUsers);
        setText("adminKpiOrgs", m.totalOrganizations);
        setText("adminKpiPending", m.pendingOrganizations);
        setText("adminKpiAppointments", m.totalAppointments);
        setText("adminKpiQueues", m.activeQueues);
        setText("adminKpiCompleted", m.completedAppointments);

        renderCharts(ovRes.dailyTrend, ovRes.organizationsByCategory);

        // Organizations Approval Table
        const orgBody = document.getElementById("adminOrgsBody");
        if (orgBody) {
          const orgs = orgsRes.organizations || [];
          orgBody.innerHTML = orgs.length
            ? orgs
                .map(
                  (o) => `
                    <tr>
                      <td class="text-white fw-semibold">${esc(o.name)}</td>
                      <td>${esc(window.WaitLessAPI.categoryLabel(o.category))}</td>
                      <td>${esc(o.owner?.fullName || "—")}</td>
                      <td><span class="wl-badge ${window.WaitLessAPI.statusBadgeClass(o.approvalStatus)}">${esc(window.WaitLessAPI.formatStatusLabel(o.approvalStatus))}</span></td>
                      <td>
                        <div class="d-flex gap-2">
                          <button type="button" class="btn-wl-cyan btn-wl-sm" data-org-decision="approved" data-org-id="${esc(o._id)}">Approve</button>
                          <button type="button" class="btn-wl-danger btn-wl-sm" data-org-decision="rejected" data-org-id="${esc(o._id)}">Reject</button>
                        </div>
                      </td>
                    </tr>
                  `
                )
                .join("")
            : '<tr><td colspan="5" class="text-center text-muted-wl py-3">No organizations registered yet.</td></tr>';

          orgBody.querySelectorAll("[data-org-decision]").forEach((btn) => {
            btn.addEventListener("click", async () => {
              const id = btn.getAttribute("data-org-id");
              const status = btn.getAttribute("data-org-decision");
              try {
                await window.WaitLessAPI.patch(`/admin/organizations/${encodeURIComponent(id)}/approval`, { status });
                window.WaitLessUI.showToast(`Organization ${status}.`, "success");
                await loadAll();
              } catch (err) {
                window.WaitLessUI.showToast(err.message, "danger");
              }
            });
          });
        }

        // Users Table
        const usersBody = document.getElementById("adminUsersBody");
        if (usersBody) {
          const users = usersRes.users || [];
          usersBody.innerHTML = users.length
            ? users
                .map(
                  (u) => `
                    <tr>
                      <td>
                        <div class="text-white fw-semibold">${esc(u.fullName)}</div>
                        <div class="small text-muted-wl">${esc(u.email)}</div>
                      </td>
                      <td><span class="wl-badge wl-badge-violet">${esc(window.WaitLessAPI.formatStatusLabel(u.role))}</span></td>
                      <td><span class="wl-badge ${u.isActive ? "wl-badge-success" : "wl-badge-danger"}">${u.isActive ? "Active" : "Inactive"}</span></td>
                    </tr>
                  `
                )
                .join("")
            : '<tr><td colspan="3" class="text-center text-muted-wl py-3">No users found.</td></tr>';
        }

        // Complaints List
        const compList = document.getElementById("adminComplaintsList");
        if (compList) {
          const complaints = compRes.complaints || [];
          compList.innerHTML = complaints.length
            ? complaints
                .map(
                  (c) => `
                    <div class="wl-card-subtle d-flex justify-content-between align-items-start gap-2">
                      <div>
                        <div class="small fw-semibold text-white">${esc(c.subject)}</div>
                        <div class="small text-muted-wl">${esc(c.description)}</div>
                        <div class="small text-muted-wl mt-1">By: ${esc(c.submittedBy?.fullName || "User")}</div>
                      </div>
                      <span class="wl-badge ${window.WaitLessAPI.statusBadgeClass(c.status)}">${esc(window.WaitLessAPI.formatStatusLabel(c.status))}</span>
                    </div>
                  `
                )
                .join("")
            : '<div class="small text-muted-wl">No complaints submitted.</div>';
        }
      } catch (err) {
        if (err.status === 401) {
          window.WaitLessAPI.logout(true);
          return;
        }
        window.WaitLessUI.showToast(err.message, "danger");
      }
    };

    await loadAll();
  }

  document.addEventListener("DOMContentLoaded", initAdminDashboard);
})(window, document);
