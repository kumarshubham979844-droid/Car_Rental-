/**
 * Customer Home Page Controller: Fleet Search, Date-Wise Availability, Filters & Testimonials
 */
(function () {
  const state = {
    category: 'all',
    fuel_type: 'all',
    transmission: 'all',
    min_seats: '',
    max_price: '',
    search: '',
    location: '',
    pickup_date: '',
    return_date: '',
    sort: 'featured',
    gstRate: 18
  };

  let debounceTimer = null;

  async function loadMeta() {
    try {
      const res = await window.SCR.apiFetch('/api/cars/meta');
      state.gstRate = res.meta.gst_rate || 18;
      const dl = document.getElementById('cityOptions');
      if (dl && Array.isArray(res.meta.locations)) {
        dl.innerHTML = res.meta.locations
          .map((loc) => `<option value="${window.SCR.escapeHtml(loc)}"></option>`)
          .join('');
      }
    } catch {
      // Non-blocking
    }
  }

  function buildQueryParams() {
    const params = new URLSearchParams();
    if (state.search.trim()) params.set('search', state.search.trim());
    if (state.location.trim()) params.set('location', state.location.trim());
    if (state.category !== 'all') params.set('category', state.category);
    if (state.fuel_type !== 'all') params.set('fuel_type', state.fuel_type);
    if (state.transmission !== 'all') params.set('transmission', state.transmission);
    if (state.min_seats) params.set('min_seats', state.min_seats);
    if (state.max_price) params.set('max_price', state.max_price);
    if (state.sort) params.set('sort', state.sort);
    if (state.pickup_date && state.return_date) {
      params.set('pickup_date', state.pickup_date);
      params.set('return_date', state.return_date);
    }
    return params.toString();
  }

  function renderCarCard(car, dates) {
    const { escapeHtml, formatINR } = window.SCR;
    const t = window.SCR_I18N.t;

    const querySuffix = dates
      ? `?pickup_date=${encodeURIComponent(dates.pickup_date)}&return_date=${encodeURIComponent(dates.return_date)}`
      : '';

    let estHtml = '';
    if (dates && dates.total_days) {
      const sub = car.price_per_day * dates.total_days;
      const total = Math.round(sub * (1 + state.gstRate / 100));
      estHtml = `<span class="est-total">${dates.total_days}d est. ${formatINR(total)} incl. GST</span>`;
    }

    const availBadge = dates
      ? `<span class="badge badge-available" style="margin-bottom:8px;align-self:flex-start;">✓ ${escapeHtml(t('available_badge'))}</span>`
      : '';

    const ratingHtml = car.review_count > 0
      ? `<span class="badge badge-rating">★ ${car.avg_rating} (${car.review_count})</span>`
      : `<span class="badge badge-rating">★ New</span>`;

    return `
      <article class="car-card">
        <div class="car-card-media">
          <img src="${escapeHtml(car.image_url || '/images/car-creta.jpg')}" alt="${escapeHtml(car.name)}" loading="lazy" />
          <div class="card-badges">
            <span class="badge badge-glass">${escapeHtml(car.category)}</span>
            ${ratingHtml}
          </div>
        </div>
        <div class="car-card-body">
          ${availBadge}
          <div class="car-brand-row">
            <span>${escapeHtml(car.brand)} · ${car.model_year}</span>
            <span>${escapeHtml(car.location)}</span>
          </div>
          <h3 class="car-title">${escapeHtml(car.name)}</h3>
          <div class="car-specs-mini">
            <div class="spec-pill">${escapeHtml(car.fuel_type)}</div>
            <div class="spec-pill">${escapeHtml(car.transmission)}</div>
            <div class="spec-pill">${car.seating_capacity} ${escapeHtml(t('seats_label'))}</div>
          </div>
          <div class="car-card-footer">
            <div class="price-block">
              <strong>${formatINR(car.price_per_day)}</strong>
              <span>${escapeHtml(t('per_day'))}</span>
              ${estHtml}
            </div>
            <a href="/car-details.html?id=${car.id}${querySuffix ? '&' + querySuffix.slice(1) : ''}" class="btn btn-primary btn-sm">
              ${escapeHtml(t('btn_view_book'))}
            </a>
          </div>
        </div>
      </article>
    `;
  }

  async function fetchAndRenderCars() {
    const container = document.getElementById('carsContainer');
    const countPill = document.getElementById('fleetCountPill');
    const banner = document.getElementById('availabilityBanner');
    if (!container) return;

    container.innerHTML = '<div class="spinner"></div>';

    try {
      const qs = buildQueryParams();
      const res = await window.SCR.apiFetch(`/api/cars${qs ? '?' + qs : ''}`);

      countPill.textContent = `${res.count} ${res.count === 1 ? 'Car' : 'Cars'}`;

      if (res.dates) {
        banner.classList.remove('hidden');
        banner.innerHTML = `
          <span>✓ Showing <strong>${res.count}</strong> cars guaranteed available from <strong>${window.SCR.formatDate(res.dates.pickup_date)}</strong> to <strong>${window.SCR.formatDate(res.dates.return_date)}</strong> (${res.dates.total_days} ${res.dates.total_days === 1 ? 'day' : 'days'}).</span>
          <button type="button" class="btn btn-outline btn-sm" id="clearDateFilter">Clear Dates</button>
        `;
        banner.querySelector('#clearDateFilter').addEventListener('click', () => {
          state.pickup_date = '';
          state.return_date = '';
          document.getElementById('searchPickup').value = '';
          document.getElementById('searchReturn').value = '';
          fetchAndRenderCars();
        });
      } else {
        banner.classList.add('hidden');
      }

      if (!res.cars || res.cars.length === 0) {
        container.innerHTML = `
          <div class="empty-state">
            <div style="font-size:2.4rem;">🚗</div>
            <h3>${window.SCR.escapeHtml(window.SCR_I18N.t('no_cars_title'))}</h3>
            <p>${window.SCR.escapeHtml(window.SCR_I18N.t('no_cars_desc'))}</p>
            <button type="button" class="btn btn-primary mt-12" id="emptyResetBtn">${window.SCR.escapeHtml(window.SCR_I18N.t('btn_reset'))}</button>
          </div>
        `;
        container.querySelector('#emptyResetBtn').addEventListener('click', resetAllFilters);
        return;
      }

      container.innerHTML = `<div class="cars-grid">${res.cars.map((car) => renderCarCard(car, res.dates)).join('')}</div>`;
    } catch (err) {
      window.SCR.showToast(err.message, 'error');
      container.innerHTML = `
        <div class="empty-state">
          <h3>Unable to load fleet</h3>
          <p>${window.SCR.escapeHtml(err.message)}</p>
        </div>
      `;
    }
  }

  async function loadRecentReviews() {
    const grid = document.getElementById('reviewsGrid');
    if (!grid) return;
    try {
      const res = await window.SCR.apiFetch('/api/reviews/recent?limit=6');
      if (!res.reviews || res.reviews.length === 0) {
        grid.innerHTML = '<div class="empty-state" style="grid-column:1/-1;"><p>No customer reviews yet.</p></div>';
        return;
      }
      grid.innerHTML = res.reviews
        .map((r) => `
          <article class="review-card">
            <div class="stars">${'★'.repeat(r.rating)}${'☆'.repeat(5 - r.rating)}</div>
            <p>"${window.SCR.escapeHtml(r.comment)}"</p>
            <div class="review-author">
              <strong>${window.SCR.escapeHtml(r.customer_name)}</strong>
              <span>${window.SCR.escapeHtml(r.car_name)}</span>
            </div>
          </article>
        `)
        .join('');
    } catch {
      grid.innerHTML = '';
    }
  }

  function resetAllFilters() {
    state.category = 'all';
    state.fuel_type = 'all';
    state.transmission = 'all';
    state.min_seats = '';
    state.max_price = '';
    state.search = '';
    state.location = '';
    state.pickup_date = '';
    state.return_date = '';
    state.sort = 'featured';

    document.getElementById('searchLocation').value = '';
    document.getElementById('searchPickup').value = '';
    document.getElementById('searchReturn').value = '';
    document.getElementById('searchFuel').value = 'all';
    document.getElementById('filterSearch').value = '';
    document.getElementById('filterSeats').value = '';
    document.getElementById('filterTransmission').value = 'all';
    document.getElementById('filterMaxPrice').value = '';
    document.getElementById('filterSort').value = 'featured';
    document.querySelectorAll('#categoryChips .chip').forEach((c) => {
      c.classList.toggle('active', c.dataset.category === 'all');
    });

    fetchAndRenderCars();
  }

  function bindEvents() {
    const pickupInput = document.getElementById('searchPickup');
    const returnInput = document.getElementById('searchReturn');
    const today = window.SCR.todayISO(0);
    pickupInput.min = today;
    returnInput.min = window.SCR.todayISO(1);

    pickupInput.addEventListener('change', () => {
      if (pickupInput.value) {
        const nextDay = new Date(`${pickupInput.value}T00:00:00`);
        nextDay.setDate(nextDay.getDate() + 1);
        const y = nextDay.getFullYear();
        const m = String(nextDay.getMonth() + 1).padStart(2, '0');
        const d = String(nextDay.getDate()).padStart(2, '0');
        const minRet = `${y}-${m}-${d}`;
        returnInput.min = minRet;
        if (!returnInput.value || returnInput.value <= pickupInput.value) {
          returnInput.value = minRet;
        }
      }
    });

    // Hero Search Bar Submit
    document.getElementById('heroSearchForm').addEventListener('submit', (e) => {
      e.preventDefault();
      state.location = document.getElementById('searchLocation').value.trim();
      state.pickup_date = pickupInput.value;
      state.return_date = returnInput.value;
      state.fuel_type = document.getElementById('searchFuel').value;

      if ((state.pickup_date && !state.return_date) || (!state.pickup_date && state.return_date)) {
        window.SCR.showToast('Please select both Pickup and Return dates.', 'error');
        return;
      }

      fetchAndRenderCars();
      document.getElementById('fleet').scrollIntoView({ behavior: 'smooth' });
    });

    // Category Chips
    document.querySelectorAll('#categoryChips .chip').forEach((chip) => {
      chip.addEventListener('click', () => {
        document.querySelectorAll('#categoryChips .chip').forEach((c) => c.classList.remove('active'));
        chip.classList.add('active');
        state.category = chip.dataset.category;
        fetchAndRenderCars();
      });
    });

    // Toolbar Filters
    document.getElementById('filterSearch').addEventListener('input', (e) => {
      state.search = e.target.value;
      clearTimeout(debounceTimer);
      debounceTimer = setTimeout(fetchAndRenderCars, 280);
    });
    document.getElementById('filterSeats').addEventListener('change', (e) => {
      state.min_seats = e.target.value;
      fetchAndRenderCars();
    });
    document.getElementById('filterTransmission').addEventListener('change', (e) => {
      state.transmission = e.target.value;
      fetchAndRenderCars();
    });
    document.getElementById('filterMaxPrice').addEventListener('input', (e) => {
      state.max_price = e.target.value;
      clearTimeout(debounceTimer);
      debounceTimer = setTimeout(fetchAndRenderCars, 320);
    });
    document.getElementById('filterSort').addEventListener('change', (e) => {
      state.sort = e.target.value;
      fetchAndRenderCars();
    });
    document.getElementById('btnResetFilters').addEventListener('click', resetAllFilters);

    // Re-render card labels when switching EN / HI
    window.addEventListener('scr:langchange', () => {
      fetchAndRenderCars();
    });
  }

  document.addEventListener('DOMContentLoaded', async () => {
    await window.SCR_AUTH.initCommonUI();
    bindEvents();
    await Promise.all([loadMeta(), fetchAndRenderCars(), loadRecentReviews()]);
  });
})();
