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
}

function showNotice(msg, type = 'error') {
  const alertBox = document.getElementById('formAlert');
  const alertText = document.getElementById('formAlertText');
  if (alertBox && alertText) {
    alertText.textContent = msg;
    alertBox.className = `form-alert visible ${type}`;
    alertBox.style.display = 'flex';
  }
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

  // Display active session notification if an Admin or Tourist is already logged in
  if (window.TourismHubStore && activeBar) {
    const adminAuth = TourismHubStore.getAdminAuth ? TourismHubStore.getAdminAuth() : null;
    const clientAuth = TourismHubStore.getClientAuth ? TourismHubStore.getClientAuth() : null;

    if (adminAuth) {
      const adminAvatar = TourismHubStore.getUserAvatar
        ? TourismHubStore.getUserAvatar(adminAuth)
        : (adminAuth.avatar || '');
      activeBar.innerHTML = `
        <div style="display: flex; align-items: center; justify-content: space-between; gap: 0.75rem; background: #e6eff6; border: 1.5px solid #368981; border-radius: 12px; padding: 0.75rem 1rem; margin-bottom: 1.25rem;">
          <div style="display: flex; align-items: center; gap: 0.6rem;">
            <img src="${adminAvatar}" alt="${adminAuth.name}" style="width: 36px; height: 36px; border-radius: 50%; object-fit: cover; border: 2px solid #0f766e;">
            <div style="font-size: 0.82rem; color: #183b56; line-height: 1.3;">
              <strong>${adminAuth.name}</strong> <span style="font-size: 0.7rem; background: #0f766e; color: #fff; padding: 0.15rem 0.4rem; border-radius: 4px; font-weight: 700; margin-left: 0.3rem;">ADMIN CLEARANCE</span><br>
              <span style="font-size: 0.74rem; color: #0f766e;">${adminAuth.role || 'Operator'} • ${adminAuth.email}</span>
            </div>
          </div>
          <div style="display: flex; gap: 0.4rem;">
            <a href="../../pages/admin/admin.html" style="font-size: 0.74rem; padding: 0.4rem 0.75rem; background: #0f766e; color: #fff; text-decoration: none; border-radius: 6px; font-weight: 700;">Admin Portal</a>
            <button type="button" onclick="TourismHubStore.adminLogout(); location.reload();" style="font-size: 0.74rem; padding: 0.4rem 0.65rem; background: #fee2e2; color: #dc2626; border: 1px solid #fca5a5; border-radius: 6px; cursor: pointer; font-weight: 600;">Sign Out</button>
          </div>
        </div>
      `;
    } else if (clientAuth) {
      const clientAvatar = TourismHubStore.getUserAvatar
        ? TourismHubStore.getUserAvatar(clientAuth)
        : (clientAuth.avatar || '');
      activeBar.innerHTML = `
        <div style="display: flex; align-items: center; justify-content: space-between; gap: 0.75rem; background: #f0fdf4; border: 1.5px solid #86efac; border-radius: 12px; padding: 0.75rem 1rem; margin-bottom: 1.25rem;">
          <div style="display: flex; align-items: center; gap: 0.6rem;">
            <img src="${clientAvatar}" alt="${clientAuth.name}" style="width: 36px; height: 36px; border-radius: 50%; object-fit: cover; border: 2px solid #10b981;">
            <div style="font-size: 0.82rem; color: #166534; line-height: 1.3;">
              <strong>${clientAuth.name}</strong> <span style="font-size: 0.7rem; background: #10b981; color: #fff; padding: 0.15rem 0.4rem; border-radius: 4px; font-weight: 700; margin-left: 0.3rem;">TOURIST ACCOUNT</span><br>
              <span style="font-size: 0.74rem; color: #15803d;">${clientAuth.email}</span>
            </div>
          </div>
          <div style="display: flex; gap: 0.4rem;">
            <a href="../../index.html" style="font-size: 0.74rem; padding: 0.4rem 0.75rem; background: #10b981; color: #fff; text-decoration: none; border-radius: 6px; font-weight: 700;">Tourist Portal</a>
            <button type="button" onclick="TourismHubStore.clientLogout(); location.reload();" style="font-size: 0.74rem; padding: 0.4rem 0.65rem; background: #fee2e2; color: #dc2626; border: 1px solid #fca5a5; border-radius: 6px; cursor: pointer; font-weight: 600;">Sign Out</button>
          </div>
        </div>
      `;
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

