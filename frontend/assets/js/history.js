/**
 * WaitLess – Live Appointment History Page (history.js)
 */
(function (window, document) {
  "use strict";

  const esc = (v) => window.WaitLessAPI.escapeHtml(v);

  async function initHistoryPage() {
    const tbody = document.getElementById("historyTableBody");
    if (!tbody || !window.WaitLessAPI) return;

    const user = window.WaitLessAPI.requireAuth();
    if (!user) {
      window.WaitLessUI.showAuthRequiredBanner("mainContent", "Sign in to view your appointment history.");
      return;
    }

    const searchInput = document.getElementById("historySearch");
    const chipButtons = document.querySelectorAll("[data-status-filter]");
    const countLabel = document.getElementById("historyCountLabel");
    let allAppointments = [];
    let activeStatus = "all";

    const renderRows = () => {
      const q = searchInput ? searchInput.value.trim().toLowerCase() : "";
      const filtered = allAppointments.filter((a) => {
        const matchesStatus =
          activeStatus === "all" ||
          (activeStatus === "upcoming" && ["scheduled", "checked_in", "in_progress"].includes(a.status)) ||
          a.status === activeStatus;
        const text = `${a.organization?.name || ""} ${a.service?.name || ""} ${a.tokenCode || ""} ${a.dateKey || ""}`.toLowerCase();
        return matchesStatus && (!q || text.includes(q));
      });

      if (countLabel) {
        countLabel.textContent = `${filtered.length} appointment${filtered.length === 1 ? "" : "s"} shown`;
      }

      if (!filtered.length) {
        tbody.innerHTML = '<tr><td colspan="7" class="text-center text-muted-wl py-4">No matching appointments found.</td></tr>';
        return;
      }

      tbody.innerHTML = filtered
        .map((a) => {
          const canCancel = ["scheduled", "checked_in"].includes(a.status);
          return `
            <tr>
              <td class="text-white fw-semibold">${esc(a.organization?.name || "—")}</td>
              <td>${esc(a.service?.name || "—")}</td>
              <td class="font-mono-wl">${esc(a.dateKey)}</td>
              <td>${esc(a.timeSlot)}</td>
              <td class="font-mono-wl text-info">${a.token?._id ? `<a href="queue.html?tokenId=${encodeURIComponent(a.token._id)}">${esc(a.tokenCode)}</a>` : esc(a.tokenCode || "—")}</td>
              <td><span class="wl-badge ${window.WaitLessAPI.statusBadgeClass(a.status)}">${esc(window.WaitLessAPI.formatStatusLabel(a.status))}</span></td>
              <td>
                ${canCancel ? `<button type="button" class="btn-wl-danger btn-wl-sm" data-cancel-id="${esc(a._id)}">Cancel</button>` : '<span class="small text-muted-wl">—</span>'}
              </td>
            </tr>
          `;
        })
        .join("");

      tbody.querySelectorAll("[data-cancel-id]").forEach((btn) => {
        btn.addEventListener("click", async () => {
          const id = btn.getAttribute("data-cancel-id");
          window.WaitLessUI.setButtonLoading(btn, true, "…");
          try {
            await window.WaitLessAPI.patch(`/appointments/${encodeURIComponent(id)}/cancel`, {
              reason: "Cancelled by customer",
            });
            window.WaitLessUI.showToast("Appointment cancelled.", "success");
            await loadAppointments();
          } catch (err) {
            window.WaitLessUI.showToast(err.message, "danger");
            window.WaitLessUI.setButtonLoading(btn, false);
          }
        });
      });
    };

    const loadAppointments = async () => {
      tbody.innerHTML = '<tr><td colspan="7" class="text-center text-muted-wl py-4"><span class="wl-spinner me-2"></span>Loading appointments…</td></tr>';
      try {
        const res = await window.WaitLessAPI.get("/appointments/mine");
        allAppointments = res.appointments || [];
        renderRows();
      } catch (err) {
        if (err.status === 401) {
          window.WaitLessAPI.logout(true);
          return;
        }
        tbody.innerHTML = `<tr><td colspan="7" class="text-center text-danger py-4">${esc(err.message)}</td></tr>`;
      }
    };

    if (searchInput) searchInput.addEventListener("input", renderRows);
    chipButtons.forEach((btn) => {
      btn.addEventListener("click", () => {
        chipButtons.forEach((b) => {
          b.classList.remove("active");
          b.setAttribute("aria-pressed", "false");
        });
        btn.classList.add("active");
        btn.setAttribute("aria-pressed", "true");
        activeStatus = btn.getAttribute("data-status-filter") || "all";
        renderRows();
      });
    });

    await loadAppointments();
  }

  document.addEventListener("DOMContentLoaded", initHistoryPage);
})(window, document);
