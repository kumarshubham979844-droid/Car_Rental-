/**
 * Shared API Client, Formatting Helpers, Toast Notifications & Razorpay Checkout Flow
 */
(function () {
  const TOKEN_KEY = 'scr_token';
  const USER_KEY = 'scr_user';
  const API_BASE = String(window.SCR_API_BASE || '').replace(/\/+$/, '');

  function getToken() {
    return localStorage.getItem(TOKEN_KEY);
  }

  function getUser() {
    try {
      const raw = localStorage.getItem(USER_KEY);
      return raw ? JSON.parse(raw) : null;
    } catch {
      return null;
    }
  }

  function setSession(token, user) {
    if (token) localStorage.setItem(TOKEN_KEY, token);
    if (user) {
      localStorage.setItem(USER_KEY, JSON.stringify(user));
      if (user.preferred_lang && !localStorage.getItem('scr_lang')) {
        localStorage.setItem('scr_lang', user.preferred_lang);
      }
    }
  }

  function clearSession() {
    localStorage.removeItem(TOKEN_KEY);
    localStorage.removeItem(USER_KEY);
  }

  async function apiFetch(url, options = {}) {
    const token = getToken();
    const isFormData = options.body instanceof FormData;
    const headers = {
      ...(isFormData ? {} : { 'Content-Type': 'application/json' }),
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...(options.headers || {})
    };

    const fullUrl = /^https?:\/\//i.test(url) ? url : `${API_BASE}${url}`;
    const res = await fetch(fullUrl, { ...options, headers });
    let data = {};
    try {
      data = await res.json();
    } catch {
      data = { success: false, message: 'Unexpected server response.' };
    }

    if (!res.ok) {
      const err = new Error(data.message || `Request failed (${res.status})`);
      err.status = res.status;
      err.data = data;
      throw err;
    }
    return data;
  }

  function formatINR(amount) {
    const num = Number(amount || 0);
    return new Intl.NumberFormat('en-IN', {
      style: 'currency',
      currency: 'INR',
      maximumFractionDigits: num % 1 === 0 ? 0 : 2
    }).format(num);
  }

  function formatDate(dateStr) {
    if (!dateStr) return '—';
    const d = new Date(dateStr.length === 10 ? `${dateStr}T00:00:00` : dateStr);
    if (Number.isNaN(d.getTime())) return dateStr;
    return d.toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' });
  }

  function todayISO(offsetDays = 0) {
    const dt = new Date();
    dt.setDate(dt.getDate() + offsetDays);
    const y = dt.getFullYear();
    const m = String(dt.getMonth() + 1).padStart(2, '0');
    const d = String(dt.getDate()).padStart(2, '0');
    return `${y}-${m}-${d}`;
  }

  function escapeHtml(value) {
    return String(value ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#039;');
  }

  function statusBadgeClass(status) {
    switch (String(status || '').toLowerCase()) {
      case 'confirmed':
      case 'paid':
      case 'completed':
      case 'active':
        return 'badge-green';
      case 'pending':
      case 'created':
        return 'badge-amber';
      case 'ongoing':
        return 'badge-blue';
      case 'cancelled':
      case 'failed':
      case 'expired':
      case 'archived':
        return 'badge-red';
      case 'refunded':
        return 'badge-indigo';
      default:
        return 'badge-slate';
    }
  }

  function showToast(message, type = 'info', duration = 3800) {
    let container = document.getElementById('toastContainer');
    if (!container) {
      container = document.createElement('div');
      container.id = 'toastContainer';
      container.className = 'toast-container';
      document.body.appendChild(container);
    }

    const toast = document.createElement('div');
    toast.className = `toast ${type}`;
    toast.textContent = message;
    container.appendChild(toast);

    setTimeout(() => {
      toast.style.opacity = '0';
      toast.style.transform = 'translateY(8px)';
      toast.style.transition = 'all 0.2s ease';
      setTimeout(() => toast.remove(), 220);
    }, duration);
  }

  function loadRazorpayScript() {
    return new Promise((resolve, reject) => {
      if (window.Razorpay) return resolve(true);
      const script = document.createElement('script');
      script.src = 'https://checkout.razorpay.com/v1/checkout.js';
      script.onload = () => resolve(true);
      script.onerror = () => reject(new Error('Could not load Razorpay Checkout SDK.'));
      document.body.appendChild(script);
    });
  }

  function ensureDemoCheckoutModal() {
    let el = document.getElementById('demoRzpModal');
    if (el) return el;

    el = document.createElement('div');
    el.id = 'demoRzpModal';
    el.className = 'modal-backdrop';
    el.innerHTML = `
      <div class="modal">
        <div class="rzp-banner">
          <div style="display:flex;justify-content:space-between;align-items:flex-start;gap:12px;">
            <div>
              <small>SmartDrive Rentals · Razorpay Sandbox Mode</small>
              <strong id="demoRzpAmount">₹0</strong>
              <small id="demoRzpRef" style="margin-top:4px;"></small>
            </div>
            <button type="button" class="modal-close" id="demoRzpClose" style="background:rgba(255,255,255,0.18);color:#fff;">&times;</button>
          </div>
        </div>
        <div class="modal-body">
          <div class="badge badge-amber mb-12">Demo Mode · Full HMAC-SHA256 Backend Verification</div>
          <p class="text-muted" style="font-size:0.86rem;margin:0 0 12px;">
            Select a payment method to authorize this test order. The server will sign the transaction and verify the HMAC-SHA256 signature before confirming your booking.
          </p>
          <div class="rzp-method-grid" id="demoMethodGrid">
            <button type="button" class="rzp-method active" data-method="UPI">UPI / QR</button>
            <button type="button" class="rzp-method" data-method="Card">Card</button>
            <button type="button" class="rzp-method" data-method="Netbanking">Netbanking</button>
          </div>
          <div id="demoMethodDetail" class="mb-16" style="background:var(--surface-soft);border:1px solid var(--border);border-radius:12px;padding:12px;font-size:0.85rem;">
            UPI ID: <strong>demo@upi</strong> (Instant simulated authorization)
          </div>
          <button type="button" class="btn btn-primary btn-lg btn-block" id="demoRzpPayBtn">Pay &amp; Verify Signature</button>
          <button type="button" class="btn btn-outline btn-block mt-12" id="demoRzpFailBtn">Simulate Payment Failure</button>
        </div>
      </div>
    `;
    document.body.appendChild(el);

    el.querySelectorAll('.rzp-method').forEach((btn) => {
      btn.addEventListener('click', () => {
        el.querySelectorAll('.rzp-method').forEach((b) => b.classList.remove('active'));
        btn.classList.add('active');
        const m = btn.dataset.method;
        const detail = el.querySelector('#demoMethodDetail');
        if (m === 'UPI') detail.innerHTML = 'UPI ID: <strong>demo@upi</strong> (Instant simulated authorization)';
        else if (m === 'Card') detail.innerHTML = 'Test Card: <strong>•••• •••• •••• 1111</strong> (No real charge)';
        else detail.innerHTML = 'Bank: <strong>HDFC / SBI / ICICI Test Netbanking</strong>';
      });
    });

    return el;
  }

  /**
   * Starts payment flow for a pending booking ID.
   * Supports BOTH live Razorpay Checkout AND controlled Demo Sandbox mode with
   * full HMAC-SHA256 server-side signature verification.
   */
  async function initiatePayment(bookingId, { onSuccess, onCancel } = {}) {
    const orderRes = await apiFetch('/api/payments/create-order', {
      method: 'POST',
      body: JSON.stringify({ booking_id: bookingId })
    });

    const { mode, key_id, order, booking } = orderRes;

    // 1. REAL RAZORPAY CHECKOUT
    if (mode === 'razorpay') {
      await loadRazorpayScript();
      const options = {
        key: key_id,
        amount: order.amount,
        currency: order.currency,
        name: 'SmartDrive Rentals',
        description: `Car Booking ${booking.booking_code} - ${booking.car_name}`,
        order_id: order.id,
        prefill: {
          name: booking.customer_name,
          email: booking.customer_email,
          contact: booking.customer_phone
        },
        theme: { color: '#2563eb' },
        handler: async function (response) {
          try {
            const verifyRes = await apiFetch('/api/payments/verify', {
              method: 'POST',
              body: JSON.stringify({
                booking_id: booking.id,
                razorpay_order_id: response.razorpay_order_id,
                razorpay_payment_id: response.razorpay_payment_id,
                razorpay_signature: response.razorpay_signature,
                payment_method: 'razorpay'
              })
            });
            showToast(verifyRes.message || 'Booking confirmed!', 'success');
            if (typeof onSuccess === 'function') onSuccess(verifyRes.booking);
          } catch (err) {
            showToast(err.message, 'error');
            if (typeof onCancel === 'function') onCancel(err);
          }
        },
        modal: {
          ondismiss: async function () {
            await apiFetch('/api/payments/fail', {
              method: 'POST',
              body: JSON.stringify({ razorpay_order_id: order.id, reason: 'Checkout closed by customer' })
            }).catch(() => {});
            showToast('Payment cancelled. Booking remains pending until paid.', 'info');
            if (typeof onCancel === 'function') onCancel();
          }
        }
      };

      const rzp = new window.Razorpay(options);
      rzp.on('payment.failed', async function (resp) {
        await apiFetch('/api/payments/fail', {
          method: 'POST',
          body: JSON.stringify({
            razorpay_order_id: order.id,
            reason: resp?.error?.description || 'Payment declined'
          })
        }).catch(() => {});
        showToast(resp?.error?.description || 'Payment failed.', 'error');
      });
      rzp.open();
      return;
    }

    // 2. DEMO SANDBOX CHECKOUT (Exact same cryptographic verify endpoint)
    const modal = ensureDemoCheckoutModal();
    modal.querySelector('#demoRzpAmount').textContent = formatINR(booking.total_amount);
    modal.querySelector('#demoRzpRef').textContent = `${booking.booking_code} · ${booking.car_name} (${order.id})`;
    modal.classList.add('open');

    const closeModal = () => modal.classList.remove('open');
    const payBtn = modal.querySelector('#demoRzpPayBtn');
    const failBtn = modal.querySelector('#demoRzpFailBtn');
    const closeBtn = modal.querySelector('#demoRzpClose');

    const cleanup = () => {
      payBtn.onclick = null;
      failBtn.onclick = null;
      closeBtn.onclick = null;
      payBtn.disabled = false;
      payBtn.textContent = 'Pay & Verify Signature';
    };

    const handleDismiss = async () => {
      cleanup();
      closeModal();
      await apiFetch('/api/payments/fail', {
        method: 'POST',
        body: JSON.stringify({ razorpay_order_id: order.id, reason: 'Demo checkout dismissed by user' })
      }).catch(() => {});
      showToast('Payment cancelled. Booking was NOT confirmed.', 'info');
      if (typeof onCancel === 'function') onCancel();
    };

    closeBtn.onclick = handleDismiss;

    failBtn.onclick = async () => {
      cleanup();
      closeModal();
      await apiFetch('/api/payments/fail', {
        method: 'POST',
        body: JSON.stringify({ razorpay_order_id: order.id, reason: 'Simulated payment failure' })
      }).catch(() => {});
      showToast('Payment failed! Booking remains unconfirmed.', 'error');
      if (typeof onCancel === 'function') onCancel();
    };

    payBtn.onclick = async () => {
      try {
        payBtn.disabled = true;
        payBtn.textContent = 'Verifying Signature...';
        const activeMethod = modal.querySelector('.rzp-method.active')?.dataset.method || 'UPI';

        // Step A: Gateway authorizes and returns HMAC-SHA256 signature
        const authRes = await apiFetch('/api/payments/demo-authorize', {
          method: 'POST',
          body: JSON.stringify({ razorpay_order_id: order.id, payment_method: activeMethod })
        });

        // Step B: Backend verifies signature & confirms booking inside MySQL transaction
        const verifyRes = await apiFetch('/api/payments/verify', {
          method: 'POST',
          body: JSON.stringify({
            booking_id: booking.id,
            razorpay_order_id: authRes.razorpay_order_id,
            razorpay_payment_id: authRes.razorpay_payment_id,
            razorpay_signature: authRes.razorpay_signature,
            payment_method: authRes.payment_method
          })
        });

        cleanup();
        closeModal();
        showToast(verifyRes.message || 'Payment verified & booking confirmed!', 'success');
        if (typeof onSuccess === 'function') onSuccess(verifyRes.booking);
      } catch (err) {
        payBtn.disabled = false;
        payBtn.textContent = 'Pay & Verify Signature';
        showToast(err.message, 'error');
      }
    };
  }

  window.SCR = {
    getToken,
    getUser,
    setSession,
    clearSession,
    apiFetch,
    formatINR,
    formatDate,
    todayISO,
    escapeHtml,
    statusBadgeClass,
    showToast,
    initiatePayment
  };
})();
