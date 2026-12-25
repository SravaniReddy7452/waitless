/**
 * WaitLess – Real-Time Queue Tracking Page (queue.js)
 * ----------------------------------------------------------------------------
 * Fetches live token data from GET /api/queue/tokens/:tokenId and listens for
 * Socket.IO "queue:updated" events to refresh instantly.
 */
(function (window, document) {
  "use strict";

  const esc = (v) => window.WaitLessAPI.escapeHtml(v);

  function renderTimeline(status) {
    const timelineEl = document.getElementById("queueTimeline");
    if (!timelineEl) return;

    const order = ["waiting", "called", "serving", "completed"];
    const idx = status === "skipped" || status === "no_show" || status === "cancelled"
      ? -1
      : order.indexOf(status);

    const steps = [
      { label: "Appointment Booked", sub: "Digital token generated", icon: "bi-check-lg", done: true, current: false },
      { label: "Waiting in Queue", sub: "Queued for service desk", icon: "bi-hourglass-split", done: idx > 0, current: status === "waiting" },
      { label: "Called to Counter", sub: "Head to assigned desk", icon: "bi-megaphone", done: idx > 1, current: status === "called" || status === "serving" },
      { label: "Service Completed", sub: "Saved to appointment history", icon: "bi-patch-check", done: status === "completed", current: false },
    ];

    timelineEl.innerHTML = steps
      .map(
        (s) => `
          <div class="wl-queue-step ${s.done ? "is-complete" : ""} ${s.current ? "is-current" : ""}">
            <span class="wl-queue-step-dot" aria-hidden="true"><i class="bi ${s.icon}"></i></span>
            <div>
              <div class="fw-semibold ${s.done || s.current ? "text-white" : "text-muted-wl"} small">${esc(s.label)}</div>
              <div class="small text-muted-wl">${esc(s.sub)}</div>
            </div>
          </div>
        `
      )
      .join("");
  }

  async function initQueuePage() {
    const contentEl = document.getElementById("queueMainGrid");
    if (!contentEl || !window.WaitLessAPI) return;

    const user = window.WaitLessAPI.requireAuth();
    if (!user) {
      window.WaitLessUI.showAuthRequiredBanner("queueMainGrid", "Sign in to track your live digital token.");
      return;
    }

    const params = new URLSearchParams(window.location.search);
    let tokenId = params.get("tokenId");

    try {
      if (!tokenId) {
        const mine = await window.WaitLessAPI.get("/appointments/mine");
        const active = (mine.appointments || []).find(
          (a) => a.token && a.token._id && ["scheduled", "checked_in", "in_progress"].includes(a.status)
        );
        if (!active) {
          contentEl.innerHTML = `
            <div class="col-12">
              <div class="wl-card text-center py-5">
                <i class="bi bi-ticket-perforated text-info fs-1 d-block mb-3"></i>
                <h2 class="h4 mb-2">No Active Digital Token</h2>
                <p class="text-muted-wl mb-4">Book an appointment to generate a live queue token.</p>
                <a href="booking.html" class="btn-wl-primary">Book Appointment</a>
              </div>
            </div>
          `;
          return;
        }
        tokenId = active.token._id;
      }

      const loadToken = async () => {
        const res = await window.WaitLessAPI.get(`/queue/tokens/${encodeURIComponent(tokenId)}`);
        const tok = res.token;
        const q = res.queue;

        const tokenEl = document.getElementById("activeTokenNumber");
        const statusEl = document.getElementById("tokenStatusBadge");
        const servingEl = document.getElementById("currentServingToken");
        const posEl = document.getElementById("queuePositionValue");
        const waitEl = document.getElementById("estimatedWaitValue");
        const progressEl = document.getElementById("queueProgressBar");
        const pctLabel = document.getElementById("queueProgressPct");
        const infoEl = document.getElementById("appointmentInfoList");

        if (tokenEl) tokenEl.textContent = q.tokenCode;
        if (statusEl) {
          statusEl.className = `wl-badge ${window.WaitLessAPI.statusBadgeClass(q.status)}`;
          statusEl.textContent = window.WaitLessAPI.formatStatusLabel(q.status);
        }
        if (servingEl) servingEl.textContent = q.currentServingToken || "—";
        if (posEl) posEl.textContent = q.queuePosition > 0 ? `#${q.queuePosition}` : "—";
        if (waitEl) waitEl.textContent = q.estimatedWaitMinutes > 0 ? `~${q.estimatedWaitMinutes}m` : "0m";
        if (progressEl) {
          progressEl.style.width = `${q.progressPercent}%`;
          progressEl.setAttribute("aria-valuenow", String(q.progressPercent));
        }
        if (pctLabel) pctLabel.textContent = `${q.progressPercent}%`;

        if (infoEl) {
          infoEl.innerHTML = `
            <dt class="col-5 text-muted-wl">Organization</dt>
            <dd class="col-7 text-white mb-2">${esc(tok.organization?.name || "—")}</dd>
            <dt class="col-5 text-muted-wl">Department</dt>
            <dd class="col-7 text-white mb-2">${esc(tok.department?.name || "—")}</dd>
            <dt class="col-5 text-muted-wl">Service</dt>
            <dd class="col-7 text-white mb-2">${esc(tok.service?.name || "—")}</dd>
            <dt class="col-5 text-muted-wl">Counter</dt>
            <dd class="col-7 text-white mb-2">${esc(tok.counter?.name || "Assigned when called")}</dd>
            <dt class="col-5 text-muted-wl">Date &amp; Slot</dt>
            <dd class="col-7 text-info font-mono-wl mb-0">${esc(tok.appointment?.dateKey || tok.dateKey)} · ${esc(tok.appointment?.timeSlot || "")}</dd>
          `;
        }

        renderTimeline(q.status);
      };

      await loadToken();

      const copyBtn = document.getElementById("copyTokenBtn");
      if (copyBtn) {
        copyBtn.addEventListener("click", async () => {
          const code = document.getElementById("activeTokenNumber")?.textContent.trim() || "";
          if (!code || code === "—") return;
          try {
            await navigator.clipboard.writeText(code);
            window.WaitLessUI.showToast(`Token "${code}" copied.`, "success");
          } catch (_err) {
            window.WaitLessUI.showToast(`Token number: ${code}`, "info");
          }
        });
      }

      if (window.WaitLessSocket) {
        window.WaitLessSocket.connect();
        window.WaitLessSocket.joinToken(tokenId);
        window.WaitLessSocket.on("queue:updated", () => {
          loadToken().catch(() => {});
          window.WaitLessUI.showToast("Queue status updated in real time.", "info", 3000);
        });
      }
    } catch (err) {
      if (err.status === 401) {
        window.WaitLessAPI.logout(true);
        return;
      }
      contentEl.innerHTML = `<div class="col-12"><div class="wl-alert wl-alert-danger"><i class="bi bi-x-circle-fill"></i><div>${esc(err.message)}</div></div></div>`;
    }
  }

  document.addEventListener("DOMContentLoaded", initQueuePage);
})(window, document);
