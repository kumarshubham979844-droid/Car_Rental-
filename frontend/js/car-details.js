/**
 * Car Details Page: Real-time Availability Check, Automatic Fare Calculation,
 * Atomic Booking Creation, Verified Razorpay Payment & Reviews
 */
(function () {
  let currentCar = null;
  let gstRate = 18;
  let currentAvailability = null;

  function getCarId() {
    const params = new URLSearchParams(window.location.search);
    if (params.get('id')) return Number(params.get('id'));
    const match = window.location.pathname.match(/\/cars\/(\d+)/);
    return match ? Number(match[1]) : null;
  }

  function renderDetails(car, reservedRanges, reviews) {
    const { escapeHtml, formatINR, formatDate, todayISO } = window.SCR;
    const t = window.SCR_I18N.t;
    const params = new URLSearchParams(window.location.search);
    const initialPickup = params.get('pickup_date') || todayISO(1);
    const initialReturn = params.get('return_date') || todayISO(3);

    document.getElementById('crumbCarName').textContent = car.name;
    document.title = `${car.name} — SmartDrive`;

    const reservedHtml = reservedRanges.length
      ? reservedRanges
          .map((r) => `<span class="reserved-chip">${formatDate(r.pickup_date)} → ${formatDate(r.return_date)}</span>`)
          .join('')
      : `<span class="badge badge-green">✓ ${escapeHtml(t('no_reserved'))}</span>`;

    const reviewsHtml = reviews.length
      ? reviews
          .map((r) => `
            <div style="border-top:1px solid var(--border);padding:16px 0;">
              <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:6px;">
                <strong>${escapeHtml(r.customer_name)}</strong>
                <span class="stars" style="margin:0;">${'★'.repeat(r.rating)}${'☆'.repeat(5 - r.rating)}</span>
              </div>
              <p style="margin:0 0 4px;color:var(--ink-secondary);font-size:0.92rem;">${escapeHtml(r.comment)}</p>
              <small class="text-muted">${formatDate(r.created_at)}</small>
            </div>
          `)
          .join('')
      : `<p class="text-muted" style="margin-top:10px;">${escapeHtml(t('no_reviews'))}</p>`;

    const root = document.getElementById('detailsRoot');
    root.innerHTML = `
      <div class="details-layout">
        <!-- Left Column: Car Info & Reviews -->
        <div>
          <div class="details-card">
            <div class="details-hero-img">
              <img src="${escapeHtml(car.image_url || '/images/car-creta.jpg')}" alt="${escapeHtml(car.name)}" />
            </div>
            <div class="details-body">
              <div style="display:flex;justify-content:space-between;align-items:flex-start;flex-wrap:wrap;gap:12px;">
                <div>
                  <div style="display:flex;gap:8px;margin-bottom:8px;">
                    <span class="badge badge-blue">${escapeHtml(car.category)}</span>
                    <span class="badge badge-slate">${escapeHtml(car.brand)} · ${car.model_year}</span>
                    <span class="badge badge-rating">★ ${car.review_count ? `${car.avg_rating} (${car.review_count})` : 'New'}</span>
                  </div>
                  <h1 style="margin:0;font-size:1.9rem;letter-spacing:-0.025em;">${escapeHtml(car.name)}</h1>
                </div>
                <span class="badge badge-slate" style="font-size:0.8rem;">${escapeHtml(car.registration_number)}</span>
              </div>

              <p style="color:var(--ink-secondary);margin:14px 0 0;">${escapeHtml(car.description || 'Well-maintained vehicle inspected and sanitized before every trip.')}</p>

              <h3 style="margin:24px 0 0;" data-i18n="lbl_specs">${escapeHtml(t('lbl_specs'))}</h3>
              <div class="specs-grid">
                <div class="spec-box"><small>Fuel Type</small><strong>${escapeHtml(car.fuel_type)}</strong></div>
                <div class="spec-box"><small>Transmission</small><strong>${escapeHtml(car.transmission)}</strong></div>
                <div class="spec-box"><small>Seating</small><strong>${car.seating_capacity} Seats</strong></div>
                <div class="spec-box"><small>Mileage / Range</small><strong>${escapeHtml(car.mileage || 'Standard')}</strong></div>
                <div class="spec-box"><small>City</small><strong>${escapeHtml(car.location)}</strong></div>
                <div class="spec-box"><small>Color</small><strong>${escapeHtml(car.color || 'Classic')}</strong></div>
              </div>

              ${car.features && car.features.length ? `
                <h3 style="margin:18px 0 4px;" data-i18n="lbl_features">${escapeHtml(t('lbl_features'))}</h3>
                <div class="features-tags">
                  ${car.features.map((f) => `<span class="feature-tag">✓ ${escapeHtml(f)}</span>`).join('')}
                </div>
              ` : ''}

              <h3 style="margin:24px 0 4px;" data-i18n="lbl_reserved">${escapeHtml(t('lbl_reserved'))}</h3>
              <div class="reserved-list">${reservedHtml}</div>
            </div>
          </div>

          <!-- Reviews Card -->
          <div class="details-card">
            <div class="details-body">
              <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:8px;">
                <h3 style="margin:0;" data-i18n="lbl_reviews">${escapeHtml(t('lbl_reviews'))}</h3>
                <span class="badge badge-amber">★ ${car.avg_rating || '0.0'} / 5 (${car.review_count})</span>
              </div>
              <div id="carReviewsList">${reviewsHtml}</div>
            </div>
          </div>
        </div>

        <!-- Right Column: Sticky Booking & Razorpay Payment Panel -->
        <aside class="booking-panel">
          <div class="booking-panel-price">
            <strong>${formatINR(car.price_per_day)}</strong>
            <span>${escapeHtml(t('per_day'))}</span>
          </div>

          <h3 style="margin:0 0 14px;" data-i18n="book_title">${escapeHtml(t('book_title'))}</h3>

          <form id="bookingForm">
            <div class="form-row-2 mb-12">
              <div class="field">
                <label data-i18n="lbl_pickup">${escapeHtml(t('lbl_pickup'))}</label>
                <input type="date" id="bkPickup" class="input" min="${todayISO(0)}" value="${escapeHtml(initialPickup)}" required />
              </div>
              <div class="field">
                <label data-i18n="lbl_return">${escapeHtml(t('lbl_return'))}</label>
                <input type="date" id="bkReturn" class="input" min="${todayISO(1)}" value="${escapeHtml(initialReturn)}" required />
              </div>
            </div>

            <div id="availabilityStatus"></div>

            <div class="field mb-12">
              <label data-i18n="lbl_pickup_loc">${escapeHtml(t('lbl_pickup_loc'))}</label>
              <input type="text" id="bkPickupLoc" class="input" value="${escapeHtml(car.location)}" required />
            </div>
            <div class="field mb-12">
              <label data-i18n="lbl_dropoff_loc">${escapeHtml(t('lbl_dropoff_loc'))}</label>
              <input type="text" id="bkDropoffLoc" class="input" value="${escapeHtml(car.location)}" required />
            </div>
            <div class="field mb-12">
              <label data-i18n="lbl_notes">${escapeHtml(t('lbl_notes'))}</label>
              <textarea id="bkNotes" class="textarea" placeholder="Child seat, airport terminal, etc." style="min-height:68px;"></textarea>
            </div>

            <div class="fare-breakdown" id="fareBox">
              <div class="fare-row">
                <span id="fareRateLabel">${formatINR(car.price_per_day)} × 2 days</span>
                <span id="fareSubtotal">—</span>
              </div>
              <div class="fare-row">
                <span>${escapeHtml(t('fare_tax'))} (${gstRate}%)</span>
                <span id="fareTax">—</span>
              </div>
              <div class="fare-row total">
                <span data-i18n="fare_total">${escapeHtml(t('fare_total'))}</span>
                <span id="fareTotal">—</span>
              </div>
            </div>

            <button type="submit" id="btnBookPay" class="btn btn-primary btn-lg btn-block" data-i18n="btn_book_pay">
              ${escapeHtml(t('btn_book_pay'))}
            </button>
            <p class="text-muted" style="font-size:0.78rem;text-align:center;margin:10px 0 0;">
              🔒 Booking confirms only after verified Razorpay payment.
            </p>
          </form>
        </aside>
      </div>
    `;

    bindBookingPanel();
    checkAvailabilityAndFare();
  }

  async function checkAvailabilityAndFare() {
    const pickup = document.getElementById('bkPickup')?.value;
    const ret = document.getElementById('bkReturn')?.value;
    const statusBox = document.getElementById('availabilityStatus');
    const payBtn = document.getElementById('btnBookPay');
    if (!pickup || !ret || !currentCar) return;

    if (ret <= pickup) {
      statusBox.innerHTML = `<div class="availability-pill busy">⚠ Return date must be after pickup date.</div>`;
      payBtn.disabled = true;
      return;
    }

    statusBox.innerHTML = `<div class="availability-pill" style="background:var(--surface-muted);color:var(--ink-secondary);">Checking live MySQL availability...</div>`;
    payBtn.disabled = true;

    try {
      const res = await window.SCR.apiFetch(
        `/api/cars/${currentCar.id}/availability?pickup_date=${encodeURIComponent(pickup)}&return_date=${encodeURIComponent(ret)}`
      );
      currentAvailability = res;

      const { formatINR, formatDate } = window.SCR;
      document.getElementById('fareRateLabel').textContent =
        `${formatINR(res.fare.price_per_day)} × ${res.fare.total_days} ${res.fare.total_days === 1 ? 'day' : 'days'}`;
      document.getElementById('fareSubtotal').textContent = formatINR(res.fare.subtotal);
      document.getElementById('fareTax').textContent = formatINR(res.fare.tax_amount);
      document.getElementById('fareTotal').textContent = formatINR(res.fare.total_amount);

      if (res.available) {
        statusBox.innerHTML = `<div class="availability-pill ok">✓ Available! No conflicting bookings for these dates.</div>`;
        payBtn.disabled = false;
      } else {
        const c = res.conflicts[0];
        statusBox.innerHTML = `<div class="availability-pill busy">✕ Already booked (${formatDate(c.pickup_date)} – ${formatDate(c.return_date)}). Choose other dates.</div>`;
        payBtn.disabled = true;
      }
    } catch (err) {
      statusBox.innerHTML = `<div class="availability-pill busy">⚠ ${window.SCR.escapeHtml(err.message)}</div>`;
      payBtn.disabled = true;
    }
  }

  function bindBookingPanel() {
    const pickupEl = document.getElementById('bkPickup');
    const returnEl = document.getElementById('bkReturn');

    pickupEl.addEventListener('change', () => {
      if (pickupEl.value) {
        const next = new Date(`${pickupEl.value}T00:00:00`);
        next.setDate(next.getDate() + 1);
        const minStr = `${next.getFullYear()}-${String(next.getMonth() + 1).padStart(2, '0')}-${String(next.getDate()).padStart(2, '0')}`;
        returnEl.min = minStr;
        if (returnEl.value <= pickupEl.value) returnEl.value = minStr;
      }
      checkAvailabilityAndFare();
    });

    returnEl.addEventListener('change', checkAvailabilityAndFare);

    document.getElementById('bookingForm').addEventListener('submit', async (e) => {
      e.preventDefault();

      if (!window.SCR.getToken()) {
        window.SCR.showToast(window.SCR_I18N.t('login_to_book'), 'info');
        window.SCR_AUTH.openAuthModal('login');
        return;
      }

      if (!currentAvailability || !currentAvailability.available) {
        window.SCR.showToast('Please select available dates first.', 'error');
        return;
      }

      const btn = document.getElementById('btnBookPay');
      btn.disabled = true;
      btn.textContent = 'Creating Secure Booking Hold...';

      try {
        // Step 1: Create atomic pending booking (MySQL FOR UPDATE lock prevents double booking)
        const createRes = await window.SCR.apiFetch('/api/bookings', {
          method: 'POST',
          body: JSON.stringify({
            car_id: currentCar.id,
            pickup_date: pickupEl.value,
            return_date: returnEl.value,
            pickup_location: document.getElementById('bkPickupLoc').value.trim(),
            dropoff_location: document.getElementById('bkDropoffLoc').value.trim(),
            notes: document.getElementById('bkNotes').value.trim()
          })
        });

        const booking = createRes.booking;

        // Step 2: Launch Razorpay (or HMAC-verified Demo Sandbox) checkout
        await window.SCR.initiatePayment(booking.id, {
          onSuccess: () => {
            window.location.href = `/bookings.html?confirmed=${booking.id}`;
          },
          onCancel: () => {
            btn.disabled = false;
            btn.textContent = window.SCR_I18N.t('btn_book_pay');
            checkAvailabilityAndFare();
          }
        });
      } catch (err) {
        window.SCR.showToast(err.message, 'error');
        btn.disabled = false;
        btn.textContent = window.SCR_I18N.t('btn_book_pay');
        checkAvailabilityAndFare();
      }
    });
  }

  async function init() {
    await window.SCR_AUTH.initCommonUI();
    const carId = getCarId();
    if (!carId) {
      document.getElementById('detailsRoot').innerHTML = `
        <div class="empty-state"><h3>Invalid car selected</h3><a href="/#fleet" class="btn btn-primary mt-12">Browse Fleet</a></div>
      `;
      return;
    }

    try {
      const res = await window.SCR.apiFetch(`/api/cars/${carId}`);
      currentCar = res.car;
      gstRate = res.gst_rate || 18;
      renderDetails(res.car, res.reserved_ranges || [], res.reviews || []);
    } catch (err) {
      document.getElementById('detailsRoot').innerHTML = `
        <div class="empty-state"><h3>Car not found</h3><p>${window.SCR.escapeHtml(err.message)}</p><a href="/#fleet" class="btn btn-primary mt-12">Back to Fleet</a></div>
      `;
    }
  }

  document.addEventListener('DOMContentLoaded', init);
})();
