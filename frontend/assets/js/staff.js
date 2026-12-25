/**
 * WaitLess – Live Staff Queue Control Dashboard (staff.js)
 */
(function (window, document) {
  "use strict";

  const esc = (v) => window.WaitLessAPI.escapeHtml(v);

  async function initStaffDashboard() {
    const root = document.getElementById("staffMainContent");
    if (!root || !window.WaitLessAPI) return;

    const user = window.WaitLessAPI.requireAuth(["staff", "owner", "admin"]);
    if (!user) {
      window.WaitLessUI.showAuthRequiredBanner("staffMainContent", "Sign in with a Staff, Owner, or Admin account to manage live queues.");
      return;
    }

    const subtitleEl = document.getElementById("staffSubtitle");
    const profileName = document.getElementById("staffProfileName");
    const profileMeta = document.getElementById("staffProfileMeta");
    const deptSelect = document.getElementById("staffDeptSelect");
    const counterSelect = document.getElementById("staffCounterSelect");
    const currentCodeEl = document.getElementById("staffCurrentTokenCode");
    const currentMetaEl = document.getElementById("staffCurrentTokenMeta");
    const currentStatusEl = document.getElementById("staffCurrentStatus");
    const waitingCountEl = document.getElementById("staffWaitingCount");
    const waitingListEl = document.getElementById("staffWaitingList");
    const todaysBodyEl = document.getElementById("staffTodaysBody");

    if (profileName) profileName.textContent = user.fullName;
    if (profileMeta) profileMeta.textContent = `${user.email} · ${window.WaitLessAPI.formatStatusLabel(user.role)}`;

    let orgId = user.organization ? String(user.organization._id || user.organization) : null;
    let activeDeptId = null;
    let currentToken = null;
    let allCounters = [];

    const loadQueueAndAppointments = async () => {
      if (!activeDeptId || !orgId) return;
      try {
        const [qRes, aRes] = await Promise.all([
          window.WaitLessAPI.get(`/queue/department/${encodeURIComponent(activeDeptId)}`),
          window.WaitLessAPI.get(`/appointments/organization/${encodeURIComponent(orgId)}`),
        ]);

        currentToken = qRes.currentServing || null;
        if (currentCodeEl) currentCodeEl.textContent = currentToken ? currentToken.tokenCode : "—";
        if (currentMetaEl) {
          currentMetaEl.textContent = currentToken
            ? `${currentToken.service?.name || "Service"} · ${currentToken.customer?.fullName || "Visitor"}`
            : "No token currently called or serving.";
        }
        if (currentStatusEl) {
          currentStatusEl.className = `wl-badge ${currentToken ? window.WaitLessAPI.statusBadgeClass(currentToken.status) : "wl-badge-neutral"}`;
          currentStatusEl.textContent = currentToken ? window.WaitLessAPI.formatStatusLabel(currentToken.status) : "Idle";
        }

        const waiting = qRes.waiting || [];
        if (waitingCountEl) waitingCountEl.textContent = `${waiting.length} waiting`;
        if (waitingListEl) {
          waitingListEl.innerHTML = waiting.length
            ? waiting
                .map(
                  (t, i) => `
                    <div class="wl-card-subtle d-flex justify-content-between align-items-center">
                      <div>
                        <div class="font-mono-wl fw-bold text-white">${esc(t.tokenCode)}</div>
                        <div class="small text-muted-wl">${esc(t.service?.name || "")} · ${esc(t.customer?.fullName || "Visitor")}</div>
                      </div>
                      <span class="wl-badge ${i === 0 ? "wl-badge-warning" : "wl-badge-neutral"}">${i === 0 ? "Next" : "Waiting"}</span>
                    </div>
                  `
                )
                .join("")
            : '<div class="small text-muted-wl">Queue is currently empty.</div>';
        }

        const appts = aRes.appointments || [];
        if (todaysBodyEl) {
          todaysBodyEl.innerHTML = appts.length
            ? appts
                .map(
                  (a) => `
                    <tr>
                      <td class="font-mono-wl text-info fw-bold">${esc(a.tokenCode || "—")}</td>
                      <td class="text-white">${esc(a.customer?.fullName || "—")}</td>
                      <td>${esc(a.service?.name || "—")}</td>
                      <td>${esc(a.timeSlot)}</td>
                      <td><span class="wl-badge ${window.WaitLessAPI.statusBadgeClass(a.status)}">${esc(window.WaitLessAPI.formatStatusLabel(a.status))}</span></td>
                    </tr>
                  `
                )
                .join("")
            : '<tr><td colspan="5" class="text-center text-muted-wl py-3">No appointments scheduled for today.</td></tr>';
        }
      } catch (err) {
        if (err.status === 401) {
          window.WaitLessAPI.logout(true);
          return;
        }
        window.WaitLessUI.showToast(err.message, "danger");
      }
    };

    const loadCountersForDept = (deptId) => {
      if (!counterSelect) return;
      const filtered = allCounters.filter((c) => String(c.department) === String(deptId));
      counterSelect.innerHTML = filtered.length
        ? filtered.map((c) => `<option value="${esc(c._id)}">${esc(c.name)}</option>`).join("")
        : '<option value="">No specific counter</option>';
    };

    try {
      if (!orgId) {
        const list = await window.WaitLessAPI.get(
          user.role === "owner" || user.role === "admin" ? "/organizations/mine" : "/organizations"
        );
        if (list.organizations && list.organizations.length) {
          orgId = list.organizations[0]._id;
        }
      }

      if (!orgId) {
        if (subtitleEl) subtitleEl.textContent = "No organization assigned to this account yet.";
        return;
      }

      const det = await window.WaitLessAPI.get(`/organizations/${encodeURIComponent(orgId)}`, { skipAuth: true });
      const depts = det.departments || [];
      allCounters = det.counters || [];
      if (subtitleEl) subtitleEl.textContent = det.organization.name;

      if (deptSelect) {
        deptSelect.innerHTML = depts.length
          ? depts.map((d) => `<option value="${esc(d._id)}">${esc(d.name)}</option>`).join("")
          : '<option value="">No departments yet</option>';
      }

      if (depts.length) {
        activeDeptId = depts[0]._id;
        loadCountersForDept(activeDeptId);
        await loadQueueAndAppointments();

        if (window.WaitLessSocket) {
          window.WaitLessSocket.connect();
          window.WaitLessSocket.joinOrganization(orgId);
          window.WaitLessSocket.joinDepartment(activeDeptId);
          window.WaitLessSocket.on("queue:updated", () => loadQueueAndAppointments());
        }
      }

      if (deptSelect) {
        deptSelect.addEventListener("change", () => {
          activeDeptId = deptSelect.value;
          loadCountersForDept(activeDeptId);
          if (window.WaitLessSocket && activeDeptId) {
            window.WaitLessSocket.joinDepartment(activeDeptId);
          }
          loadQueueAndAppointments();
        });
      }
    } catch (err) {
      window.WaitLessUI.showToast(err.message, "danger");
    }

    // Call Next button
    const callNextBtn = document.getElementById("btnCallNext");
    if (callNextBtn) {
      callNextBtn.addEventListener("click", async () => {
        if (!activeDeptId) return window.WaitLessUI.showToast("Select a department first.", "warning");
        window.WaitLessUI.setButtonLoading(callNextBtn, true, "Calling…");
        try {
          const counterId = counterSelect && counterSelect.value ? counterSelect.value : undefined;
          const res = await window.WaitLessAPI.post(
            `/queue/department/${encodeURIComponent(activeDeptId)}/call-next`,
            { counterId }
          );
          window.WaitLessUI.showToast(res.message, "success");
          await loadQueueAndAppointments();
        } catch (err) {
          window.WaitLessUI.showToast(err.message, "warning");
        } finally {
          window.WaitLessUI.setButtonLoading(callNextBtn, false);
        }
      });
    }

    // Status action buttons
    document.querySelectorAll("[data-token-action]").forEach((btn) => {
      btn.addEventListener("click", async () => {
        if (!currentToken || !currentToken._id) {
          window.WaitLessUI.showToast("Call a token first before changing its status.", "warning");
          return;
        }
        const action = btn.getAttribute("data-token-action");
        window.WaitLessUI.setButtonLoading(btn, true, "…");
        try {
          const res = await window.WaitLessAPI.patch(
            `/queue/tokens/${encodeURIComponent(currentToken._id)}/status`,
            { status: action }
          );
          window.WaitLessUI.showToast(res.message, "success");
          await loadQueueAndAppointments();
        } catch (err) {
          window.WaitLessUI.showToast(err.message, "danger");
        } finally {
          window.WaitLessUI.setButtonLoading(btn, false);
        }
      });
    });
  }

  document.addEventListener("DOMContentLoaded", initStaffDashboard);
})(window, document);
