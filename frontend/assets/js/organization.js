/**
 * WaitLess – Live Organization Details Page (organization.js)
 */
(function (window, document) {
  "use strict";

  const esc = (v) => window.WaitLessAPI.escapeHtml(v);

  async function initOrganizationPage() {
    const root = document.getElementById("organizationDetailsRoot");
    if (!root || !window.WaitLessAPI) return;

    const params = new URLSearchParams(window.location.search);
    let orgId = params.get("id");

    try {
      if (!orgId) {
        const listRes = await window.WaitLessAPI.get("/organizations", { skipAuth: true });
        const orgs = listRes.organizations || [];
        if (!orgs.length) {
          root.innerHTML = `
            <div class="wl-card text-center py-5">
              <i class="bi bi-building text-info fs-1 d-block mb-3"></i>
              <h1 class="h4 mb-2">No Approved Organizations Yet</h1>
              <p class="text-muted-wl mb-3">Seed the database or create &amp; approve an organization to view details here.</p>
              <a href="dashboard.html" class="btn-wl-secondary">Back to Dashboard</a>
            </div>
          `;
          return;
        }
        orgId = orgs[0]._id;
      }

      const res = await window.WaitLessAPI.get(`/organizations/${encodeURIComponent(orgId)}`, { skipAuth: true });
      const { organization: org, departments = [], services = [] } = res;
      const addr = org.address || {};
      const addressLine = [addr.street, addr.city, addr.state, addr.postalCode].filter(Boolean).join(", ") || "Address not provided";
      const deptMap = new Map(departments.map((d) => [String(d._id), d.name]));

      document.title = `${org.name} – WaitLess`;

      root.innerHTML = `
        <section class="wl-org-hero mb-4">
          <div class="row align-items-center g-4">
            <div class="col-lg-8">
              <div class="d-flex flex-column flex-sm-row align-items-sm-center gap-3">
                <div class="wl-org-emblem" aria-hidden="true"><i class="bi bi-building"></i></div>
                <div>
                  <div class="d-flex flex-wrap align-items-center gap-2 mb-2">
                    <span class="wl-badge wl-badge-violet">${esc(window.WaitLessAPI.categoryLabel(org.category))}</span>
                    <span class="wl-badge ${window.WaitLessAPI.statusBadgeClass(org.approvalStatus)}">${esc(window.WaitLessAPI.formatStatusLabel(org.approvalStatus))}</span>
                  </div>
                  <h1 class="h2 mb-1">${esc(org.name)}</h1>
                  <p class="text-secondary-wl mb-0"><i class="bi bi-geo-alt text-info me-1"></i>${esc(addressLine)}</p>
                </div>
              </div>
              ${org.description ? `<p class="text-secondary-wl mt-3 mb-0">${esc(org.description)}</p>` : ""}
            </div>
            <div class="col-lg-4 text-lg-end">
              <a href="booking.html?orgId=${encodeURIComponent(org._id)}" class="btn-wl-primary btn-wl-lg">
                <i class="bi bi-calendar-check"></i> Book Appointment
              </a>
            </div>
          </div>
        </section>

        <div class="row g-4">
          <div class="col-lg-8">
            <section class="wl-card mb-4">
              <h2 class="h4 mb-3">Departments</h2>
              ${departments.length ? `
                <div class="row g-3">
                  ${departments.map((d) => `
                    <div class="col-md-6">
                      <div class="wl-card-subtle h-100">
                        <div class="d-flex justify-content-between align-items-center mb-2">
                          <h3 class="h6 mb-0">${esc(d.name)}</h3>
                          <span class="wl-badge wl-badge-cyan font-mono-wl">${esc(d.codePrefix)}</span>
                        </div>
                        <p class="small text-muted-wl mb-0">${esc(d.description || "Service department")}</p>
                      </div>
                    </div>
                  `).join("")}
                </div>
              ` : '<p class="text-muted-wl mb-0">No departments added yet.</p>'}
            </section>

            <section class="wl-card">
              <h2 class="h4 mb-3">Available Services</h2>
              ${services.length ? `
                <div class="d-grid gap-3">
                  ${services.map((s) => `
                    <div class="wl-service-item">
                      <div>
                        <h3 class="h6 mb-1">${esc(s.name)}</h3>
                        <div class="small text-muted-wl">${esc(deptMap.get(String(s.department)) || "Department")} &middot; Approx. ${s.estimatedDurationMinutes} min</div>
                      </div>
                      <a href="booking.html?orgId=${encodeURIComponent(org._id)}&deptId=${encodeURIComponent(s.department)}&serviceId=${encodeURIComponent(s._id)}" class="btn-wl-secondary btn-wl-sm">Select Service</a>
                    </div>
                  `).join("")}
                </div>
              ` : '<p class="text-muted-wl mb-0">No services listed yet.</p>'}
            </section>
          </div>

          <div class="col-lg-4">
            <section class="wl-card mb-4">
              <h2 class="h5 mb-3">Working Hours</h2>
              ${(org.workingHours || []).map((wh) => `
                <div class="wl-hours-row">
                  <span>${esc(wh.day)}</span>
                  <span class="${wh.isClosed ? "text-muted-wl" : "text-white"}">${wh.isClosed ? "Closed" : `${esc(wh.open)} – ${esc(wh.close)}`}</span>
                </div>
              `).join("")}
            </section>

            <section class="wl-card">
              <h2 class="h5 mb-3">Contact</h2>
              ${org.contactPhone ? `<p class="small text-secondary-wl mb-2"><i class="bi bi-telephone text-info me-2"></i>${esc(org.contactPhone)}</p>` : ""}
              ${org.contactEmail ? `<p class="small text-secondary-wl mb-4"><i class="bi bi-envelope text-info me-2"></i>${esc(org.contactEmail)}</p>` : ""}
              <a href="booking.html?orgId=${encodeURIComponent(org._id)}" class="btn-wl-primary w-100">Reserve a Time Slot</a>
            </section>
          </div>
        </div>
      `;
    } catch (err) {
      root.innerHTML = `<div class="wl-alert wl-alert-warning"><i class="bi bi-exclamation-triangle-fill"></i><div>${esc(err.message)}</div></div>`;
    }
  }

  document.addEventListener("DOMContentLoaded", initOrganizationPage);
})(window, document);
