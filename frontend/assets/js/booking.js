/**
 * WaitLess – Live Appointment Booking Wizard (booking.js)
 */
(function (window, document) {
  "use strict";

  const esc = (v) => window.WaitLessAPI.escapeHtml(v);

  function populateSelect(selectEl, items, placeholder) {
    selectEl.innerHTML = "";
    const def = document.createElement("option");
    def.value = "";
    def.textContent = placeholder;
    selectEl.appendChild(def);
    items.forEach((item) => {
      const opt = document.createElement("option");
      opt.value = item.value;
      opt.textContent = item.label;
      selectEl.appendChild(opt);
    });
  }

  async function initBookingWizard() {
    const form = document.getElementById("bookingForm");
    if (!form || !window.WaitLessAPI) return;

    const orgSelect = document.getElementById("bookOrg");
    const deptSelect = document.getElementById("bookDept");
    const serviceSelect = document.getElementById("bookService");
    const dateInput = document.getElementById("bookDate");
    const notesInput = document.getElementById("bookNotes");
    const slotGrid = document.getElementById("bookingSlotGrid");
    const selectedSlotInput = document.getElementById("bookSlot");
    const feedback = document.getElementById("bookingFeedback");
    const confirmBtn = form.querySelector('button[type="submit"]');

    const sumOrg = document.getElementById("summaryOrg");
    const sumDept = document.getElementById("summaryDept");
    const sumService = document.getElementById("summaryService");
    const sumDate = document.getElementById("summaryDate");
    const sumSlot = document.getElementById("summarySlot");

    const params = new URLSearchParams(window.location.search);
    const today = new Date().toISOString().split("T")[0];
    dateInput.min = today;
    dateInput.value = today;

    let currentOrgData = { departments: [], services: [] };

    const updateStepper = () => {
      const checks = [
        Boolean(orgSelect.value),
        Boolean(deptSelect.value),
        Boolean(serviceSelect.value),
        Boolean(dateInput.value),
        Boolean(selectedSlotInput.value),
      ];
      const firstIncomplete = checks.indexOf(false);
      document.querySelectorAll("[data-step-pill]").forEach((pill, i) => {
        pill.classList.remove("is-done", "is-active");
        if (checks[i]) pill.classList.add("is-done");
        else if (i === firstIncomplete) pill.classList.add("is-active");
      });
    };

    const updateSummary = () => {
      if (sumOrg) sumOrg.textContent = orgSelect.options[orgSelect.selectedIndex]?.value ? orgSelect.options[orgSelect.selectedIndex].text : "Not selected";
      if (sumDept) sumDept.textContent = deptSelect.options[deptSelect.selectedIndex]?.value ? deptSelect.options[deptSelect.selectedIndex].text : "Not selected";
      if (sumService) sumService.textContent = serviceSelect.options[serviceSelect.selectedIndex]?.value ? serviceSelect.options[serviceSelect.selectedIndex].text : "Not selected";
      if (sumDate) sumDate.textContent = dateInput.value || "Not selected";
      if (sumSlot) sumSlot.textContent = selectedSlotInput.value || "Not selected";
      updateStepper();
    };

    const loadSlots = async () => {
      selectedSlotInput.value = "";
      if (!serviceSelect.value || !dateInput.value) {
        slotGrid.innerHTML = '<div class="small text-muted-wl">Select a service and date to load live available time slots.</div>';
        updateSummary();
        return;
      }

      slotGrid.innerHTML = '<div class="small text-muted-wl"><span class="wl-spinner me-2"></span>Checking slot availability…</div>';
      try {
        const res = await window.WaitLessAPI.get(
          `/appointments/slots?serviceId=${encodeURIComponent(serviceSelect.value)}&date=${encodeURIComponent(dateInput.value)}`,
          { skipAuth: true }
        );
        const slots = res.slots || [];
        if (!slots.length) {
          slotGrid.innerHTML = '<div class="small text-muted-wl">No time slots configured for this service.</div>';
          return;
        }
        slotGrid.innerHTML = slots
          .map(
            (s) => `
              <button
                type="button"
                class="wl-slot-btn"
                data-time-slot="${esc(s.timeSlot)}"
                aria-pressed="false"
                ${s.available ? "" : 'disabled title="Slot is full"'}
              >
                ${esc(s.timeSlot)}
                <div class="small" style="font-size:0.68rem;opacity:0.75;">${s.available ? `${s.remaining} left` : "Full"}</div>
              </button>
            `
          )
          .join("");

        slotGrid.querySelectorAll("[data-time-slot]").forEach((btn) => {
          btn.addEventListener("click", () => {
            slotGrid.querySelectorAll("[data-time-slot]").forEach((b) => {
              b.classList.remove("is-selected");
              b.setAttribute("aria-pressed", "false");
            });
            btn.classList.add("is-selected");
            btn.setAttribute("aria-pressed", "true");
            selectedSlotInput.value = btn.getAttribute("data-time-slot") || "";
            updateSummary();
          });
        });
      } catch (err) {
        slotGrid.innerHTML = `<div class="small text-danger">${esc(err.message)}</div>`;
      }
      updateSummary();
    };

    const loadOrgDetails = async (orgId, preDeptId = "", preServiceId = "") => {
      if (!orgId) {
        deptSelect.disabled = true;
        serviceSelect.disabled = true;
        populateSelect(deptSelect, [], "Select organization first");
        populateSelect(serviceSelect, [], "Select department first");
        await loadSlots();
        return;
      }

      try {
        const res = await window.WaitLessAPI.get(`/organizations/${encodeURIComponent(orgId)}`, { skipAuth: true });
        currentOrgData = {
          departments: res.departments || [],
          services: res.services || [],
        };
        deptSelect.disabled = false;
        populateSelect(
          deptSelect,
          currentOrgData.departments.map((d) => ({ value: d._id, label: d.name })),
          "Choose a department"
        );
        if (preDeptId) {
          deptSelect.value = preDeptId;
          filterServicesByDept(preDeptId, preServiceId);
          await loadSlots();
        } else {
          serviceSelect.disabled = true;
          populateSelect(serviceSelect, [], "Select department first");
          await loadSlots();
        }
      } catch (err) {
        window.WaitLessUI.showInlineAlert(feedback, err.message, "danger");
      }
      updateSummary();
    };

    const filterServicesByDept = (deptId, preServiceId = "") => {
      const filtered = currentOrgData.services.filter((s) => String(s.department) === String(deptId));
      serviceSelect.disabled = !filtered.length;
      populateSelect(
        serviceSelect,
        filtered.map((s) => ({
          value: s._id,
          label: `${s.name} (${s.estimatedDurationMinutes} min)`,
        })),
        filtered.length ? "Choose a service" : "No services in this department"
      );
      if (preServiceId) serviceSelect.value = preServiceId;
    };

    // Initial org load
    try {
      const res = await window.WaitLessAPI.get("/organizations", { skipAuth: true });
      const orgs = res.organizations || [];
      if (!orgs.length) {
        populateSelect(orgSelect, [], "No approved organizations available");
        window.WaitLessUI.showInlineAlert(feedback, "No approved organizations found in MongoDB yet.", "warning");
      } else {
        populateSelect(
          orgSelect,
          orgs.map((o) => ({ value: o._id, label: o.name })),
          "Choose an organization"
        );
        const preOrg = params.get("orgId");
        if (preOrg && orgs.some((o) => o._id === preOrg)) {
          orgSelect.value = preOrg;
          await loadOrgDetails(preOrg, params.get("deptId") || "", params.get("serviceId") || "");
        }
      }
    } catch (err) {
      populateSelect(orgSelect, [], "Backend unavailable");
      window.WaitLessUI.showInlineAlert(feedback, err.message, "warning");
    }

    orgSelect.addEventListener("change", () => loadOrgDetails(orgSelect.value));
    deptSelect.addEventListener("change", () => {
      filterServicesByDept(deptSelect.value);
      loadSlots();
    });
    serviceSelect.addEventListener("change", loadSlots);
    dateInput.addEventListener("change", loadSlots);

    form.addEventListener("submit", async (event) => {
      event.preventDefault();
      if (feedback) feedback.hidden = true;

      if (!window.WaitLessAPI.isAuthenticated()) {
        window.WaitLessUI.showInlineAlert(feedback, "Please login first to book an appointment and generate your digital token.", "warning");
        return;
      }

      if (!orgSelect.value || !deptSelect.value || !serviceSelect.value || !dateInput.value || !selectedSlotInput.value) {
        window.WaitLessUI.showInlineAlert(feedback, "Please select an organization, department, service, date, and available time slot.", "warning");
        return;
      }

      window.WaitLessUI.setButtonLoading(confirmBtn, true, "Booking…");
      try {
        const res = await window.WaitLessAPI.post("/appointments", {
          organizationId: orgSelect.value,
          departmentId: deptSelect.value,
          serviceId: serviceSelect.value,
          date: dateInput.value,
          timeSlot: selectedSlotInput.value,
          notes: notesInput ? notesInput.value.trim() : "",
        });

        window.WaitLessUI.showToast(`Booked! Digital Token: ${res.token.tokenCode}`, "success", 6000);
        window.location.href = `queue.html?tokenId=${encodeURIComponent(res.token._id)}`;
      } catch (err) {
        window.WaitLessUI.showInlineAlert(feedback, err.message, "danger");
        await loadSlots();
      } finally {
        window.WaitLessUI.setButtonLoading(confirmBtn, false);
      }
    });

    updateSummary();
  }

  document.addEventListener("DOMContentLoaded", initBookingWizard);
})(window, document);
