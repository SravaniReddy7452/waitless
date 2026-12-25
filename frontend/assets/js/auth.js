/**
 * WaitLess – Live Authentication & Profile Module (auth.js)
 * ----------------------------------------------------------------------------
 * Connects login.html, register.html, and profile.html to the live Express
 * backend APIs. Stores only the JWT session token — never passwords.
 */
(function (window, document) {
  "use strict";

  const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
  const PHONE_REGEX = /^\+?[0-9\s\-()]{7,18}$/;

  function setFieldError(input, message) {
    const errorEl = document.getElementById(`${input.id}Error`);
    input.classList.add("is-invalid");
    input.classList.remove("is-valid");
    input.setAttribute("aria-invalid", "true");
    if (errorEl) {
      errorEl.textContent = message;
      errorEl.classList.add("is-visible");
    }
  }

  function clearFieldError(input, markValid = true) {
    const errorEl = document.getElementById(`${input.id}Error`);
    input.classList.remove("is-invalid");
    if (markValid && input.value.trim().length > 0) {
      input.classList.add("is-valid");
    } else {
      input.classList.remove("is-valid");
    }
    input.setAttribute("aria-invalid", "false");
    if (errorEl) {
      errorEl.textContent = "";
      errorEl.classList.remove("is-visible");
    }
  }

  function validateIdentifier(value) {
    const trimmed = value.trim();
    if (!trimmed) return "Please enter your email address or phone number.";
    if (trimmed.includes("@")) {
      return EMAIL_REGEX.test(trimmed) ? "" : "Please enter a valid email address.";
    }
    return PHONE_REGEX.test(trimmed)
      ? ""
      : "Please enter a valid email address or phone number (at least 7 digits).";
  }

  function getPasswordStrength(password) {
    let score = 0;
    if (password.length >= 8) score += 1;
    if (/[A-Z]/.test(password)) score += 1;
    if (/[0-9]/.test(password)) score += 1;
    if (/[^A-Za-z0-9]/.test(password)) score += 1;
    return score;
  }

  function initPasswordStrengthMeter() {
    const passwordInput = document.getElementById("registerPassword");
    const bar = document.getElementById("passwordStrengthBar");
    const label = document.getElementById("passwordStrengthText");
    if (!passwordInput || !bar || !label) return;

    const states = [
      { width: "0%", color: "transparent", text: "Use at least 8 characters with letters and numbers." },
      { width: "25%", color: "#f43f5e", text: "Weak — add uppercase letters, numbers, or symbols." },
      { width: "50%", color: "#f59e0b", text: "Fair — consider adding a symbol or uppercase letter." },
      { width: "75%", color: "#06b6d4", text: "Good — almost there." },
      { width: "100%", color: "#10b981", text: "Strong password." },
    ];

    passwordInput.addEventListener("input", () => {
      const value = passwordInput.value;
      const score = value.length === 0 ? 0 : Math.max(1, getPasswordStrength(value));
      bar.style.width = states[score].width;
      bar.style.backgroundColor = states[score].color;
      label.textContent = states[score].text;
    });
  }

  function initLoginForm() {
    const form = document.getElementById("loginForm");
    if (!form) return;

    const identifier = document.getElementById("loginIdentifier");
    const password = document.getElementById("loginPassword");
    const rememberMe = document.getElementById("rememberMe");
    const feedback = document.getElementById("loginFeedback");
    const submitBtn = form.querySelector('button[type="submit"]');

    [identifier, password].forEach((field) => {
      field.addEventListener("input", () => clearFieldError(field, false));
    });

    form.addEventListener("submit", async (event) => {
      event.preventDefault();
      if (feedback) feedback.hidden = true;

      let valid = true;
      const idErr = validateIdentifier(identifier.value);
      if (idErr) {
        setFieldError(identifier, idErr);
        valid = false;
      } else {
        clearFieldError(identifier);
      }

      if (!password.value) {
        setFieldError(password, "Please enter your password.");
        valid = false;
      } else {
        clearFieldError(password);
      }

      if (!valid) {
        const firstInvalid = form.querySelector(".is-invalid");
        if (firstInvalid) firstInvalid.focus();
        return;
      }

      window.WaitLessUI.setButtonLoading(submitBtn, true, "Signing in…");
      try {
        const res = await window.WaitLessAPI.post(
          "/auth/login",
          {
            identifier: identifier.value.trim(),
            password: password.value,
          },
          { skipAuth: true }
        );

        window.WaitLessAPI.setSession(res.token, res.user, Boolean(rememberMe && rememberMe.checked));
        window.WaitLessUI.showInlineAlert(feedback, "Login successful! Redirecting to your dashboard…", "success");
        const target = window.WaitLessAPI.getRoleHomeUrl(res.user.role);
        window.setTimeout(() => {
          window.location.href = target;
        }, 450);
      } catch (err) {
        window.WaitLessUI.showInlineAlert(feedback, err.message, "danger");
      } finally {
        window.WaitLessUI.setButtonLoading(submitBtn, false);
      }
    });
  }

  function initRegisterForm() {
    const form = document.getElementById("registerForm");
    if (!form) return;

    const fullName = document.getElementById("registerName");
    const email = document.getElementById("registerEmail");
    const phone = document.getElementById("registerPhone");
    const roleSelect = document.getElementById("registerRole");
    const password = document.getElementById("registerPassword");
    const confirmPassword = document.getElementById("registerConfirmPassword");
    const terms = document.getElementById("registerTerms");
    const feedback = document.getElementById("registerFeedback");
    const submitBtn = form.querySelector('button[type="submit"]');

    [fullName, email, phone, password, confirmPassword].forEach((field) => {
      field.addEventListener("input", () => clearFieldError(field, false));
    });
    terms.addEventListener("change", () => clearFieldError(terms, false));

    form.addEventListener("submit", async (event) => {
      event.preventDefault();
      if (feedback) feedback.hidden = true;

      let valid = true;
      if (fullName.value.trim().length < 2) {
        setFieldError(fullName, "Please enter your full name (at least 2 characters).");
        valid = false;
      } else clearFieldError(fullName);

      if (!EMAIL_REGEX.test(email.value.trim())) {
        setFieldError(email, "Please enter a valid email address.");
        valid = false;
      } else clearFieldError(email);

      if (!PHONE_REGEX.test(phone.value.trim())) {
        setFieldError(phone, "Please enter a valid phone number.");
        valid = false;
      } else clearFieldError(phone);

      if (password.value.length < 8) {
        setFieldError(password, "Password must be at least 8 characters long.");
        valid = false;
      } else clearFieldError(password);

      if (!confirmPassword.value || confirmPassword.value !== password.value) {
        setFieldError(confirmPassword, "Passwords do not match.");
        valid = false;
      } else clearFieldError(confirmPassword);

      if (!terms.checked) {
        setFieldError(terms, "You must accept the terms and conditions to continue.");
        valid = false;
      } else clearFieldError(terms, false);

      if (!valid) {
        const firstInvalid = form.querySelector(".is-invalid");
        if (firstInvalid) firstInvalid.focus();
        return;
      }

      window.WaitLessUI.setButtonLoading(submitBtn, true, "Creating account…");
      try {
        const res = await window.WaitLessAPI.post(
          "/auth/register",
          {
            fullName: fullName.value.trim(),
            email: email.value.trim(),
            phone: phone.value.trim(),
            password: password.value,
            role: roleSelect ? roleSelect.value : "customer",
          },
          { skipAuth: true }
        );

        window.WaitLessAPI.setSession(res.token, res.user, true);
        window.WaitLessUI.showInlineAlert(feedback, "Account created! Redirecting…", "success");
        const target = window.WaitLessAPI.getRoleHomeUrl(res.user.role);
        window.setTimeout(() => {
          window.location.href = target;
        }, 450);
      } catch (err) {
        window.WaitLessUI.showInlineAlert(feedback, err.message, "danger");
      } finally {
        window.WaitLessUI.setButtonLoading(submitBtn, false);
      }
    });
  }

  async function initProfileForms() {
    const profileForm = document.getElementById("profileEditForm");
    if (!profileForm) return;

    const user = window.WaitLessAPI.requireAuth();
    if (!user) {
      window.WaitLessUI.showAuthRequiredBanner("mainContent", "Sign in to view and edit your profile.");
      return;
    }

    const nameInput = document.getElementById("profileName");
    const emailInput = document.getElementById("profileEmail");
    const phoneInput = document.getElementById("profilePhone");
    const displayName = document.getElementById("profileDisplayName");
    const displayMeta = document.getElementById("profileDisplayMeta");
    const avatarEl = document.getElementById("profileAvatar");
    const feedback = document.getElementById("profileFeedback");

    const hydrateProfile = (u) => {
      nameInput.value = u.fullName || "";
      emailInput.value = u.email || "";
      phoneInput.value = u.phone || "";
      if (displayName) displayName.textContent = u.fullName || "User";
      if (displayMeta) {
        displayMeta.textContent = `${u.email || ""} · ${u.phone || ""} · ${window.WaitLessAPI.formatStatusLabel(u.role)}`;
      }
      if (avatarEl && u.fullName) {
        avatarEl.textContent = u.fullName
          .split(/\s+/)
          .slice(0, 2)
          .map((w) => w[0].toUpperCase())
          .join("");
      }
    };

    hydrateProfile(user);

    try {
      const res = await window.WaitLessAPI.get("/auth/me");
      if (res && res.user) {
        window.WaitLessAPI.setSession(window.WaitLessAPI.getToken(), res.user, true);
        hydrateProfile(res.user);
      }
    } catch (err) {
      if (err.status === 401) {
        window.WaitLessAPI.logout(true);
        return;
      }
      window.WaitLessUI.showInlineAlert(feedback, err.message, "warning");
    }

    profileForm.addEventListener("submit", async (event) => {
      event.preventDefault();
      let valid = true;

      if (nameInput.value.trim().length < 2) {
        setFieldError(nameInput, "Please enter a valid name.");
        valid = false;
      } else clearFieldError(nameInput);

      if (!EMAIL_REGEX.test(emailInput.value.trim())) {
        setFieldError(emailInput, "Please enter a valid email address.");
        valid = false;
      } else clearFieldError(emailInput);

      if (!PHONE_REGEX.test(phoneInput.value.trim())) {
        setFieldError(phoneInput, "Please enter a valid phone number.");
        valid = false;
      } else clearFieldError(phoneInput);

      if (!valid) return;

      const submitBtn = profileForm.querySelector('button[type="submit"]');
      window.WaitLessUI.setButtonLoading(submitBtn, true, "Saving…");
      try {
        const res = await window.WaitLessAPI.patch("/auth/profile", {
          fullName: nameInput.value.trim(),
          email: emailInput.value.trim(),
          phone: phoneInput.value.trim(),
        });
        window.WaitLessAPI.setSession(window.WaitLessAPI.getToken(), res.user, true);
        hydrateProfile(res.user);
        window.WaitLessUI.showInlineAlert(feedback, "Profile updated successfully.", "success");
      } catch (err) {
        window.WaitLessUI.showInlineAlert(feedback, err.message, "danger");
      } finally {
        window.WaitLessUI.setButtonLoading(submitBtn, false);
      }
    });

    const passwordForm = document.getElementById("changePasswordForm");
    if (passwordForm) {
      const pwFeedback = document.getElementById("passwordChangeFeedback");
      const currentPw = document.getElementById("currentPassword");
      const newPw = document.getElementById("newPassword");
      const confirmPw = document.getElementById("confirmNewPassword");

      passwordForm.addEventListener("submit", async (event) => {
        event.preventDefault();
        let valid = true;

        if (!currentPw.value) {
          setFieldError(currentPw, "Enter your current password.");
          valid = false;
        } else clearFieldError(currentPw);

        if (newPw.value.length < 8) {
          setFieldError(newPw, "New password must be at least 8 characters.");
          valid = false;
        } else clearFieldError(newPw);

        if (confirmPw.value !== newPw.value || !confirmPw.value) {
          setFieldError(confirmPw, "New passwords do not match.");
          valid = false;
        } else clearFieldError(confirmPw);

        if (!valid) return;

        const submitBtn = passwordForm.querySelector('button[type="submit"]');
        window.WaitLessUI.setButtonLoading(submitBtn, true, "Updating…");
        try {
          await window.WaitLessAPI.patch("/auth/password", {
            currentPassword: currentPw.value,
            newPassword: newPw.value,
          });
          passwordForm.reset();
          window.WaitLessUI.showInlineAlert(pwFeedback, "Password updated successfully.", "success");
        } catch (err) {
          window.WaitLessUI.showInlineAlert(pwFeedback, err.message, "danger");
        } finally {
          window.WaitLessUI.setButtonLoading(submitBtn, false);
        }
      });
    }
  }

  document.addEventListener("DOMContentLoaded", () => {
    initPasswordStrengthMeter();
    initLoginForm();
    initRegisterForm();
    initProfileForms();
  });
})(window, document);
