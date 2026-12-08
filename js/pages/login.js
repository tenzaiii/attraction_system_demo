// Global Helpers (available immediately)
window.switchTab = function (mode) {
  const tabSignIn = document.getElementById('tabSignIn');
  const tabRegister = document.getElementById('tabRegister');
  const formSignIn = document.getElementById('formSignIn');
  const formRegister = document.getElementById('formRegister');
  const formTitle = document.getElementById('formTitle');
  const formSubtitle = document.getElementById('formSubtitle');

  clearAlerts();

  if (mode === 'register') {
    tabSignIn?.classList.remove('active');
    tabRegister?.classList.add('active');
    formSignIn?.classList.remove('active');
    formRegister?.classList.add('active');
    if (formTitle) formTitle.textContent = 'Create Tourist Account';
    if (formSubtitle) formSubtitle.textContent = 'Register for digital fast-track entry and live attraction reservations.';
  } else {
    tabRegister?.classList.remove('active');
    tabSignIn?.classList.add('active');
    formRegister?.classList.remove('active');
    formSignIn?.classList.add('active');
    if (formTitle) formTitle.textContent = 'Welcome Back';
    if (formSubtitle) formSubtitle.textContent = 'Sign in to access your digital Tourist Passes and booked schedules.';
  }
};

window.togglePassword = function (inputId, btn) {
  const input = document.getElementById(inputId);
  if (!input) return;
  const isPwd = input.type === 'password';
  input.type = isPwd ? 'text' : 'password';

  if (btn) {
    btn.innerHTML = isPwd
      ? `<i class="bi bi-eye-slash" style="font-size:18px" aria-hidden="true"></i>`
      : `<i class="bi bi-eye" style="font-size:18px" aria-hidden="true"></i>`;
  }
};

window.quickFillUnified = function (email, pwd) {
  const emailInput = document.getElementById('signInEmail');
  const pwdInput = document.getElementById('signInPassword');
  if (emailInput) emailInput.value = email;
  if (pwdInput) pwdInput.value = pwd;
  window.switchTab('signin');
  submitUnifiedLogin(email, pwd);
};

window.quickFillClient = window.quickFillUnified;

function clearAlerts() {
  const alertBox = document.getElementById('formAlert');
  if (alertBox) {
    alertBox.className = 'form-alert';
    alertBox.style.display = 'none';
  }
  const existingModal = document.getElementById('authNoticeModal');
  if (existingModal) existingModal.remove();
}

function showNotice(msg, type = 'error') {
  clearAlerts();
  const isSuccess = type === 'success';
  const isDark = document.documentElement.getAttribute('data-theme') === 'dark'
    || localStorage.getItem('tourismhub_theme') === 'dark';
  const cardBg = isDark ? '#1e293b' : '#ffffff';
  const cardBorder = isDark ? '#334155' : '#e2e8f0';
  const titleColor = isDark ? '#f8fafc' : '#0f172a';
  const bodyColor = isDark ? '#cbd5e1' : '#64748b';

  const modalHtml = `
    <div id="authNoticeModal" role="alertdialog" aria-modal="true" style="position: fixed; inset: 0; z-index: 3000; display: flex; align-items: center; justify-content: center; padding: 1rem; background: rgba(15, 23, 42, 0.65); backdrop-filter: blur(4px); -webkit-backdrop-filter: blur(4px);" onclick="if (event.target === this) this.remove();">
      <div style="width: 100%; max-width: 360px; background: ${cardBg}; color: ${titleColor}; border: 1px solid ${cardBorder}; border-radius: 18px; padding: 1.6rem 1.4rem; text-align: center; box-shadow: 0 24px 55px rgba(0, 0, 0, 0.35); animation: fadeIn 0.18s ease;">
        <div style="width: 52px; height: 52px; border-radius: 50%; margin: 0 auto 0.9rem; display: flex; align-items: center; justify-content: center; background: ${isSuccess ? 'rgba(16, 185, 129, 0.16)' : 'rgba(239, 68, 68, 0.16)'}; color: ${isSuccess ? '#10b981' : '#ef4444'};">
          <i class="bi ${isSuccess ? 'bi-check-lg' : 'bi-exclamation-circle'}" style="font-size: 24px;" aria-hidden="true"></i>
        </div>
        <h3 style="margin: 0 0 0.45rem; font-family: var(--font-heading, inherit); font-size: 1.08rem; font-weight: 800; color: ${titleColor};">${isSuccess ? 'Verification Successful' : 'Sign In Notice'}</h3>
        <p style="margin: 0 0 ${isSuccess ? '0.25rem' : '1.15rem'}; font-size: 0.88rem; line-height: 1.5; color: ${bodyColor};">${msg}</p>
        ${isSuccess ? '' : '<button type="button" onclick="document.getElementById(\'authNoticeModal\')?.remove()" style="display: inline-flex; align-items: center; justify-content: center; min-width: 110px; padding: 0.58rem 1.25rem; border: none; border-radius: 10px; background: #0f766e; color: #ffffff; font-size: 0.85rem; font-weight: 700; cursor: pointer;">OK</button>'}
      </div>
    </div>
  `;
  document.body.insertAdjacentHTML('beforeend', modalHtml);
}
window.showNotice = showNotice;

function setLoading(btn, isLoading) {
  if (!btn) return;
  if (isLoading) {
    btn.classList.add('loading');
  } else {
    btn.classList.remove('loading');
  }
}

function getReturnUrl() {
  const params = new URLSearchParams(window.location.search);
  const raw = (params.get('redirect') || '').trim();
  if (!raw) return '../../index.html';
  if (/^(https?:|\/|\.\.\/)/i.test(raw)) return raw;
  if (raw.startsWith('pages/')) return '../../' + raw;
  if (raw === 'index.html') return '../../index.html';
  return '../' + raw;
}

async function submitUnifiedLogin(email, password) {
  const btn = document.getElementById('btnSignInSubmit');
  clearAlerts();

  const cleanEmail = (email || '').toLowerCase().trim();
  const cleanPassword = (password || '').trim();

  if (!cleanEmail || !cleanPassword) {
    showNotice('Please provide both your email address and password.', 'error');
    return;
  }

  setLoading(btn, true);

  try {
    if (!window.TourismHubStore) {
      setLoading(btn, false);
      showNotice('Authentication system is initializing. Please retry in a moment.', 'error');
      return;
    }

    // 1. Check if user credentials match an Admin / Operator
    const adminUsers = TourismHubStore.getAdminUsers() || [];
    const isAdminAccount = adminUsers.some(u => (u.email || '').toLowerCase().trim() === cleanEmail);

    if (isAdminAccount) {
      const res = await TourismHubStore.adminLogin(cleanEmail, cleanPassword);
      setLoading(btn, false);
      if (res && res.success) {
        showNotice(`Operator clearance verified! Welcome, ${res.user.name}. Entering Admin Portal...`, 'success');
        setTimeout(() => {
          window.location.href = '../../pages/admin/admin.html';
        }, 500);
      } else {
        showNotice(res ? res.message : 'Operator authentication failed.', 'error');
      }
      return;
    }

    // 2. Authenticate against Tourist / Client database (Online Supabase -> Temporary Cache)
    const res = await TourismHubStore.clientLogin(cleanEmail, cleanPassword);
    setLoading(btn, false);
    if (res && res.success) {
      if (res.user && (res.user.roleKey === 'admin' || res.user.role === 'admin' || (res.user.role || '').toLowerCase().includes('admin') || (res.user.role || '').toLowerCase().includes('ops'))) {
        TourismHubStore.setAdminAuth(res.user);
        showNotice(`Operator clearance verified! Welcome, ${res.user.name}. Entering Admin Portal...`, 'success');
        setTimeout(() => {
          window.location.href = '../../pages/admin/admin.html';
        }, 500);
        return;
      }
      showNotice(`Welcome back, ${res.user.name}! Entering Tourist Portal...`, 'success');
      setTimeout(() => {
        window.location.href = getReturnUrl();
      }, 500);
    } else {
      showNotice(res ? res.message : 'Invalid credentials. Please verify your email and password.', 'error');
    }
  } catch (err) {
    setLoading(btn, false);
    showNotice(err.message || 'Error occurred during login. Please retry.', 'error');
  }
}

async function submitClientRegister(name, email, password, passwordConfirm, city) {
  const btn = document.getElementById('btnRegisterSubmit');
  clearAlerts();

  const cleanName = (name || '').trim();
  const cleanEmail = (email || '').toLowerCase().trim();
  const cleanPassword = (password || '').trim();
  const cleanConfirm = (passwordConfirm || '').trim();

  // Field Validations
  if (!cleanName) {
    showNotice('Please enter your full name.', 'error');
    return;
  }
  if (!cleanEmail || !cleanEmail.includes('@')) {
    showNotice('Please enter a valid email address.', 'error');
    return;
  }
  if (!cleanPassword || cleanPassword.length < 6) {
    showNotice('Password must be at least 6 characters in length.', 'error');
    return;
  }
  if (cleanPassword !== cleanConfirm) {
    showNotice('Passwords do not match. Please re-enter your password confirmation.', 'error');
    return;
  }

  setLoading(btn, true);

  try {
    if (!window.TourismHubStore || typeof TourismHubStore.clientRegister !== 'function') {
      setLoading(btn, false);
      showNotice('Registration system is initializing. Please retry in a moment.', 'error');
      return;
    }

    const res = await TourismHubStore.clientRegister(cleanName, cleanEmail, cleanPassword, (city || 'Manila').trim());
    setLoading(btn, false);
    if (res && res.success) {
      showNotice(`Account registered successfully! Welcome, ${res.user.name}. Redirecting to Tourist Portal...`, 'success');
      setTimeout(() => {
        window.location.href = getReturnUrl();
      }, 600);
    } else {
      showNotice(res ? res.message : 'Registration failed. Please try again.', 'error');
    }
  } catch (err) {
    setLoading(btn, false);
    showNotice(err.message || 'Error occurred during registration.', 'error');
  }
}

window.openForgotPasswordModal = function () {
  const modal = document.getElementById('forgotPasswordModal');
  const msg = document.getElementById('forgotStatusMsg');
  const signInEmail = document.getElementById('signInEmail')?.value.trim();
  const forgotEmail = document.getElementById('forgotEmail');
  if (forgotEmail && signInEmail && !forgotEmail.value.trim()) {
    forgotEmail.value = signInEmail;
  }
  if (msg) { msg.style.display = 'none'; msg.textContent = ''; }
  if (modal) modal.style.display = 'flex';
};

window.submitForgotPassword = async function (e) {
  e.preventDefault();
  const email = document.getElementById('forgotEmail')?.value.trim();
  const city = document.getElementById('forgotCity')?.value;
  const newPwd = document.getElementById('forgotNewPassword')?.value;
  const confirmPwd = document.getElementById('forgotConfirmPassword')?.value;
  const msgEl = document.getElementById('forgotStatusMsg');
  const btn = document.getElementById('forgotSubmitBtn');

  const showForgotMsg = (text, ok) => {
    if (msgEl) {
      msgEl.style.display = 'block';
      msgEl.style.color = ok ? '#10b981' : '#ef4444';
      msgEl.textContent = text;
    }
  };

  if (!email || !email.includes('@')) {
    showForgotMsg('Please enter a valid registered email address.', false);
    return;
  }
  if (!newPwd || newPwd.length < 6) {
    showForgotMsg('New password must be at least 6 characters.', false);
    return;
  }
  if (confirmPwd !== undefined && newPwd !== confirmPwd) {
    showForgotMsg('Passwords do not match. Please re-enter your confirmation.', false);
    return;
  }

  if (btn) { btn.disabled = true; btn.textContent = 'Resetting...'; }
  let res = { success: false, message: 'Password reset service unavailable.' };
  try {
    if (window.TourismHubStore && typeof TourismHubStore.resetPasswordByEmail === 'function') {
      res = await TourismHubStore.resetPasswordByEmail(email, city, newPwd);
    } else if (window.TourismHubSupabase && typeof TourismHubSupabase.resetPasswordByEmail === 'function') {
      res = await TourismHubSupabase.resetPasswordByEmail(email, city, newPwd);
    }
  } catch (err) {
    res = { success: false, message: err.message || 'Password reset failed.' };
  }
  if (btn) { btn.disabled = false; btn.textContent = 'Reset Password'; }
  showForgotMsg(res.message || (res.success ? 'Password updated!' : 'Reset failed.'), !!res.success);

  if (res.success) {
    const signInEmail = document.getElementById('signInEmail');
    if (signInEmail) signInEmail.value = res.email || email;
    setTimeout(() => {
      const modal = document.getElementById('forgotPasswordModal');
      const form = document.getElementById('forgotPasswordForm');
      if (form) form.reset();
      if (modal) modal.style.display = 'none';
      if (typeof showNotice === 'function') showNotice(res.message, 'success');
    }, 1000);
  }
};

// Initialize on DOM Ready
document.addEventListener('DOMContentLoaded', () => {
  const formSignIn = document.getElementById('formSignIn');
  const formRegister = document.getElementById('formRegister');
  const activeBar = document.getElementById('activeSessionBar');

  // Redirect away from login.html immediately if a user is already signed in
  if (window.TourismHubStore) {
    const adminAuth = TourismHubStore.getAdminAuth ? TourismHubStore.getAdminAuth() : null;
    const clientAuth = TourismHubStore.getClientAuth ? TourismHubStore.getClientAuth() : null;
    if (adminAuth || clientAuth) {
      window.location.replace(getReturnUrl());
      return;
    }
  }

  // Attach submit listeners
  if (formSignIn) {
    formSignIn.addEventListener('submit', (e) => {
      e.preventDefault();
      const email = document.getElementById('signInEmail')?.value;
      const pwd = document.getElementById('signInPassword')?.value;
      submitUnifiedLogin(email, pwd);
    });
  }

  if (formRegister) {
    formRegister.addEventListener('submit', (e) => {
      e.preventDefault();
      const name = document.getElementById('regName')?.value;
      const email = document.getElementById('regEmail')?.value;
      const city = document.getElementById('regCity')?.value || 'Manila';
      const pwd = document.getElementById('regPassword')?.value;
      const pwdConfirm = document.getElementById('regPasswordConfirm')?.value;
      submitClientRegister(name, email, pwd, pwdConfirm, city);
    });
  }
});

