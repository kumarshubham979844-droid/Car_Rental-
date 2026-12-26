/**
 * Customer Booking History Controller
 */
(function () {
  let currentStatus = 'all';
  let allBookings = [];
  let reviewTarget = null;
  let selectedRating = 5;

  function openReceiptModal(b) {
    const { escapeHtml, formatINR, formatDate, statusBadgeClass } = window.SCR;
    const body = document.getElementById('receiptBody');
    body.innerHTML = `
      <div style="display:flex;justify-content:space-between;align-items:flex-start;border-bottom:1px solid var(--border);padding-bottom:14px;margin-bottom:16px;">
        <div>
          <strong style="font-size:1.25rem;">SmartDrive Rentals</strong><br/>
          <small class="text-muted">Official Booking &amp; Payment Receipt</small>
        </div>
        <div style="text-align:right;">
          <strong style="font-family:monospace;font-size:1rem;">${escapeHtml(b.booking_code)}</strong><br/>
          <span class="badge ${statusBadgeClass(b.status)}">${escapeHtml(b.status.toUpperCase())}</span>
        </div>
      </div>

      <div class="form-row-2 mb-16" style="font-size:0.9rem;">
        <div>
          <small class="text-muted" style="font-weight:700;text-transform:uppercase;">Vehicle</small><br/>
          <strong>${escapeHtml(b.car_name)}</strong> (${escapeHtml(b.car_category)})<br/>
          <span>${escapeHtml(b.car_fuel_type)} · ${b.car_seating_capacity} Seats</span>
        </div>
        <div>
          <small class="text-muted" style="font-weight:700;text-transform:uppercase;">Trip Schedule</small><br/>
          <strong>${formatDate(b.pickup_date)} → ${formatDate(b.return_date)}</strong><br/>
          <span>${b.total_days} ${b.total_days === 1 ? 'Day' : 'Days'} · ${escapeHtml(b.pickup_location)}</span>
        </div>
      </div>

      <div class="fare-breakdown">
        <div class="fare-row"><span>Base Rental (${formatINR(b.price_per_day)} × ${b.total_days}d)</span><span>${formatINR(b.subtotal)}</span></div>
        <div class="fare-row"><span>GST</span><span>${formatINR(b.tax_amount)}</span></div>
        <div class="fare-row total"><span>Total Paid / Payable</span><span>${formatINR(b.total_amount)}</span></div>
      </div>

      <div style="background:var(--surface-soft);border:1px solid var(--border);border-radius:12px;padding:12px;font-size:0.84rem;margin-bottom:16px;">
        <strong>Payment Details</strong><br/>
        Status: <span class="badge ${statusBadgeClass(b.payment_status)}">${escapeHtml(b.payment_status.toUpperCase())}</span><br/>
        Order ID: <code>${escapeHtml(b.razorpay_order_id || '—')}</code><br/>
        Payment ID: <code>${escapeHtml(b.razorpay_payment_id || '—')}</code><br/>
        Method: ${escapeHtml(b.payment_method || '—')} ${b.payment_mode === 'demo' ? '(Sandbox Verified)' : ''}
      </div>

      <div class="no-print" style="display:flex;gap:10px;justify-content:flex-end;">
        <button type="button" class="btn btn-outline" id="btnPrintReceipt">Print Receipt</button>
        <button type="button" class="btn btn-primary" id="btnCloseReceiptFooter">Close</button>
      </div>
    `;
    body.querySelector('#btnPrintReceipt').addEventListener('click', () => window.print());
    body.querySelector('#btnCloseReceiptFooter').addEventListener('click', () => {
      document.getElementById('receiptModal').classList.remove('open');
    });
    document.getElementById('receiptModal').classList.add('open');
  }

  function openReviewModal(b) {
    reviewTarget = b;
    selectedRating = 5;
    document.getElementById('reviewCarLabel').textContent = `${b.car_name} (${b.booking_code})`;
    document.getElementById('reviewComment').value = '';
    updateStars();
    document.getElementById('reviewModal').classList.add('open');
  }

  function updateStars() {
    document.querySelectorAll('#starPicker .star-btn').forEach((btn) => {
      btn.classList.toggle('active', Number(btn.dataset.star) <= selectedRating);
    });
  }

  async function loadBookings() {
    const container = document.getElementById('bookingsContainer');
    if (!window.SCR.getToken()) {
      container.innerHTML = `
        <div class="empty-state">
          <h3>Please login to view your bookings</h3>
          <p>Sign in with your customer account to track reservations and receipts.</p>
          <button type="button" class="btn btn-primary mt-12" id="promptLoginBtn">Login Now</button>
        </div>
      `;
      container.querySelector('#promptLoginBtn').addEventListener('click', () => window.SCR_AUTH.openAuthModal('login'));
      return;
    }

    container.innerHTML = '<div class="spinner"></div>';
    try {
      const res = await window.SCR.apiFetch(`/api/bookings/my?status=${encodeURIComponent(currentStatus)}`);
      allBookings = res.bookings || [];

      if (allBookings.length === 0) {
        container.innerHTML = `
          <div class="empty-state">
            <div style="font-size:2.2rem;">🗓️</div>
            <h3>No bookings found</h3>
            <p>Explore our fleet and book your first ride in seconds.</p>
            <a href="/#fleet" class="btn btn-primary mt-12">Explore Fleet</a>
          </div>
        `;
        return;
      }

      const { escapeHtml, formatINR, formatDate, statusBadgeClass } = window.SCR;
      const t = window.SCR_I18N.t;

      container.innerHTML = allBookings
        .map((b) => `
          <article class="booking-item">
            <img src="${escapeHtml(b.car_image_url || '/images/car-creta.jpg')}" alt="${escapeHtml(b.car_name)}" />
            <div>
              <div style="display:flex;flex-wrap:wrap;gap:8px;align-items:center;margin-bottom:6px;">
                <code style="font-weight:700;font-size:0.84rem;color:var(--primary);">${escapeHtml(b.booking_code)}</code>
                <span class="badge ${statusBadgeClass(b.status)}">${escapeHtml(b.status.toUpperCase())}</span>
                <span class="badge ${statusBadgeClass(b.payment_status)}">Payment: ${escapeHtml(b.payment_status.toUpperCase())}</span>
              </div>
              <h3 style="margin:0;font-size:1.18rem;">${escapeHtml(b.car_name)}</h3>
              <div class="booking-meta">
                <span>📅 ${formatDate(b.pickup_date)} → ${formatDate(b.return_date)} (${b.total_days}d)</span>
                <span>📍 ${escapeHtml(b.pickup_location)}</span>
                <span>⛽ ${escapeHtml(b.car_fuel_type)} · ${b.car_seating_capacity} Seats</span>
              </div>
              ${b.razorpay_payment_id ? `<small class="text-muted">Payment ID: <code>${escapeHtml(b.razorpay_payment_id)}</code></small>` : ''}
            </div>
            <div class="booking-actions">
              <div class="booking-total">${formatINR(b.total_amount)}</div>
              <div style="display:flex;flex-wrap:wrap;gap:6px;justify-content:flex-end;">
                ${b.status === 'pending' && b.payment_status !== 'paid'
                  ? `<button type="button" class="btn btn-primary btn-sm" data-pay="${b.id}">${escapeHtml(t('btn_pay_now'))}</button>`
                  : ''}
                <button type="button" class="btn btn-outline btn-sm" data-receipt="${b.id}">${escapeHtml(t('btn_receipt'))}</button>
                ${['confirmed', 'ongoing', 'completed'].includes(b.status) && !b.review_id
                  ? `<button type="button" class="btn btn-outline btn-sm" data-review="${b.id}">${escapeHtml(t('btn_review'))}</button>`
                  : b.review_id
                    ? `<span class="badge badge-amber">★ ${b.review_rating} Rated</span>`
                    : ''}
                ${['pending', 'confirmed'].includes(b.status)
                  ? `<button type="button" class="btn btn-danger-soft btn-sm" data-cancel="${b.id}">${escapeHtml(t('btn_cancel'))}</button>`
                  : ''}
              </div>
            </div>
          </article>
        `)
        .join('');

      // Attach action handlers
      container.querySelectorAll('[data-receipt]').forEach((btn) => {
        btn.addEventListener('click', () => {
          const bk = allBookings.find((x) => x.id === Number(btn.dataset.receipt));
          if (bk) openReceiptModal(bk);
        });
      });

      container.querySelectorAll('[data-review]').forEach((btn) => {
        btn.addEventListener('click', () => {
          const bk = allBookings.find((x) => x.id === Number(btn.dataset.review));
          if (bk) openReviewModal(bk);
        });
      });

      container.querySelectorAll('[data-pay]').forEach((btn) => {
        btn.addEventListener('click', async () => {
          try {
            await window.SCR.initiatePayment(Number(btn.dataset.pay), {
              onSuccess: () => loadBookings()
            });
          } catch (err) {
            window.SCR.showToast(err.message, 'error');
          }
        });
      });

      container.querySelectorAll('[data-cancel]').forEach((btn) => {
        btn.addEventListener('click', async () => {
          if (!confirm('Cancel this booking and release the reserved car dates?')) return;
          try {
            const res = await window.SCR.apiFetch(`/api/bookings/${btn.dataset.cancel}/cancel`, { method: 'POST' });
            window.SCR.showToast(res.message, 'success');
            loadBookings();
          } catch (err) {
            window.SCR.showToast(err.message, 'error');
          }
        });
      });

      // Open receipt automatically if redirected right after payment confirmation
      const confirmedId = new URLSearchParams(window.location.search).get('confirmed');
      if (confirmedId) {
        const bk = allBookings.find((x) => x.id === Number(confirmedId));
        if (bk) openReceiptModal(bk);
        window.history.replaceState({}, '', '/bookings.html');
      }
    } catch (err) {
      window.SCR.showToast(err.message, 'error');
    }
  }

  document.addEventListener('DOMContentLoaded', async () => {
    await window.SCR_AUTH.initCommonUI();

    document.querySelectorAll('#bookingFilterChips .chip').forEach((chip) => {
      chip.addEventListener('click', () => {
        document.querySelectorAll('#bookingFilterChips .chip').forEach((c) => c.classList.remove('active'));
        chip.classList.add('active');
        currentStatus = chip.dataset.status;
        loadBookings();
      });
    });

    document.getElementById('receiptClose').addEventListener('click', () => {
      document.getElementById('receiptModal').classList.remove('open');
    });
    document.getElementById('reviewClose').addEventListener('click', () => {
      document.getElementById('reviewModal').classList.remove('open');
    });

    document.querySelectorAll('#starPicker .star-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        selectedRating = Number(btn.dataset.star);
        updateStars();
      });
    });

    document.getElementById('reviewForm').addEventListener('submit', async (e) => {
      e.preventDefault();
      if (!reviewTarget) return;
      try {
        const res = await window.SCR.apiFetch('/api/reviews', {
          method: 'POST',
          body: JSON.stringify({
            car_id: reviewTarget.car_id,
            booking_id: reviewTarget.id,
            rating: selectedRating,
            comment: document.getElementById('reviewComment').value.trim()
          })
        });
        window.SCR.showToast(res.message, 'success');
        document.getElementById('reviewModal').classList.remove('open');
        loadBookings();
      } catch (err) {
        window.SCR.showToast(err.message, 'error');
      }
    });

    window.addEventListener('scr:authchange', loadBookings);
    loadBookings();
  });
})();
