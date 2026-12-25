/**
 * WaitLess – Electric Web Animated Background (background.js)
 * ----------------------------------------------------------------------------
 * Initializes the tsParticles Electric Web configuration, smooth cursor
 * spotlight tracking, and click ripple feedback on index.html.
 */
(function (window, document) {
  "use strict";

  const prefersReducedMotion =
    window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  function ensureBackgroundMarkup() {
    if (!document.getElementById("tsparticles")) {
      const particlesDiv = document.createElement("div");
      particlesDiv.id = "tsparticles";
      particlesDiv.setAttribute("aria-hidden", "true");
      document.body.prepend(particlesDiv);
    }

    if (!document.getElementById("wlCursorSpotlight")) {
      const spotlight = document.createElement("div");
      spotlight.id = "wlCursorSpotlight";
      spotlight.className = "wl-cursor-spotlight";
      spotlight.setAttribute("aria-hidden", "true");
      document.body.appendChild(spotlight);
    }
  }

  function initTsParticles() {
    if (!window.tsParticles || typeof window.tsParticles.load !== "function") {
      return;
    }

    const electricWebConfig = {
      fullScreen: { enable: false },
      background: {
        color: { value: "#020a12" },
      },
      fpsLimit: 60,
      detectRetina: true,
      particles: {
        number: {
          value: 110,
          density: {
            enable: true,
            area: 800,
          },
        },
        color: {
          value: "#22d3ee",
        },
        shape: {
          type: "circle",
        },
        opacity: {
          value: 0.75,
        },
        size: {
          value: 1.5,
        },
        links: {
          enable: true,
          distance: 140,
          color: "#22d3ee",
          opacity: 0.35,
          width: 1,
        },
        move: {
          enable: !prefersReducedMotion,
          speed: 1.4,
          direction: "none",
          random: false,
          straight: false,
          outModes: {
            default: "out",
          },
        },
      },
      interactivity: {
        detectsOn: "window",
        events: {
          onHover: {
            enable: !prefersReducedMotion,
            mode: "connect",
          },
          onClick: {
            enable: false,
          },
          resize: true,
        },
        modes: {
          connect: {
            distance: 160,
            links: {
              opacity: 0.6,
            },
            radius: 140,
          },
        },
      },
    };

    window.tsParticles.load("tsparticles", electricWebConfig).catch((error) => {
      console.warn("[Background] tsParticles initialization skipped:", error);
    });
  }

  function initCursorSpotlight() {
    if (prefersReducedMotion) return;
    const spotlight = document.getElementById("wlCursorSpotlight");
    if (!spotlight) return;

    let targetX = -999;
    let targetY = -999;
    let currentX = -999;
    let currentY = -999;
    let rafId = null;

    const animate = () => {
      currentX += (targetX - currentX) * 0.14;
      currentY += (targetY - currentY) * 0.14;
      spotlight.style.transform = `translate3d(${currentX}px, ${currentY}px, 0)`;

      if (Math.abs(targetX - currentX) > 0.3 || Math.abs(targetY - currentY) > 0.3) {
        rafId = window.requestAnimationFrame(animate);
      } else {
        rafId = null;
      }
    };

    window.addEventListener(
      "pointermove",
      (event) => {
        if (event.pointerType === "touch") return;
        targetX = event.clientX;
        targetY = event.clientY;
        if (!spotlight.classList.contains("is-active")) {
          currentX = targetX;
          currentY = targetY;
          spotlight.classList.add("is-active");
        }
        if (!rafId) {
          rafId = window.requestAnimationFrame(animate);
        }
      },
      { passive: true }
    );

    document.addEventListener("pointerleave", () => {
      spotlight.classList.remove("is-active");
    });
  }

  function initClickRipple() {
    if (prefersReducedMotion) return;

    window.addEventListener(
      "click",
      (event) => {
        const ripple = document.createElement("span");
        ripple.className = "wl-click-ripple";
        ripple.style.left = `${event.clientX}px`;
        ripple.style.top = `${event.clientY}px`;
        ripple.setAttribute("aria-hidden", "true");
        document.body.appendChild(ripple);

        window.setTimeout(() => {
          ripple.remove();
        }, 800);
      },
      { passive: true }
    );
  }

  document.addEventListener("DOMContentLoaded", () => {
    if (!document.body.classList.contains("has-halo-bg")) return;
    ensureBackgroundMarkup();
    initTsParticles();
    initCursorSpotlight();
    initClickRipple();
  });
})(window, document);
