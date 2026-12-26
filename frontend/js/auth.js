/**
 * Shared Auth UI Controller (Login / Register Modal, Header State, Mobile Nav)
 */
(function () {
  function injectAuthModal() {
    if (document.getElementById('authModal')) return;
    const modal = document.createElement('div');
    modal.id = 'authModal';
    modal.className = 'modal-backdrop';
    modal.innerHTML = `
      <div class="modal">
        <div class="modal-header">
          <h3 id="authModalTitle" data-i18n="login_title">Welcome Back</h3>
          <button type="button" class="modal-close" id="authModalClose">&times;</button>
        </div>
        <div class="modal-body">
          <div class="tab-switch">
            <button type="button" class="tab-btn active" data-auth-tab="login" data-i18n="nav_login">Login</button>
            <button type="button" class="tab-btn" data-auth-tab="register" data-i18n="nav_register">Sign Up</button>
          </div>

          <!-- Login Form -->
          <form id="loginForm">
            <div class="field mb-12">
              <label data-i18n="lbl_email">Email Address</label>
              <input class="input" type="email" name="email" placeholder="you@example.com" required />
            </div>
            <div class="field mb-16">
              <label data-i18n="lbl_password">Password</label>
              <input class="input" type="password" name="password" placeholder="••••••••" required />
            </div>
            <button type="submit" class="btn btn-primary btn-lg btn-block" data-i18n="btn_signin">Login to Account</button>

            <div class="demo-creds-box">
              <strong>Viva Demo Accounts:</strong><br/>
              Customer: <code>aarav@example.com</code> / <code>Customer@123</code>
              <button type="button" class="btn btn-outline btn-sm" id="fillCustomerBtn" style="margin-left:6px;padding:2px 8px;font-size:0.74rem;">Fill</button><br/>
              Admin: <code>admin@smartcar.in</code> / <code>Admin@123</code>
              <button type="button" class="btn btn-outline btn-sm" id="fillAdminBtn" style="margin-left:6px;padding:2px 8px;font-size:0.74rem;">Fill</button>
            </div>
          </form>

          <!-- Register Form -->
          <form id="registerForm" class="hidden">
            <div class="field mb-12">
              <label data-i18n="lbl_name">Full Name</label>
              <input class="input" type="text" name="full_name" placeholder="Rahul Sharma" required minlength="2" />
            </div>
            <div class="form-row-2 mb-12">
              <div class="field">
                <label data-i18n="lbl_email">Email Address</label>
                <input class="input" type="email" name="email" placeholder="rahul@example.com" required />
              </div>
              <div class="field">
                <label data-i18n="lbl_phone">Phone Number</label>
                <input class="input" type="tel" name="phone" placeholder="+91 98765 43210" required />
              </div>
            </div>
            <div class="form-row-2 mb-16">
              <div class="field">
                <label data-i18n="lbl_password">Password</label>
                <input class="input" type="password" name="password" placeholder="Min 6 characters" required minlength="6" />
              </div>
              <div class="field">
                <label data-i18n="lbl_license">Driving License (Optional)</label>
                <input class="input" type="text" name="license_number" placeholder="DL-04-2024-..." />
              </div>
            </div>
            <button type="submit" class="btn btn-primary btn-lg btn-block" data-i18n="btn_signup">Create Account</button>
          </form>
        </div>
      </div>
    `;
    document.body.appendChild(modal);

    const closeBtn = modal.querySelector('#authModalClose');
    closeBtn.addEventListener('click', closeAuthModal);
    modal.addEventListener('click', (e) => {
      if (e.target === modal) closeAuthModal();
    });

    modal.querySelectorAll('[data-auth-tab]').forEach((btn) => {
      btn.addEventListener('click', () => switchAuthTab(btn.dataset.authTab));
    });

    modal.querySelector('#fillCustomerBtn').addEventListener('click', () => {
      const f = modal.querySelector('#loginForm');
      f.email.value = 'aarav@example.com';
      f.password.value = 'Customer@123';
    });

    modal.querySelector('#fillAdminBtn').addEventListener('click', () => {
      const f = modal.querySelector('#loginForm');
      f.email.value = 'admin@smartcar.in';
      f.password.value = 'Admin@123';
    });

    modal.querySelector('#loginForm').addEventListener('submit', async (e) => {
      e.preventDefault();
      const btn = e.target.querySelector('button[type="submit"]');
      btn.disabled = true;
      try {
        const res = await window.SCR.apiFetch('/api/auth/login', {
          method: 'POST',
          body: JSON.stringify({
            email: e.target.email.value.trim(),
            password: e.target.password.value
          })
        });
        window.SCR.setSession(res.token, res.user);
        window.SCR.showToast(`Welcome back, ${res.user.full_name}!`, 'success');
        closeAuthModal();
        renderHeaderAuth();
        window.dispatchEvent(new CustomEvent('scr:authchange', { detail: { user: res.user } }));
        if (res.user.role === 'admin' && window.location.pathname.includes('admin')) {
          window.location.reload();
        }
      } catch (err) {
        window.SCR.showToast(err.message, 'error');
      } finally {
        btn.disabled = false;
      }
    });

    modal.querySelector('#registerForm').addEventListener('submit', async (e) => {
      e.preventDefault();
      const btn = e.target.querySelector('button[type="submit"]');
      btn.disabled = true;
      try {
        const res = await window.SCR.apiFetch('/api/auth/register', {
          method: 'POST',
          body: JSON.stringify({
            full_name: e.target.full_name.value.trim(),
            email: e.target.email.value.trim(),
            phone: e.target.phone.value.trim(),
            password: e.target.password.value,
            license_number: e.target.license_number.value.trim() || null,
            preferred_lang: window.SCR_I18N.getLang()
          })
        });
        window.SCR.setSession(res.token, res.user);
        window.SCR.showToast('Account created successfully!', 'success');
        closeAuthModal();
        renderHeaderAuth();
        window.dispatchEvent(new CustomEvent('scr:authchange', { detail: { user: res.user } }));
      } catch (err) {
        window.SCR.showToast(err.message, 'error');
      } finally {
        btn.disabled = false;
      }
    });

    window.SCR_I18N.applyTranslations();
  }

  function switchAuthTab(tab) {
    const modal = document.getElementById('authModal');
    if (!modal) return;
    const isLogin = tab === 'login';
    modal.querySelectorAll('[data-auth-tab]').forEach((b) => b.classList.toggle('active', b.dataset.authTab === tab));
    modal.querySelector('#loginForm').classList.toggle('hidden', !isLogin);
    modal.querySelector('#registerForm').classList.toggle('hidden', isLogin);
    modal.querySelector('#authModalTitle').setAttribute('data-i18n', isLogin ? 'login_title' : 'register_title');
    modal.querySelector('#authModalTitle').textContent = window.SCR_I18N.t(isLogin ? 'login_title' : 'register_title');
  }

  function openAuthModal(tab = 'login') {
    injectAuthModal();
    switchAuthTab(tab);
    document.getElementById('authModal').classList.add('open');
  }

  function closeAuthModal() {
    const modal = document.getElementById('authModal');
    if (modal) modal.classList.remove('open');
  }

  function logout() {
    window.SCR.clearSession();
    window.SCR.showToast('Logged out successfully.', 'info');
    renderHeaderAuth();
    window.dispatchEvent(new CustomEvent('scr:authchange', { detail: { user: null } }));
    if (window.location.pathname.includes('bookings') || window.location.pathname.includes('admin')) {
      window.location.href = '/';
    }
  }

  function renderHeaderAuth() {
    const slot = document.getElementById('headerAuthSlot');
    if (!slot) return;
    const user = window.SCR.getUser();
    const adminNav = document.getElementById('navAdminLink');
    if (adminNav) {
      adminNav.classList.toggle('hidden', !user || user.role !== 'admin');
    }

    if (!user) {
      slot.innerHTML = `
        <button type="button" class="btn btn-outline btn-sm" id="btnOpenLogin" data-i18n="nav_login">Login</button>
        <button type="button" class="btn btn-primary btn-sm" id="btnOpenRegister" data-i18n="nav_register">Sign Up</button>
      `;
      slot.querySelector('#btnOpenLogin').addEventListener('click', () => openAuthModal('login'));
      slot.querySelector('#btnOpenRegister').addEventListener('click', () => openAuthModal('register'));
    } else {
      const initial = (user.full_name || 'U').trim().charAt(0).toUpperCase();
      const firstName = window.SCR.escapeHtml((user.full_name || 'User').split(' ')[0]);
      slot.innerHTML = `
        <a href="${user.role === 'admin' ? '/admin.html' : '/bookings.html'}" class="user-pill">
          <span class="user-avatar">${initial}</span>
          <span class="name-text">${firstName}</span>
        </a>
        <button type="button" class="btn btn-outline btn-sm" id="btnLogout" data-i18n="nav_logout">Logout</button>
      `;
      slot.querySelector('#btnLogout').addEventListener('click', logout);
    }

    window.SCR_I18N.applyTranslations();
  }

  async function initCommonUI() {
    window.SCR_I18N.bindLangToggle();
    injectAuthModal();
    renderHeaderAuth();

    // Mobile drawer toggle
    const menuBtn = document.getElementById('mobileMenuBtn');
    const navLinks = document.getElementById('navLinks');
    if (menuBtn && navLinks) {
      menuBtn.addEventListener('click', () => navLinks.classList.toggle('mobile-open'));
    }

    // Validate stored token quietly on load
    if (window.SCR.getToken()) {
      try {
        const res = await window.SCR.apiFetch('/api/auth/me');
        window.SCR.setSession(null, res.user);
        renderHeaderAuth();
      } catch {
        window.SCR.clearSession();
        renderHeaderAuth();
      }
    }
  }

  window.SCR_AUTH = { openAuthModal, closeAuthModal, renderHeaderAuth, logout, initCommonUI };
})();
