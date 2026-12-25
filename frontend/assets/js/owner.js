/**
 * WaitLess – Live Organization Owner Dashboard (owner.js)
 */
(function (window, document) {
  "use strict";

  const esc = (v) => window.WaitLessAPI.escapeHtml(v);
  let ownerChart = null;

  function renderOwnerChart(dailyTrend) {
    const canvas = document.getElementById("ownerAppointmentsChart");
    if (!canvas || typeof window.Chart !== "function") return;

    const labels = (dailyTrend || []).map((d) => d.dateKey.slice(5));
    const booked = (dailyTrend || []).map((d) => d.booked);
    const completed = (dailyTrend || []).map((d) => d.completed);

    if (ownerChart) ownerChart.destroy();
    ownerChart = new window.Chart(canvas, {
      type: "bar",
      data: {
        labels,
        datasets: [
          {
            label: "Completed",
            data: completed,
            backgroundColor: "rgba(6, 182, 212, 0.78)",
            borderRadius: 6,
          },
          {
            label: "Booked",
            data: booked,
            backgroundColor: "rgba(124, 58, 237, 0.65)",
            borderRadius: 6,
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

  async function initOwnerDashboard() {
    const root = document.getElementById("ownerMainContent");
    if (!root || !window.WaitLessAPI) return;

    const user = window.WaitLessAPI.requireAuth(["owner", "admin"]);
    if (!user) {
      window.WaitLessUI.showAuthRequiredBanner("ownerMainContent", "Sign in with an Organization Owner or Admin account to manage organizations.");
      return;
    }

    const subtitleEl = document.getElementById("ownerOrgSubtitle");
    const orgSelector = document.getElementById("ownerOrgSelect");
    const publicLink = document.getElementById("ownerPublicOrgLink");
    const addDeptSelect = document.getElementById("serviceDeptSelect");
    const counterDeptSelect = document.getElementById("counterDeptSelect");

    let myOrgs = [];
    let currentOrgId = null;

    const populateDeptSelects = (departments) => {
      [addDeptSelect, counterDeptSelect].forEach((sel) => {
        if (!sel) return;
        sel.innerHTML = departments.length
          ? departments.map((d) => `<option value="${esc(d._id)}">${esc(d.name)}</option>`).join("")
          : '<option value="">Create a department first</option>';
      });
    };

    const loadOrgView = async (orgId) => {
      if (!orgId) return;
      currentOrgId = orgId;
      if (publicLink) publicLink.href = `organization.html?id=${encodeURIComponent(orgId)}`;

      try {
        const [ovRes, detRes] = await Promise.all([
          window.WaitLessAPI.get(`/organizations/${encodeURIComponent(orgId)}/overview`),
          window.WaitLessAPI.get(`/organizations/${encodeURIComponent(orgId)}`, { skipAuth: true }),
        ]);

        const m = ovRes.metrics;
        const org = ovRes.organization;
        if (subtitleEl) subtitleEl.textContent = `${org.name} · ${window.WaitLessAPI.formatStatusLabel(org.approvalStatus)}`;

        const setText = (id, v) => {
          const el = document.getElementById(id);
          if (el) el.textContent = String(v);
        };
        setText("ownerKpiTotal", m.totalAppointments);
        setText("ownerKpiWaiting", m.waitingCustomers);
        setText("ownerKpiCompleted", m.completedAppointments);
        setText("ownerKpiCounters", m.activeCounters);

        renderOwnerChart(ovRes.dailyTrend);

        const queueEl = document.getElementById("ownerQueueOverview");
        if (queueEl) {
          const qItems = ovRes.queueOverview || [];
          queueEl.innerHTML = qItems.length
            ? qItems
                .map(
                  (q) => `
                    <div class="wl-card-subtle d-flex justify-content-between align-items-center">
                      <div>
                        <div class="fw-semibold text-white">${esc(q.departmentName)}</div>
                        <div class="small text-muted-wl">Serving ${esc(q.currentServingToken || "—")} &middot; ${q.waitingCount} waiting</div>
                      </div>
                      <span class="wl-badge ${q.waitingCount > 0 || q.currentServingToken ? "wl-badge-cyan" : "wl-badge-neutral"}">
                        ${q.waitingCount > 0 || q.currentServingToken ? "Active" : "Idle"}
                      </span>
                    </div>
                  `
                )
                .join("")
            : '<div class="small text-muted-wl">No departments created yet.</div>';
        }

        const departments = detRes.departments || [];
        const services = detRes.services || [];
        const counters = detRes.counters || [];
        const deptNameMap = new Map(departments.map((d) => [String(d._id), d.name]));

        populateDeptSelects(departments);

        const deptBody = document.getElementById("ownerDepartmentsBody");
        if (deptBody) {
          deptBody.innerHTML = departments.length
            ? departments
                .map((d) => {
                  const deptServices = services.filter((s) => String(s.department) === String(d._id)).map((s) => s.name);
                  return `
                    <tr>
                      <td class="text-white fw-semibold">${esc(d.name)} <span class="wl-badge wl-badge-cyan font-mono-wl ms-1">${esc(d.codePrefix)}</span></td>
                      <td>${deptServices.length ? esc(deptServices.join(", ")) : '<span class="text-muted-wl">None yet</span>'}</td>
                      <td><span class="wl-badge wl-badge-success">Active</span></td>
                    </tr>
                  `;
                })
                .join("")
            : '<tr><td colspan="3" class="text-center text-muted-wl py-3">No departments yet.</td></tr>';
        }

        const counterBody = document.getElementById("ownerCountersBody");
        if (counterBody) {
          counterBody.innerHTML = counters.length
            ? counters
                .map(
                  (c) => `
                    <tr>
                      <td class="text-white fw-semibold">${esc(c.name)}</td>
                      <td>${esc(c.assignedStaff?.fullName || "Unassigned")}</td>
                      <td>${esc(deptNameMap.get(String(c.department)) || "—")}</td>
                    </tr>
                  `
                )
                .join("")
            : '<tr><td colspan="3" class="text-center text-muted-wl py-3">No counters yet.</td></tr>';
        }

        if (window.WaitLessSocket) {
          window.WaitLessSocket.connect();
          window.WaitLessSocket.joinOrganization(orgId);
        }
      } catch (err) {
        if (err.status === 401) {
          window.WaitLessAPI.logout(true);
          return;
        }
        window.WaitLessUI.showToast(err.message, "danger");
      }
    };

    const loadMyOrganizations = async () => {
      try {
        const res = await window.WaitLessAPI.get("/organizations/mine");
        myOrgs = res.organizations || [];
        if (!myOrgs.length) {
          if (subtitleEl) subtitleEl.textContent = "Create your first organization to get started.";
          if (orgSelector) orgSelector.innerHTML = '<option value="">No organizations yet</option>';
          return;
        }
        if (orgSelector) {
          orgSelector.innerHTML = myOrgs
            .map((o) => `<option value="${esc(o._id)}">${esc(o.name)} (${esc(o.approvalStatus)})</option>`)
            .join("");
        }
        const targetId = currentOrgId && myOrgs.some((o) => o._id === currentOrgId) ? currentOrgId : myOrgs[0]._id;
        if (orgSelector) orgSelector.value = targetId;
        await loadOrgView(targetId);
      } catch (err) {
        if (err.status === 401) {
          window.WaitLessAPI.logout(true);
          return;
        }
        window.WaitLessUI.showToast(err.message, "danger");
      }
    };

    if (orgSelector) {
      orgSelector.addEventListener("change", () => loadOrgView(orgSelector.value));
    }

    // Create Department form
    const deptForm = document.getElementById("createDepartmentForm");
    if (deptForm) {
      deptForm.addEventListener("submit", async (e) => {
        e.preventDefault();
        if (!currentOrgId) return window.WaitLessUI.showToast("Create or select an organization first.", "warning");
        try {
          await window.WaitLessAPI.post(`/organizations/${encodeURIComponent(currentOrgId)}/departments`, {
            name: document.getElementById("deptNameInput").value.trim(),
            codePrefix: document.getElementById("deptPrefixInput").value.trim(),
            description: document.getElementById("deptDescInput").value.trim(),
          });
          deptForm.reset();
          window.WaitLessUI.showToast("Department created.", "success");
          await loadOrgView(currentOrgId);
        } catch (err) {
          window.WaitLessUI.showToast(err.message, "danger");
        }
      });
    }

    // Create Service form
    const serviceForm = document.getElementById("createServiceForm");
    if (serviceForm) {
      serviceForm.addEventListener("submit", async (e) => {
        e.preventDefault();
        if (!currentOrgId) return window.WaitLessUI.showToast("Create or select an organization first.", "warning");
        try {
          await window.WaitLessAPI.post(`/organizations/${encodeURIComponent(currentOrgId)}/services`, {
            department: document.getElementById("serviceDeptSelect").value,
            name: document.getElementById("serviceNameInput").value.trim(),
            estimatedDurationMinutes: Number(document.getElementById("serviceDurationInput").value) || 15,
            maxPerSlot: Number(document.getElementById("serviceMaxInput").value) || 2,
          });
          serviceForm.reset();
          window.WaitLessUI.showToast("Service added.", "success");
          await loadOrgView(currentOrgId);
        } catch (err) {
          window.WaitLessUI.showToast(err.message, "danger");
        }
      });
    }

    // Create Counter form
    const counterForm = document.getElementById("createCounterForm");
    if (counterForm) {
      counterForm.addEventListener("submit", async (e) => {
        e.preventDefault();
        if (!currentOrgId) return window.WaitLessUI.showToast("Create or select an organization first.", "warning");
        try {
          await window.WaitLessAPI.post(`/organizations/${encodeURIComponent(currentOrgId)}/counters`, {
            department: document.getElementById("counterDeptSelect").value,
            name: document.getElementById("counterNameInput").value.trim(),
          });
          counterForm.reset();
          window.WaitLessUI.showToast("Counter created.", "success");
          await loadOrgView(currentOrgId);
        } catch (err) {
          window.WaitLessUI.showToast(err.message, "danger");
        }
      });
    }

    // Create Organization form (modal)
    const orgForm = document.getElementById("createOrgForm");
    if (orgForm) {
      orgForm.addEventListener("submit", async (e) => {
        e.preventDefault();
        try {
          const res = await window.WaitLessAPI.post("/organizations", {
            name: document.getElementById("newOrgName").value.trim(),
            category: document.getElementById("newOrgCategory").value,
            description: document.getElementById("newOrgDesc").value.trim(),
            address: { city: document.getElementById("newOrgCity").value.trim() },
          });
          orgForm.reset();
          currentOrgId = res.organization._id;
          window.WaitLessUI.showToast(res.message, "success");
          const modalEl = document.getElementById("createOrgModal");
          if (modalEl && window.bootstrap) {
            const inst = window.bootstrap.Modal.getInstance(modalEl);
            if (inst) inst.hide();
          }
          await loadMyOrganizations();
        } catch (err) {
          window.WaitLessUI.showToast(err.message, "danger");
        }
      });
    }

    await loadMyOrganizations();

    if (window.WaitLessSocket) {
      window.WaitLessSocket.on("queue:updated", () => {
        if (currentOrgId) loadOrgView(currentOrgId);
      });
    }
  }

  document.addEventListener("DOMContentLoaded", initOwnerDashboard);
})(window, document);
